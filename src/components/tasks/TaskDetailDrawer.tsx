import { useEffect } from 'react';
import { Calendar, FolderKanban, Pencil, Trash2, X } from 'lucide-react';
import type { Task, TaskStatus } from '../../types';

interface TaskDetailDrawerProps {
  task: Task | null;
  onClose: () => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  onStatusChange: (task: Task, status: TaskStatus) => Promise<void>;
}

const STATUS_OPTIONS: TaskStatus[] = ['Pending', 'In Progress', 'Completed'];

function formatFullDate(iso: string | null): string {
  if (!iso) return 'No due date';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(iso));
}

export function TaskDetailDrawer({
  task,
  onClose,
  onEdit,
  onDelete,
  onStatusChange,
}: TaskDetailDrawerProps) {
  useEffect(() => {
    if (!task) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [task, onClose]);

  if (!task) return null;

  const isOverdue =
    task.status !== 'Completed' &&
    task.dueDate !== null &&
    new Date(task.dueDate).getTime() < new Date().setHours(0, 0, 0, 0);

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-950/40 backdrop-blur-[1px]">
      <div
        className="flex h-full w-full max-w-lg flex-col border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-label="Task details"
      >
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Task Details
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onEdit(task)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => onDelete(task)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors whitespace-nowrap shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close drawer"
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              {task.title}
            </h2>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span
                className={
                  task.priority === 'High'
                    ? 'font-semibold text-red-600 dark:text-red-400'
                    : task.priority === 'Medium'
                    ? 'font-medium text-amber-700 dark:text-amber-400'
                    : 'font-medium text-slate-600 dark:text-slate-300'
                }
              >
                {task.priority} Priority
              </span>
              <span aria-hidden="true">·</span>
              <span>{task.category}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                Created {formatFullDate(task.createdAt)}
              </span>
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
              Workflow Status
            </p>
            <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-slate-100 dark:bg-slate-950 p-1">
              {STATUS_OPTIONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => onStatusChange(task, option)}
                  className={`rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    task.status === option
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 border-y border-slate-100 dark:border-slate-800 py-4">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <Calendar className="h-3.5 w-3.5" />
                <span>Due Date</span>
              </div>
              <p
                className={`text-sm font-mono tabular-nums font-medium ${
                  isOverdue
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-slate-900 dark:text-slate-100'
                }`}
              >
                {formatFullDate(task.dueDate)}
                {isOverdue ? ' (Overdue)' : ''}
              </p>
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <FolderKanban className="h-3.5 w-3.5" />
                <span>Project</span>
              </div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                {task.projectName || 'Unassigned'}
              </p>
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
              Description
            </p>
            {task.description ? (
              <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                {task.description}
              </p>
            ) : (
              <p className="text-sm text-slate-400 dark:text-slate-500 italic">
                No description provided for this task.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
