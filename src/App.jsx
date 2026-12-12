import React, { useState, useEffect } from 'react';
import { useTasks } from './Context/TaskContext';
import { supabase } from './lib/supabaseClient';
import Auth from './Components/auth/Auth';
import Header from './Components/layout/Header';
import Board from './Components/layout/Board';
import Modal from './Components/shared/Modal';
import Analytics from './Components/dashboard/Analytics';
import AuditSidebar from './Components/dashboard/AuditSidebar';
import GlobalLogCenter from './Components/dashboard/GlobalLogCenter';
import { AlertTriangle, Building2, UserPlus } from 'lucide-react';

function MissingWorkspaceSetup({ user, profile, refreshProfile, showToast }) {
  const [mode, setMode] = useState('create');
  const [orgName, setOrgName] = useState('');
  const [targetOrgId, setTargetOrgId] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      let resolvedOrgId = targetOrgId.trim();
      let nextRole = 'employee';

      if (mode === 'create') {
        if (!orgName.trim()) throw new Error('Please enter a workspace name.');
        resolvedOrgId = `org_${Math.random().toString(36).substring(2, 10)}`;
        const { error: orgError } = await supabase
          .from('organizations')
          .insert([{
            id: resolvedOrgId,
            name: orgName.trim(),
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          }]);
        if (orgError) throw orgError;
        nextRole = 'admin';
      } else if (!resolvedOrgId) {
        throw new Error('Please enter an Organization ID.');
      }

      const { error: profileError } = await supabase
        .from('profiles')
        .upsert([{
          id: user.id,
          username: profile.username || user.email?.split('@')[0] || 'User',
          role: nextRole,
          org_id: resolvedOrgId,
          updated_at: new Date().toISOString()
        }]);
      if (profileError) throw profileError;

      await refreshProfile(user.id);
      showToast('Workspace ready', 'success');
    } catch (err) {
      showToast(err.message || 'Workspace setup failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Finish setting up your workspace
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Create a new team workspace or join an existing one with an Invite ID.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setMode('create')}
            className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer ${
              mode === 'create'
                ? 'bg-indigo-50 border-indigo-200 text-indigo-700 dark:bg-indigo-950/60 dark:border-indigo-800 dark:text-indigo-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" /> Create workspace
          </button>
          <button
            type="button"
            onClick={() => setMode('join')}
            className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer ${
              mode === 'join'
                ? 'bg-indigo-50 border-indigo-200 text-indigo-700 dark:bg-indigo-950/60 dark:border-indigo-800 dark:text-indigo-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" /> Join workspace
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'create' ? (
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Workspace name
              </label>
              <input
                type="text"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                placeholder="e.g. Product Team"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
                required
              />
            </div>
          ) : (
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Organization ID
              </label>
              <input
                type="text"
                value={targetOrgId}
                onChange={(e) => setTargetOrgId(e.target.value)}
                placeholder="Paste Organization ID"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
                required
              />
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => supabase.auth.signOut()}
              className="text-xs font-medium text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
            >
              Sign out
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium rounded-lg cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Saving...' : 'Continue'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function App() {
  const { user, profile, loading, isWorkspaceHydrating, refreshProfile, showToast } = useTasks();
  const [modalState, setModalState] = useState(null);
  const [activeAuditTask, setActiveAuditTask] = useState(null);
  const [showGeneralLogs, setShowGeneralLogs] = useState(false);
  const [showAnalytics, setShowAnalytics] = useState(true);
  const [timedOutUid, setTimedOutUid] = useState(null);

  useEffect(() => {
    if (!user || profile) return;
    const timer = setTimeout(() => {
      setTimedOutUid(user.id);
    }, 6000);
    return () => clearTimeout(timer);
  }, [user, profile]);

  const handleOpenModal = (task = null, initialStatus = 'backlog') => {
    if (task) {
      setModalState({ mode: 'edit', task });
    } else {
      setModalState({ mode: 'create', initialStatus });
    }
  };

  const handleFallbackSignOut = async () => {
    await supabase.auth.signOut();
    window.location.reload();
  };

  if (loading || (user && !profile) || (user && profile?.org_id && isWorkspaceHydrating)) {
    if (user && !profile && timedOutUid === user.id) {
      return (
        <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 flex flex-col items-center justify-center gap-4 p-4 text-center">
          <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50 rounded-xl text-amber-600 dark:text-amber-400">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Setting up your profile...
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm">
              Your profile is taking longer than expected to load. Sign out and try again.
            </p>
          </div>
          <button
            type="button"
            onClick={handleFallbackSignOut}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium rounded-lg transition-colors cursor-pointer"
          >
            Sign Out / Try Again
          </button>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 flex flex-col items-center justify-center gap-3">
        <div className="w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Loading workspace...
        </span>
      </div>
    );
  }

  if (!user) {
    return <Auth />;
  }

  if (profile && !profile.org_id) {
    return (
      <MissingWorkspaceSetup
        user={user}
        profile={profile}
        refreshProfile={refreshProfile}
        showToast={showToast}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 antialiased flex flex-col">
      <Header onOpenGeneralLogs={() => setShowGeneralLogs(true)} />

      {profile?.role === 'admin' && showAnalytics && <Analytics />}

      <main className="flex-1 flex flex-col min-h-0">
        <Board
          onOpenModal={handleOpenModal}
          onOpenAudit={setActiveAuditTask}
          showAnalytics={showAnalytics}
          onToggleAnalytics={() => setShowAnalytics((prev) => !prev)}
        />
      </main>

      {modalState && (
        <Modal
          mode={modalState.mode}
          taskToEdit={modalState.task}
          initialStatus={modalState.initialStatus}
          onClose={() => setModalState(null)}
        />
      )}

      {activeAuditTask && (
        <AuditSidebar
          task={activeAuditTask}
          onClose={() => setActiveAuditTask(null)}
        />
      )}

      <GlobalLogCenter
        isOpen={showGeneralLogs}
        onClose={() => setShowGeneralLogs(false)}
      />
    </div>
  );
}
