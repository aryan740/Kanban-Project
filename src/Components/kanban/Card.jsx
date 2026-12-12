import React from 'react';
import { canManageOrganization, canUpdateTask, useTasks } from '../../Context/TaskContext';
import { Calendar, CheckSquare, Edit3, Trash2, History, User } from 'lucide-react';

const PRIORITY_STYLES = {
  high: {
    text: 'text-rose-600 dark:text-rose-400',
    dot: 'bg-rose-500',
    label: 'High'
  },
  medium: {
    text: 'text-amber-600 dark:text-amber-400',
    dot: 'bg-amber-500',
    label: 'Medium'
  },
  low: {
    text: 'text-zinc-500 dark:text-zinc-400',
    dot: 'bg-zinc-400',
    label: 'Low'
  }
};

function parseDueDate(dueDateValue) {
  if (!dueDateValue) return null;
  if (typeof dueDateValue === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dueDateValue)) {
    const [year, month, day] = dueDateValue.split('-').map(Number);
    return new Date(year, month - 1, day);
  }
  const parsed = new Date(dueDateValue);
  if (isNaN(parsed.getTime())) return null;
  parsed.setHours(0, 0, 0, 0);
  return parsed;
}

export default function Card({ task, onOpenModal, onOpenAudit, isSearchActive = false, isSearchMatch = true }) {
  const { deleteTask, profile, showToast } = useTasks();

  const assignedUser = task.assigned_to || task.assignedTo || null;
  const dueDateValue = task.due_date || task.dueDate || null;
  const subtasks = Array.isArray(task.subtasks) ? task.subtasks : (Array.isArray(task.subTasks) ? task.subTasks : []);
  const completedSubtasks = subtasks.filter(s => s.completed).length;
  const subtaskPercent = subtasks.length > 0 ? Math.round((completedSubtasks / subtasks.length) * 100) : 0;

  const isDone = task.status === 'done' || task.status === 'Done';
  const dueDateObj = parseDueDate(dueDateValue);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const isOverdue = Boolean(dueDateObj && !isDone && dueDateObj < today);
  const isDueToday = Boolean(dueDateObj && !isDone && dueDateObj.getTime() === today.getTime());

  const priorityKey = (task.priority || 'medium').toLowerCase();
  const priorityTheme = PRIORITY_STYLES[priorityKey] || PRIORITY_STYLES.medium;

  const canUpdate = canUpdateTask(task, profile);
  const canDelete = profile?.role === 'admin' || profile?.role === 'manager' || canManageOrganization(profile?.role);

  const handleDragStart = (e) => {
    if (!canUpdate) {
      e.preventDefault();
      showToast('You can only move tasks assigned to you.', 'error');
      return;
    }
    window.getSelection()?.removeAllRanges();
    e.dataTransfer.setData('text/plain', task.id);
    e.dataTransfer.effectAllowed = 'move';
  };

  return (
    <div
      draggable={canUpdate}
      onDragStart={handleDragStart}
      onClick={() => { if (canUpdate) onOpenModal(task); }}
      className={`group relative rounded-lg border border-zinc-200/90 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3 shadow-2xs hover:border-zinc-300 dark:hover:border-zinc-700 select-none ${
        isSearchActive
          ? isSearchMatch
            ? 'ring-2 ring-blue-500/30'
            : 'opacity-25 pointer-events-none'
          : ''
      } ${canUpdate ? 'cursor-pointer' : 'cursor-default opacity-80'}`}
    >
      {/* Top Row: Priority + Quick Actions */}
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${priorityTheme.text}`}>
          <span className={`w-1.5 h-1.5 rounded-full ${priorityTheme.dot}`} />
          {priorityTheme.label}
        </span>

        <div
          className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity flex items-center gap-0.5"
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onMouseDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onOpenAudit(task);
            }}
            className="p-1 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 rounded cursor-pointer"
            title="View task activity"
            aria-label="View task activity"
          >
            <History className="w-3.5 h-3.5" />
          </button>

          {canUpdate && (
            <button
              type="button"
              onMouseDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onOpenModal(task);
              }}
              className="p-1 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 rounded cursor-pointer"
              title={canDelete ? 'Edit task' : 'Update progress'}
              aria-label={canDelete ? 'Edit task' : 'Update progress'}
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
          )}

          {canDelete && (
            <button
              type="button"
              onMouseDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                console.log('Delete clicked for task:', task.id);
                deleteTask(task.id);
              }}
              className="p-1 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 rounded cursor-pointer"
              title="Move to trash"
              aria-label="Move task to trash"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Title & Description */}
      <h4 className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100 leading-snug line-clamp-2">
        {task.title}
      </h4>

      {task.description && (
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2 leading-relaxed">
          {task.description}
        </p>
      )}

      {/* Checklist Progress */}
      {subtasks.length > 0 && (
        <div className="mt-2.5 space-y-1">
          <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1 font-medium">
              <CheckSquare className="w-3 h-3" />
              Checklist
            </span>
            <span className="tabular-nums font-medium">
              {completedSubtasks}/{subtasks.length}
            </span>
          </div>
          <div className="w-full h-1 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-[width] duration-300 ${
                completedSubtasks === subtasks.length ? 'bg-emerald-600' : 'bg-blue-600 dark:bg-blue-500'
              }`}
              style={{ width: `${subtaskPercent}%` }}
            />
          </div>
        </div>
      )}

      {/* Footer: Due Date & Assignee */}
      {(dueDateObj || assignedUser) && (
        <div className="mt-2.5 pt-2 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-2 text-[11px]">
          {dueDateObj ? (
            <span
              className={`inline-flex items-center gap-1 font-medium ${
                isOverdue
                  ? 'text-rose-600 dark:text-rose-400'
                  : isDueToday
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              <Calendar className="w-3 h-3 shrink-0" />
              {dueDateObj.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
              {isOverdue ? ' · Overdue' : isDueToday ? ' · Today' : ''}
            </span>
          ) : (
            <span />
          )}

          {assignedUser && (
            <span
              className="inline-flex items-center gap-1 rounded bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 text-zinc-600 dark:text-zinc-300 font-medium max-w-[130px]"
              title={`Assigned to ${assignedUser}`}
            >
              <User className="w-3 h-3 text-zinc-400 shrink-0" />
              <span className="truncate">{assignedUser}</span>
            </span>
          )}
        </div>
      )}
    </div>
  );
}
