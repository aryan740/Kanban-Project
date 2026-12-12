import React, { useState, useEffect } from 'react';
import { useTasks } from '../../Context/TaskContext';
import { supabase } from '../../lib/supabaseClient';
import { Building2, X, Edit2, Check, Copy } from 'lucide-react';

export default function OrganizationPanel({ isOpen, onClose, profile: propProfile, memberCount }) {
  const { state, dispatch, profile: contextProfile, showToast } = useTasks();

  const currentProfile = contextProfile || propProfile;
  const isAdmin = currentProfile?.role === 'admin';

  const [isEditing, setIsEditing] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [submitting, setSubmitting] = useState(false);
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

  const handleCopyOrgId = async () => {
    const orgId = currentProfile?.org_id;
    if (!orgId) return;

    try {
      await navigator.clipboard.writeText(orgId);
      setCopied(true);
      showToast('Organization ID copied', 'success');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Failed to copy Organization ID', 'error');
    }
  };

  const handleStartEdit = () => {
    setInputValue(state.orgName || '');
    setIsEditing(true);
  };

  const handleSaveOrgName = async (e) => {
    e.preventDefault();
    if (!isAdmin) return showToast('Only admins can rename the workspace.', 'error');
    if (!inputValue.trim()) return showToast('Please enter a workspace name.', 'error');

    setSubmitting(true);
    try {
      const { error } = await supabase
        .from('organizations')
        .upsert({
          id: currentProfile.org_id,
          name: inputValue.trim(),
          updated_at: new Date().toISOString()
        }, { onConflict: 'id' });

      if (error) throw error;

      dispatch({ type: 'SET_ORG_NAME', payload: inputValue.trim() });
      setIsEditing(false);
      showToast('Workspace name updated', 'success');
    } catch (err) {
      showToast(`Couldn't update workspace: ${err.message}`, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <section
        className="w-full max-w-md rounded-lg border border-zinc-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
        aria-labelledby="organization-panel-title"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-3.5 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
            <h2 id="organization-panel-title" className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Workspace Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
            aria-label="Close workspace settings"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Details */}
        <dl className="grid grid-cols-2 gap-3 p-5 text-sm">
          {/* Org Name */}
          <div className="col-span-2 rounded-md bg-zinc-50 p-3.5 dark:bg-zinc-950/60 border border-zinc-200/80 dark:border-zinc-800">
            <dt className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Workspace name</dt>

            {isEditing && isAdmin ? (
              <form onSubmit={handleSaveOrgName} className="flex items-center gap-2 mt-2">
                <input
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder="Enter workspace name"
                  className="flex-1 px-2.5 py-1.5 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-md text-xs font-medium focus:border-blue-600 focus:outline-none text-zinc-900 dark:text-zinc-100"
                  maxLength={50}
                  required
                  disabled={submitting}
                  autoFocus
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="p-1.5 bg-blue-600 text-white rounded-md hover:bg-blue-700 cursor-pointer disabled:opacity-50"
                  title="Save"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="p-1.5 bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 rounded-md hover:bg-zinc-300 dark:hover:bg-zinc-700 cursor-pointer"
                  title="Cancel"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </form>
            ) : (
              <dd className="mt-1 font-semibold text-zinc-900 dark:text-zinc-100 flex items-center justify-between">
                <span className={state.orgName ? '' : 'text-zinc-400 font-normal text-xs'}>
                  {state.orgName || 'Unnamed workspace'}
                </span>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={handleStartEdit}
                    className="p-1.5 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 rounded-md cursor-pointer"
                    title="Rename workspace"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </dd>
            )}
          </div>

          {/* Org ID */}
          <div className="col-span-2 rounded-md bg-zinc-50 p-3.5 dark:bg-zinc-950/60 border border-zinc-200/80 dark:border-zinc-800">
            <dt className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Invite ID <span className="text-zinc-400 font-normal">(share with teammates to join)</span>
            </dt>
            <dd className="mt-1.5 flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-medium text-zinc-700 dark:text-zinc-200 truncate">
                {currentProfile?.org_id || 'Unavailable'}
              </span>
              {currentProfile?.org_id && (
                <button
                  type="button"
                  onClick={handleCopyOrgId}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer shrink-0"
                >
                  {copied ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-500" />
                      <span className="text-emerald-600 dark:text-emerald-400">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              )}
            </dd>
          </div>

          {/* Member Count */}
          <div className="rounded-md bg-zinc-50 p-3 dark:bg-zinc-950/60 border border-zinc-200/80 dark:border-zinc-800">
            <dt className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Team size</dt>
            <dd className="mt-1 font-semibold text-zinc-900 dark:text-zinc-100">
              {memberCount || 1} {memberCount === 1 ? 'member' : 'members'}
            </dd>
          </div>

          {/* User Role */}
          <div className="rounded-md bg-zinc-50 p-3 dark:bg-zinc-950/60 border border-zinc-200/80 dark:border-zinc-800">
            <dt className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Your role</dt>
            <dd className="mt-1 inline-flex rounded bg-zinc-200/70 dark:bg-zinc-800 px-2 py-0.5 text-xs font-medium capitalize text-zinc-800 dark:text-zinc-200">
              {currentProfile?.role || 'Member'}
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
