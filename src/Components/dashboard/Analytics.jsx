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

  const metrics = [
    {
      title: 'Total Issues',
      value: totalTasks,
      icon: <ListTodo className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500" />,
    },
    {
      title: 'In Progress',
      value: inProgressTasks,
      icon: <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-500" />,
    },
    {
      title: 'Completed',
      value: completedTasks,
      icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-500" />,
    },
    {
      title: 'Overdue',
      value: overdueTasks,
      icon: <AlertTriangle className={`w-3.5 h-3.5 ${overdueTasks > 0 ? 'text-amber-600 dark:text-amber-500' : 'text-zinc-400 dark:text-zinc-500'}`} />,
    },
    {
      title: 'High Severity',
      value: highPriorityTasks,
      icon: <AlertCircle className={`w-3.5 h-3.5 ${highPriorityTasks > 0 ? 'text-rose-600 dark:text-rose-500' : 'text-zinc-400 dark:text-zinc-500'}`} />,
    },
  ];

  return (
    <div className="px-4 sm:px-6 pt-3.5">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-lg bg-white dark:bg-zinc-900">
        {metrics.map((item) => (
          <div key={item.title} className="px-4 py-2.5 flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                {item.title}
              </p>
              <p className="text-lg font-semibold text-zinc-800 dark:text-zinc-100 tabular-nums leading-tight mt-0.5">
                {item.value}
              </p>
            </div>
            {item.icon}
          </div>
        ))}
      </div>
    </div>
  );
}
