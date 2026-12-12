import React from 'react';
import { useTasks } from '../../Context/TaskContext';
import { AlertCircle, AlertTriangle, CheckCircle2, Clock, ListTodo } from 'lucide-react';

export default function Analytics() {
  const { state } = useTasks();
  const tasks = Array.isArray(state?.tasks) ? state.tasks : [];

  const activeTasks = tasks.filter(t => !t?.is_deleted && !t?.isDeleted);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const totalTasks = activeTasks.length;

  const inProgressTasks = activeTasks.filter(
    t => t?.status === 'in_progress' || t?.status === 'in-progress' || t?.status === 'In Progress'
  ).length;

  const completedTasks = activeTasks.filter(
    t => t?.status === 'done' || t?.status === 'Done'
  ).length;

  const highPriorityTasks = activeTasks.filter(
    t => (t?.priority === 'high' || t?.priority === 'High') && t?.status !== 'done' && t?.status !== 'Done'
  ).length;

  const overdueTasks = activeTasks.filter(t => {
    const isDone = t?.status === 'done' || t?.status === 'Done';
    if (isDone) return false;

    const dueDateVal = t?.due_date || t?.dueDate;
    if (!dueDateVal) return false;

    let taskDate;
    if (typeof dueDateVal === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dueDateVal)) {
      const [year, month, day] = dueDateVal.split('-').map(Number);
      taskDate = new Date(year, month - 1, day);
    } else {
      taskDate = new Date(dueDateVal);
    }

    if (isNaN(taskDate.getTime())) return false;

    taskDate.setHours(0, 0, 0, 0);
    return taskDate < today;
  }).length;

  const metricCards = [
    {
      title: 'Total Issues',
      value: totalTasks,
      icon: <ListTodo className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />,
    },
    {
      title: 'In Progress',
      value: inProgressTasks,
      icon: <Clock className="w-4 h-4 text-sky-600 dark:text-sky-400" />,
    },
    {
      title: 'Completed',
      value: completedTasks,
      icon: <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
    },
    {
      title: 'Overdue',
      value: overdueTasks,
      icon: <AlertTriangle className={`w-4 h-4 ${overdueTasks > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-400'}`} />,
    },
    {
      title: 'High Severity',
      value: highPriorityTasks,
      icon: <AlertCircle className={`w-4 h-4 ${highPriorityTasks > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400'}`} />,
    },
  ];

  return (
    <div className="px-4 sm:px-6 pt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
      {metricCards.map((card) => (
        <div
          key={card.title}
          className="px-4 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex items-center justify-between gap-3"
        >
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {card.title}
            </p>
            <p className="text-xl font-semibold text-slate-700 dark:text-slate-200 tabular-nums mt-0.5">
              {card.value}
            </p>
          </div>
          <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-100 dark:border-slate-700/60">
            {card.icon}
          </div>
        </div>
      ))}
    </div>
  );
}
