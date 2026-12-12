import React, { Suspense, lazy, useState, useEffect } from 'react';
import { useTasks } from './Context/TaskContext';
import { supabase } from './lib/supabaseClient';
import Header from './Components/layout/Header';
import Board from './Components/layout/Board';
import Analytics from './Components/dashboard/Analytics';
import { AlertTriangle, Building2, UserPlus } from 'lucide-react';

const Auth = lazy(() => import('./Components/auth/Auth'));
const Modal = lazy(() => import('./Components/shared/Modal'));
const AuditSidebar = lazy(() => import('./Components/dashboard/AuditSidebar'));
const GlobalLogCenter = lazy(() => import('./Components/dashboard/GlobalLogCenter'));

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
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-xs space-y-5">
        <div>
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Finish setting up your workspace
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Create a new team workspace or join an existing one with an Invite ID.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setMode('create')}
            className={`px-3 py-2 rounded-md border text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer ${
              mode === 'create'
                ? 'bg-zinc-900 border-zinc-900 text-white dark:bg-zinc-100 dark:border-zinc-100 dark:text-zinc-900'
                : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" /> Create workspace
          </button>
          <button
            type="button"
            onClick={() => setMode('join')}
            className={`px-3 py-2 rounded-md border text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer ${
              mode === 'join'
                ? 'bg-zinc-900 border-zinc-900 text-white dark:bg-zinc-100 dark:border-zinc-100 dark:text-zinc-900'
                : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" /> Join workspace
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'create' ? (
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Workspace name
              </label>
              <input
                type="text"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                placeholder="e.g. Product Team"
                className="w-full px-3 py-2 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm text-zinc-900 dark:text-zinc-100 focus:border-blue-600 focus:outline-none"
                required
              />
            </div>
          ) : (
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Organization ID
              </label>
              <input
                type="text"
                value={targetOrgId}
                onChange={(e) => setTargetOrgId(e.target.value)}
                placeholder="Paste Organization ID"
                className="w-full px-3 py-2 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm font-mono text-zinc-900 dark:text-zinc-100 focus:border-blue-600 focus:outline-none"
                required
              />
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => supabase.auth.signOut()}
              className="text-xs font-medium text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200 cursor-pointer"
            >
              Sign out
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-md cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Saving...' : 'Continue'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function PageSpinner({ label = 'Loading workspace...' }) {
  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100 flex flex-col items-center justify-center gap-3">
      <div className="w-5 h-5 border-2 border-zinc-400 border-t-zinc-900 dark:border-zinc-700 dark:border-t-zinc-100 rounded-full animate-spin" />
      <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{label}</span>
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
        <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100 flex flex-col items-center justify-center gap-4 p-4 text-center">
          <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50 rounded-lg text-amber-600 dark:text-amber-400">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Setting up your profile...
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm">
              Your profile is taking longer than expected to load. Sign out and try again.
            </p>
          </div>
          <button
            type="button"
            onClick={handleFallbackSignOut}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-md cursor-pointer"
          >
            Sign Out / Try Again
          </button>
        </div>
      );
    }

    return <PageSpinner />;
  }

  if (!user) {
    return (
      <Suspense fallback={<PageSpinner label="Loading..." />}>
        <Auth />
      </Suspense>
    );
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
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100 antialiased flex flex-col">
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

      <Suspense fallback={null}>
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

        {showGeneralLogs && (
          <GlobalLogCenter
            isOpen={showGeneralLogs}
            onClose={() => setShowGeneralLogs(false)}
          />
        )}
      </Suspense>
    </div>
  );
}
