import React, { useState } from 'react';
import { canAssignTasks, canUpdateTask, useTasks } from '../../Context/TaskContext';
import Card from '../kanban/Card';
import { Search, X, Plus, BarChart3, UserCheck } from 'lucide-react';

const COLUMNS = [
  { id: 'backlog', title: 'Backlog', accent: 'bg-slate-400' },
  { id: 'todo', title: 'To Do', accent: 'bg-indigo-500' },
  { id: 'in_progress', title: 'In Progress', accent: 'bg-amber-500' },
  { id: 'review', title: 'Review', accent: 'bg-purple-500' },
  { id: 'done', title: 'Done', accent: 'bg-emerald-500' }
];

const PRIORITY_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' }
];

export default function Board({ onOpenModal, onOpenAudit, showAnalytics, onToggleAnalytics }) {
  const { state, dispatch, updateTaskStatus, profile, showToast } = useTasks();
  const [activeOverColumn, setActiveOverColumn] = useState(null);

  const searchQuery = state.searchQuery?.trim().toLowerCase() || '';
  const isSearchActive = searchQuery.length > 0;
  const canCreateIssue = canAssignTasks(profile?.role);
  const isAdmin = profile?.role === 'admin';
  const assignedToMeOnly = Boolean(state.filters.assignedToMe);
  const hasActiveFilters = isSearchActive || state.filters.priority !== 'all' || assignedToMeOnly;

  const activeTasks = (state.tasks || []).filter(task => {
    if (task.is_deleted || task.isDeleted) return false;

    const assignedUser = task.assigned_to || task.assignedTo;
    if (profile?.role === 'employee' && assignedUser !== profile.username) {
      return false;
    }

    if (assignedToMeOnly && assignedUser !== profile?.username) {
      return false;
    }

    return state.filters.priority === 'all' || task.priority === state.filters.priority;
  });

  const handleDragOver = (e, columnId) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (activeOverColumn !== columnId) {
      setActiveOverColumn(columnId);
    }
  };

  const handleDragLeave = () => {
    setActiveOverColumn(null);
  };

  const handleDrop = async (e, targetStatus) => {
    e.preventDefault();
    setActiveOverColumn(null);

    const taskId = e.dataTransfer.getData('text/plain');
    if (!taskId) return;

    const task = state.tasks.find((candidate) => candidate.id === taskId);
    if (!task || !canUpdateTask(task, profile)) {
      showToast('You do not have permission to move this task.', 'error');
      return;
    }

    if (task.status !== targetStatus) {
      await updateTaskStatus(taskId, targetStatus);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 px-4 sm:px-6 pt-4 pb-6 gap-4">
      {/* Board Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Search */}
          <div className="relative w-full sm:w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search tasks..."
              value={state.searchQuery}
              onChange={(e) => dispatch({ type: 'SET_SEARCH_QUERY', payload: e.target.value })}
              className="w-full pl-8 pr-8 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
            {state.searchQuery && (
              <button
                type="button"
                onClick={() => dispatch({ type: 'SET_SEARCH_QUERY', payload: '' })}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Priority Filter Segmented Control */}
          <div
            className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5"
            role="group"
            aria-label="Filter by priority"
          >
            {PRIORITY_OPTIONS.map((opt) => {
              const active = state.filters.priority === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => dispatch({ type: 'SET_FILTERS', payload: { priority: opt.value } })}
                  aria-pressed={active}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white dark:bg-indigo-600 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* My Tasks Toggle */}
          {canCreateIssue && (
            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_FILTERS', payload: { assignedToMe: !assignedToMeOnly } })}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                assignedToMeOnly
                  ? 'bg-indigo-50 border-indigo-200 text-indigo-700 dark:bg-indigo-950/50 dark:border-indigo-800 dark:text-indigo-300'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              My tasks
            </button>
          )}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => dispatch({ type: 'RESET_FILTERS' })}
              className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 px-2 py-1 cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2">
          {isAdmin && (
            <button
              type="button"
              onClick={onToggleAnalytics}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                showAnalytics
                  ? 'bg-slate-100 border-slate-300 text-slate-800 dark:bg-slate-800 dark:border-slate-600 dark:text-slate-100'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
              title={showAnalytics ? 'Hide summary bar' : 'Show summary bar'}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Summary</span>
            </button>
          )}

          {canCreateIssue && (
            <button
              type="button"
              onClick={() => onOpenModal(null, 'backlog')}
              className="inline-flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-1.5 rounded-lg text-xs font-medium shadow-2xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New task</span>
            </button>
          )}
        </div>
      </div>

      {/* Columns Grid — fits 5 columns cleanly on lg+ (1024px/1280px+) with zero horizontal clipping */}
      <div className="flex-1 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3 items-stretch min-h-0">
        {COLUMNS.map(col => {
          const columnTasks = activeTasks.filter(t => {
            const s = t.status ? t.status.toLowerCase().replace('-', '_').trim() : '';
            const targetId = col.id.toLowerCase();

            if (targetId === 'review' && (s === 'qa' || s === 'review' || s === 'code_review')) return true;
            if (targetId === 'in_progress' && (s === 'in_progress' || s === 'in-progress')) return true;

            return s === targetId;
          });

          return (
            <section
              key={col.id}
              onDragOver={(e) => handleDragOver(e, col.id)}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(e, col.id)}
              className={`flex flex-col min-w-0 min-h-[280px] max-h-[calc(100vh-14.5rem)] rounded-xl p-3 bg-slate-100/80 border border-slate-200/70 dark:bg-slate-900/70 dark:border-slate-800 ${
                activeOverColumn === col.id
                  ? 'bg-indigo-50/70 border-dashed border-indigo-400 dark:bg-indigo-950/30 dark:border-indigo-500'
                  : ''
              }`}
            >
              <div className="flex items-center justify-between mb-3 px-1 select-none">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${col.accent}`} />
                  <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">
                    {col.title}
                  </h3>
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                    {columnTasks.length}
                  </span>
                </div>

                {canCreateIssue && (
                  <button
                    type="button"
                    onClick={() => onOpenModal(null, col.id)}
                    className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 dark:hover:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                    title={`Add task to ${col.title}`}
                    aria-label={`Add task to ${col.title}`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex-1 overflow-y-auto space-y-2.5 pr-0.5">
                {columnTasks.length > 0 ? (
                  columnTasks.map(task => (
                    <Card
                      key={task.id}
                      task={task}
                      onOpenModal={onOpenModal}
                      onOpenAudit={onOpenAudit}
                      isSearchActive={isSearchActive}
                      isSearchMatch={
                        !isSearchActive ||
                        task.title?.toLowerCase().includes(searchQuery) ||
                        (task.description || '').toLowerCase().includes(searchQuery)
                      }
                    />
                  ))
                ) : (
                  <div className="h-24 flex items-center justify-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg text-xs text-slate-400 dark:text-slate-500 select-none">
                    No tasks
                  </div>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
