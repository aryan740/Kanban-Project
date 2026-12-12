import React, { useState, useEffect } from 'react';
import { useTasks } from '../../Context/TaskContext';
import { supabase } from '../../lib/supabaseClient';
import { X, RefreshCw, Trash2, History, CheckCircle2, Clock } from 'lucide-react';

export default function GlobalLogCenter({ isOpen, onClose }) {
  const { state, profile, fetchTasks, logTaskAction, showToast } = useTasks();
  const [activeTab, setActiveTab] = useState('deleted');
  const [deletedTasks, setDeletedTasks] = useState([]);
  const [loadingDeleted, setLoadingDeleted] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const orgId = profile?.org_id || null;

  useEffect(() => {
    if (!isOpen || !orgId) return;
    let isMounted = true;

    const loadDeletedTasks = async () => {
      setLoadingDeleted(true);
      try {
        const { data, error } = await supabase
          .from('tasks')
          .select('*')
          .eq('org_id', orgId)
          .eq('is_deleted', true)
          .order('updated_at', { ascending: false });

        if (!isMounted) return;
        if (!error && data) {
          setDeletedTasks(data);
        } else if (error) {
          console.error('Failed to fetch deleted tasks:', error.message);
        }
      } catch (err) {
        console.error('Error fetching deleted tasks:', err.message);
      } finally {
        if (isMounted) setLoadingDeleted(false);
      }
    };

    loadDeletedTasks();
    return () => {
      isMounted = false;
    };
  }, [isOpen, orgId]);

  if (!isOpen) return null;

  const tasks = Array.isArray(state?.tasks) ? state.tasks : [];

  const activeTasks = tasks.filter(
    task => !task?.is_deleted && !task?.isDeleted && task?.status !== 'archived'
  );

  const recentTasks = [...activeTasks].sort((a, b) => {
    const dateA = new Date(a.updated_at || a.updatedAt || a.created_at || a.createdAt || 0);
    const dateB = new Date(b.updated_at || b.updatedAt || b.created_at || b.createdAt || 0);
    return dateB - dateA;
  }).slice(0, 15);

  const canManageTrash = profile?.role === 'admin' || profile?.role === 'manager';

  const handleRestore = async (task) => {
    const restoredStatus = task.status && task.status !== 'archived' ? task.status : 'todo';
    const { error } = await supabase
      .from('tasks')
      .update({
        is_deleted: false,
        status: restoredStatus,
        updated_at: new Date().toISOString()
      })
      .eq('id', task.id);

    if (error) {
      showToast(`Couldn't restore task: ${error.message}`, 'error');
      return;
    }

    setDeletedTasks(prev => prev.filter(t => t.id !== task.id));
    if (logTaskAction) {
      await logTaskAction(task.id, 'TASK_RESTORED', `Restored "${task.title}"`);
    }
    if (fetchTasks) {
      await fetchTasks();
    }
    showToast('Task restored', 'success');
  };

  const handlePermanentDelete = async (taskId) => {
    const { error } = await supabase
      .from('tasks')
      .delete()
      .eq('id', taskId);

    if (error) {
      showToast(`Couldn't delete permanently: ${error.message}`, 'error');
      return;
    }

    setConfirmDeleteId(null);
    setDeletedTasks(prev => prev.filter(t => t.id !== taskId));
    showToast('Task permanently deleted', 'info');
  };

  const formatDateTime = (dateStr) => {
    if (!dateStr) return 'N/A';
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return 'N/A';
    return date.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatStatus = (statusStr) => {
    if (!statusStr) return 'Backlog';
    const s = String(statusStr).toLowerCase();
    if (s === 'in_progress' || s === 'in-progress') return 'In Progress';
    if (s === 'todo') return 'To Do';
    if (s === 'done') return 'Done';
    if (s === 'review') return 'Review';
    if (s === 'backlog') return 'Backlog';
    return statusStr.charAt(0).toUpperCase() + statusStr.slice(1);
  };

  return (
    <div
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 rounded-xl shadow-xl max-w-2xl w-full max-h-[80vh] flex flex-col dark:bg-slate-900 dark:border-slate-700 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 rounded-lg">
              <History className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Workspace Activity & Trash
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Restore deleted tasks or inspect recent changes
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 hover:bg-slate-100 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-100 dark:border-slate-800 px-5">
          <button
            type="button"
            onClick={() => setActiveTab('deleted')}
            className={`px-3 py-2.5 text-xs font-medium transition-colors border-b-2 cursor-pointer ${
              activeTab === 'deleted'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 dark:border-indigo-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            Deleted Tasks ({deletedTasks.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('recent')}
            className={`px-3 py-2.5 text-xs font-medium transition-colors border-b-2 cursor-pointer ${
              activeTab === 'recent'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 dark:border-indigo-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            Recent Changes ({recentTasks.length})
          </button>
        </div>

        {/* Content */}
        <div className="p-5 flex-1 overflow-y-auto space-y-2.5">
          {activeTab === 'deleted' && (
            loadingDeleted ? (
              <div className="h-44 flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
                <div className="w-5 h-5 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                <span>Loading trash...</span>
              </div>
            ) : deletedTasks.length > 0 ? (
              deletedTasks.map(task => (
                <div
                  key={task.id}
                  className="border border-slate-200 bg-slate-50/60 p-3.5 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <div className="space-y-1 max-w-md">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-xs font-semibold text-slate-700 line-through decoration-slate-400 dark:text-slate-200">
                        {task.title || 'Untitled Task'}
                      </h4>
                      <span className="text-[11px] font-medium px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                        Deleted
                      </span>
                    </div>
                    {task.description && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                        {task.description}
                      </p>
                    )}
                    <p className="text-[11px] text-slate-400 dark:text-slate-500">
                      Assignee: <span className="text-slate-600 dark:text-slate-300">{task.assigned_to || task.assignedTo || 'Unassigned'}</span>
                    </p>
                  </div>

                  {canManageTrash && (
                    <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                      <button
                        type="button"
                        onClick={() => handleRestore(task)}
                        className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Restore Task</span>
                      </button>

                      {confirmDeleteId === task.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handlePermanentDelete(task.id)}
                            className="bg-rose-600 hover:bg-rose-700 text-white px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="bg-slate-200 hover:bg-slate-300 text-slate-700 dark:bg-slate-700 dark:text-slate-200 px-2 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(task.id)}
                          className="flex items-center gap-1.5 bg-white hover:bg-rose-50 text-rose-600 dark:bg-slate-900 dark:hover:bg-rose-950/50 dark:text-rose-400 border border-slate-200 dark:border-slate-700 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Permanently Delete</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div className="h-44 border border-dashed border-slate-200 rounded-xl flex flex-col items-center justify-center text-slate-400 text-xs gap-2 dark:border-slate-800">
                <CheckCircle2 className="w-6 h-6 text-slate-300 dark:text-slate-600" />
                <span className="font-medium text-slate-500 dark:text-slate-400">
                  No deleted tasks found. Everything is active.
                </span>
              </div>
            )
          )}

          {activeTab === 'recent' && (
            recentTasks.length > 0 ? (
              recentTasks.map(task => (
                <div
                  key={task.id}
                  className="border border-slate-200/80 bg-white p-3 rounded-xl flex items-center justify-between gap-4 dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <div className="space-y-0.5 max-w-md">
                    <h4 className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                      {task.title || 'Untitled Task'}
                    </h4>
                    <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span>Status: <strong className="font-medium text-slate-700 dark:text-slate-300">{formatStatus(task.status)}</strong></span>
                      <span>·</span>
                      <span>Assignee: <strong className="font-medium text-slate-700 dark:text-slate-300">{task.assigned_to || task.assignedTo || 'Unassigned'}</strong></span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400 dark:text-slate-500 whitespace-nowrap">
                    <Clock className="w-3 h-3" />
                    <span>{formatDateTime(task.updated_at || task.updatedAt || task.created_at || task.createdAt)}</span>
                  </div>
                </div>
              ))
            ) : (
              <div className="h-44 border border-dashed border-slate-200 rounded-xl flex flex-col items-center justify-center text-slate-400 text-xs gap-2 dark:border-slate-800">
                <Clock className="w-6 h-6 text-slate-300 dark:text-slate-600" />
                <span className="font-medium text-slate-500 dark:text-slate-400">
                  No recent changes yet.
                </span>
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}
