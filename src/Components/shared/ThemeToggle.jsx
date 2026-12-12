import React from 'react';
import { useTasks } from '../../Context/TaskContext';
import { Laptop, Moon, Sun } from 'lucide-react';

export default function ThemeToggle() {
  const { state, dispatch } = useTasks();
  const modes = [
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
    { value: 'system', label: 'System', icon: Laptop },
  ];

  return (
    <div
      className="flex items-center rounded-md border border-zinc-200 bg-zinc-100/70 p-0.5 dark:border-zinc-800 dark:bg-zinc-900"
      role="group"
      aria-label="Theme preference"
    >
      {modes.map(({ value, label, icon }) => {
        const isSelected = state.theme === value;
        const ThemeIcon = icon;
        return (
          <button
            key={value}
            type="button"
            onClick={() => {
              localStorage.setItem('synapse_theme', value);
              dispatch({ type: 'SET_THEME', payload: value });
            }}
            className={`rounded p-1.5 cursor-pointer ${
              isSelected
                ? 'bg-white text-zinc-900 shadow-2xs dark:bg-zinc-800 dark:text-zinc-100'
                : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
            }`}
            title={`${label} theme`}
            aria-label={`${label} theme`}
            aria-pressed={isSelected}
          >
            <ThemeIcon className="h-3.5 w-3.5" />
          </button>
        );
      })}
    </div>
  );
}
