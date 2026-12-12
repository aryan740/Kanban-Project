import React, { useState, useEffect } from 'react';
import { useTasks } from '../../Context/TaskContext';
import { X, Users, Search, Copy, Check, User } from 'lucide-react';

function getInitials(name) {
  if (!name) return '?';
  return name.slice(0, 1).toUpperCase();
}

export default function TeamMembersDrawer({ isOpen, onClose, members, activePresence, tasks }) {
  const { state, profile, showToast } = useTasks();
  const [searchQuery, setSearchQuery] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const memberList = Array.isArray(members) && members.length > 0
    ? members
    : (Array.isArray(state?.orgMembers) ? state.orgMembers : []);
  const presenceList = Array.isArray(activePresence)
    ? activePresence
    : (Array.isArray(state?.activePresence) ? state.activePresence : []);
  const taskList = Array.isArray(tasks)
    ? tasks
    : (Array.isArray(state?.tasks) ? state.tasks : []);

  const onlineUsernames = new Set(presenceList.map(p => p?.name));

  const filteredMembers = memberList.filter((m) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    const usernameMatch = m?.username && m.username.toLowerCase().includes(q);
    const emailMatch = m?.email && m.email.toLowerCase().includes(q);
    const roleMatch = m?.role && m.role.toLowerCase().includes(q);
    return usernameMatch || emailMatch || roleMatch;
  });

  const handleCopyOrgId = async () => {
    if (!profile?.org_id) return;
    try {
      await navigator.clipboard.writeText(profile.org_id);
      setCopied(true);
      showToast('Organization ID copied', 'success');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Could not copy Organization ID', 'error');
    }
  };

  const formatJoinDate = (dateStr) => {
    if (!dateStr) return null;
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return null;
    return date.toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
  };

  const getRoleBadgeStyle = (roleStr) => {
    const r = String(roleStr || '').toLowerCase();
    if (r === 'admin') return 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 dark:border-zinc-100';
    if (r === 'manager') return 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800';
    return 'bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700';
  };

  return (
    <div
      className="fixed inset-0 bg-black/45 backdrop-blur-xs z-50 flex justify-end"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-md bg-white dark:bg-zinc-900 border-l border-zinc-200 dark:border-zinc-800 shadow-xl h-full flex flex-col"
        onClick={(e) => e.stopPropagation()}
        aria-label="Team members"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 rounded-md">
              <Users className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Team Members</h2>
                <span className="text-xs font-medium px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                  {memberList.length}
                </span>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Workspace members and their roles
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {profile?.org_id && (
              <button
                type="button"
                onClick={handleCopyOrgId}
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-zinc-50 hover:bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700 rounded-md cursor-pointer"
                title="Copy Organization ID"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy ID'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 rounded-md cursor-pointer"
              aria-label="Close team members"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="p-4 border-b border-zinc-100 dark:border-zinc-800">
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by name or role..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200 dark:border-zinc-700 rounded-md text-zinc-800 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>
        </div>

        {/* Roster */}
        <div className="flex-1 space-y-2 overflow-y-auto p-4 bg-zinc-50/50 dark:bg-zinc-950/40">
          {filteredMembers.length > 0 ? (
            filteredMembers.map((member) => {
              const username = member?.username || member?.display_name || member?.email || 'Unnamed member';
              const isOnline = onlineUsernames.has(username);
              const assignedCount = taskList.filter(
                (t) => !t?.is_deleted && !t?.isDeleted && (t?.assigned_to === username || t?.assignedTo === username)
              ).length;
              const isCurrentUser = profile?.username === username || profile?.id === member?.id;
              const joinDate = formatJoinDate(member?.created_at);

              return (
                <div
                  key={member.id || username}
                  className="flex items-center gap-3 rounded-lg border border-zinc-200/80 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-800 dark:bg-zinc-200 text-xs font-semibold text-white dark:text-zinc-900">
                    {getInitials(username)}
                    <span
                      className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white dark:border-zinc-900 ${
                        isOnline ? 'bg-emerald-500' : 'bg-zinc-300 dark:bg-zinc-600'
                      }`}
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        {username}
                      </p>
                      {isCurrentUser && (
                        <span className="text-[11px] font-medium px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                          You
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                      <span>{assignedCount} {assignedCount === 1 ? 'task' : 'tasks'}</span>
                      {joinDate && (
                        <>
                          <span>·</span>
                          <span>Joined {joinDate}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1">
                    <span className={`text-[11px] font-medium px-2 py-0.5 rounded border capitalize ${getRoleBadgeStyle(member?.role)}`}>
                      {member?.role || 'member'}
                    </span>
                    <span className={`text-[11px] ${isOnline ? 'text-emerald-600 dark:text-emerald-400 font-medium' : 'text-zinc-400'}`}>
                      {isOnline ? 'Online' : 'Offline'}
                    </span>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="rounded-lg border border-dashed border-zinc-200 p-8 text-center bg-white dark:border-zinc-800 dark:bg-zinc-900">
              <User className="w-7 h-7 text-zinc-300 dark:text-zinc-600 mx-auto mb-2" />
              <p className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
                No team members match your filter
              </p>
              <p className="text-xs text-zinc-400 dark:text-zinc-500 mt-1">
                {searchQuery ? 'Try a different search term.' : 'Share your Invite ID so teammates can join.'}
              </p>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
