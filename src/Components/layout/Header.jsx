import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTasks } from '../../Context/TaskContext';
import {
  Layers,
  LogOut,
  Trash2,
  Bell,
  Users,
  Building2,
  ChevronDown,
  CheckCheck
} from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import ThemeToggle from '../shared/ThemeToggle';
import TeamMembersDrawer from './TeamMembersDrawer';
import OrganizationPanel from './OrganizationPanel';
import NotificationCenter from './NotificationCenter';

const ACTION_TITLES = {
  TASK_CREATED: 'Task created',
  STATUS_CHANGE: 'Status updated',
  TASK_EDITED: 'Task updated',
  CHECKLIST_UPDATE: 'Checklist updated',
  TASK_DELETED: 'Moved to trash',
  TASK_RESTORED: 'Task restored'
};

function buildNotifications(recentLogs, members, readIds) {
  const logItems = (recentLogs || []).map((log) => {
    const id = `log-${log.id}`;
    return {
      id,
      title: ACTION_TITLES[log.action] || 'Task activity',
      detail: `${log.operator ? `${log.operator}: ` : ''}${log.details || 'Updated task'}`,
      timestamp: log.created_at || new Date(0).toISOString(),
      unread: !readIds.has(id)
    };
  });

  const memberItems = (members || []).flatMap((member) => {
    const timestamp = member.joined_at || member.joinedAt || member.created_at || member.createdAt;
    if (!timestamp) return [];
    const id = `member-${member.id}-${timestamp}`;
    return [{
      id,
      title: 'Member joined',
      detail: `${member.username || 'A teammate'} joined the workspace.`,
      timestamp,
      unread: !readIds.has(id)
    }];
  });

  return [...logItems, ...memberItems]
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
    .slice(0, 30);
}

export default function Header({ onOpenGeneralLogs }) {
  const { state, profile, showToast } = useTasks();
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isTeamOpen, setIsTeamOpen] = useState(false);
  const [isOrganizationOpen, setIsOrganizationOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [readNotificationIds, setReadNotificationIds] = useState(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem('synapse_read_notifications') || '[]'));
    } catch {
      return new Set();
    }
  });

  const profileMenuRef = useRef(null);

  useEffect(() => {
    if (!isProfileOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setIsProfileOpen(false);
    };
    const handleClickOutside = (e) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target)) {
        setIsProfileOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isProfileOpen]);

  const handleSignOut = async () => {
    setIsProfileOpen(false);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } catch (err) {
      showToast(`Sign out failed: ${err.message}`, 'error');
    }
  };

  const onlineCount = state.activePresence?.length || 0;
  const memberCount = state.orgMembers?.length || 0;
  const displayName = profile?.username || 'User';
  const roleLabel = profile?.role || 'member';
  const workspaceLabel = state.orgName || 'Workspace';

  const notifications = useMemo(
    () => buildNotifications(state.recentLogs, state.orgMembers, readNotificationIds),
    [state.recentLogs, state.orgMembers, readNotificationIds]
  );
  const unreadCount = notifications.filter((n) => n.unread).length;

  const markAllNotificationsRead = () => {
    const ids = new Set(notifications.map((n) => n.id));
    setReadNotificationIds(ids);
    localStorage.setItem('synapse_read_notifications', JSON.stringify([...ids]));
  };

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white px-4 sm:px-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="h-14 flex items-center justify-between gap-3">
          {/* Left: Brand + Workspace */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="bg-indigo-600 text-white p-1.5 rounded-lg shrink-0">
              <Layers className="w-4 h-4" />
            </div>
            <span className="text-sm font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              Synapse
            </span>

            <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">/</span>

            <button
              type="button"
              onClick={() => setIsOrganizationOpen(true)}
              className="hidden sm:flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer min-w-0"
              title="Workspace settings"
            >
              <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate max-w-[160px]">{workspaceLabel}</span>
              <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400 capitalize">
                {roleLabel}
              </span>
            </button>
          </div>

          {/* Right: Utilities & Profile */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsTeamOpen(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800 dark:text-slate-200 cursor-pointer"
              title="Team members"
            >
              <span className={`w-2 h-2 rounded-full ${onlineCount > 0 ? 'bg-emerald-500' : 'bg-slate-300'}`} />
              <Users className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span className="hidden md:inline">Team</span>
              <span className="text-slate-400 dark:text-slate-500">{onlineCount || memberCount}</span>
            </button>

            <button
              type="button"
              onClick={onOpenGeneralLogs}
              className="p-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-500 hover:text-slate-800 rounded-lg cursor-pointer dark:bg-slate-900 dark:border-slate-700 dark:hover:bg-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              title="Activity & Trash"
              aria-label="Open activity and trash"
            >
              <Trash2 className="w-4 h-4" />
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setIsProfileOpen(false);
                  setIsNotificationsOpen((open) => !open);
                }}
                className="p-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-500 hover:text-slate-800 rounded-lg cursor-pointer dark:bg-slate-900 dark:border-slate-700 dark:hover:bg-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                title="Notifications"
                aria-label="Toggle notifications"
              >
                <Bell className="w-4 h-4" />
              </button>
              {unreadCount > 0 && (
                <span className="pointer-events-none absolute -top-1 -right-1 h-4 min-w-4 rounded-full bg-indigo-600 text-white text-[10px] flex items-center justify-center font-semibold px-1">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
              <NotificationCenter
                isOpen={isNotificationsOpen}
                onClose={() => setIsNotificationsOpen(false)}
                notifications={notifications}
                unreadCount={unreadCount}
                onMarkAllRead={markAllNotificationsRead}
              />
            </div>

            <div className="hidden sm:block">
              <ThemeToggle />
            </div>

            {/* Account Menu */}
            <div className="relative" ref={profileMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setIsNotificationsOpen(false);
                  setIsProfileOpen((open) => !open);
                }}
                className="flex items-center gap-2 pl-1.5 pr-2 py-1 border border-slate-200 rounded-lg bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800 cursor-pointer text-slate-700 dark:text-slate-200"
                aria-expanded={isProfileOpen}
              >
                <div className="h-6 w-6 rounded-md bg-indigo-600 flex items-center justify-center text-white text-xs font-semibold">
                  {displayName.charAt(0).toUpperCase()}
                </div>
                <span className="text-xs font-medium text-slate-700 dark:text-slate-200 hidden sm:inline max-w-[110px] truncate">
                  {displayName}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {isProfileOpen && (
                <div className="absolute right-0 top-11 z-50 w-52 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                  <div className="px-2.5 py-2 border-b border-slate-100 dark:border-slate-800 mb-1">
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">{displayName}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 capitalize">{roleLabel} · {workspaceLabel}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setIsOrganizationOpen(true);
                      setIsProfileOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Building2 className="h-3.5 w-3.5 text-slate-400" />
                    Workspace settings
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsTeamOpen(true);
                      setIsProfileOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Users className="h-3.5 w-3.5 text-slate-400" />
                    Team members
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      markAllNotificationsRead();
                      setIsProfileOpen(false);
                      showToast('All notifications marked read', 'info');
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <CheckCheck className="h-3.5 w-3.5 text-slate-400" />
                    Mark notifications read
                  </button>

                  <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <TeamMembersDrawer
        isOpen={isTeamOpen}
        onClose={() => setIsTeamOpen(false)}
        members={state.orgMembers || []}
        activePresence={state.activePresence || []}
        tasks={state.tasks || []}
      />
      <OrganizationPanel
        isOpen={isOrganizationOpen}
        onClose={() => setIsOrganizationOpen(false)}
        profile={profile}
        memberCount={memberCount}
      />
    </>
  );
}
