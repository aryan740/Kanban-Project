import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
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
import NotificationCenter from './NotificationCenter';

const TeamMembersDrawer = lazy(() => import('./TeamMembersDrawer'));
const OrganizationPanel = lazy(() => import('./OrganizationPanel'));

const ACTION_TITLES = {
  TASK_CREATED: 'Task created',
  STATUS_CHANGE: 'Status updated',
  TASK_EDITED: 'Task updated',
  CHECKLIST_UPDATE: 'Checklist updated',
  TASK_DELETED: 'Moved to trash',
  TASK_RESTORED: 'Task restored',
  COMMENT: 'New comment'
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
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white px-4 sm:px-6 dark:border-zinc-800 dark:bg-zinc-950">
        <div className="h-13 flex items-center justify-between gap-3">
          {/* Left: Brand + Workspace */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 p-1.5 rounded-md shrink-0">
              <Layers className="w-3.5 h-3.5" />
            </div>
            <span className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
              Synapse
            </span>

            <span className="text-zinc-300 dark:text-zinc-700 hidden sm:inline">/</span>

            <button
              type="button"
              onClick={() => setIsOrganizationOpen(true)}
              className="hidden sm:flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-900 cursor-pointer min-w-0"
              title="Workspace settings"
            >
              <Building2 className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <span className="truncate max-w-[170px]">{workspaceLabel}</span>
              <span className="text-[11px] px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400 capitalize">
                {roleLabel}
              </span>
            </button>
          </div>

          {/* Right: Utilities & Profile */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsTeamOpen(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md hover:bg-zinc-100 text-xs font-medium text-zinc-600 hover:text-zinc-900 dark:hover:bg-zinc-900 dark:text-zinc-300 dark:hover:text-zinc-100 cursor-pointer"
              title="Team members"
            >
              <span className={`w-1.5 h-1.5 rounded-full ${onlineCount > 0 ? 'bg-emerald-500' : 'bg-zinc-400'}`} />
              <Users className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Team</span>
              <span className="text-zinc-400 dark:text-zinc-500 tabular-nums">{onlineCount || memberCount}</span>
            </button>

            <button
              type="button"
              onClick={onOpenGeneralLogs}
              className="p-2 rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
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
                className="p-2 rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
                title="Notifications"
                aria-label="Toggle notifications"
              >
                <Bell className="w-4 h-4" />
              </button>
              {unreadCount > 0 && (
                <span className="pointer-events-none absolute top-0.5 right-0.5 h-3.5 min-w-3.5 rounded-full bg-blue-600 text-white text-[9px] flex items-center justify-center font-semibold px-1">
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

            <div className="hidden sm:block ml-0.5 mr-1">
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
                className="flex items-center gap-2 pl-1.5 pr-2 py-1 border border-zinc-200 rounded-md bg-white hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800 cursor-pointer text-zinc-700 dark:text-zinc-200"
                aria-expanded={isProfileOpen}
              >
                <div className="h-5 w-5 rounded bg-zinc-800 dark:bg-zinc-200 flex items-center justify-center text-white dark:text-zinc-900 text-[11px] font-semibold">
                  {displayName.charAt(0).toUpperCase()}
                </div>
                <span className="text-xs font-medium text-zinc-700 dark:text-zinc-200 hidden sm:inline max-w-[110px] truncate">
                  {displayName}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
              </button>

              {isProfileOpen && (
                <div className="absolute right-0 top-10 z-50 w-56 rounded-lg border border-zinc-200 bg-white p-1.5 shadow-lg dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="px-2.5 py-2 border-b border-zinc-100 dark:border-zinc-800 mb-1">
                    <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">{displayName}</p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 capitalize">{roleLabel} · {workspaceLabel}</p>
                  </div>

                  {/* Mobile Theme Selector */}
                  <div className="sm:hidden px-2.5 py-1.5 flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 mb-1">
                    <span className="text-xs font-medium text-zinc-600 dark:text-zinc-300">Theme</span>
                    <ThemeToggle />
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setIsOrganizationOpen(true);
                      setIsProfileOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    <Building2 className="h-3.5 w-3.5 text-zinc-400" />
                    Workspace settings
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsTeamOpen(true);
                      setIsProfileOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    <Users className="h-3.5 w-3.5 text-zinc-400" />
                    Team members
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      markAllNotificationsRead();
                      setIsProfileOpen(false);
                      showToast('All notifications marked read', 'info');
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    <CheckCheck className="h-3.5 w-3.5 text-zinc-400" />
                    Mark notifications read
                  </button>

                  <div className="my-1 border-t border-zinc-100 dark:border-zinc-800" />

                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 cursor-pointer"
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

      <Suspense fallback={null}>
        {isTeamOpen && (
          <TeamMembersDrawer
            isOpen={isTeamOpen}
            onClose={() => setIsTeamOpen(false)}
            members={state.orgMembers || []}
            activePresence={state.activePresence || []}
            tasks={state.tasks || []}
          />
        )}
        {isOrganizationOpen && (
          <OrganizationPanel
            isOpen={isOrganizationOpen}
            onClose={() => setIsOrganizationOpen(false)}
            profile={profile}
            memberCount={memberCount}
          />
        )}
      </Suspense>
    </>
  );
}
