import { useEffect, useRef, useState } from 'react';
import { Bell, CalendarClock, AlertCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { DashboardAlert } from '../../types';

interface NotificationPopoverProps {
  alerts: DashboardAlert[];
}

function formatDueShort(iso: string): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(new Date(iso));
}

export function NotificationPopover({ alerts }: NotificationPopoverProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Deadline notifications"
        aria-expanded={open}
        className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
      >
        <Bell className="h-4 w-4" />
        {alerts.length > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-mono font-semibold text-white tabular-nums">
            {alerts.length > 9 ? '9+' : alerts.length}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl z-40 overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-4 py-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Deadline Alerts
            </h3>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {alerts.length} active
            </span>
          </div>

          {alerts.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                All caught up
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                No overdue tasks or deadlines due within the next 48 hours.
              </p>
            </div>
          ) : (
            <ul className="max-h-80 divide-y divide-slate-100 dark:divide-slate-800 overflow-y-auto">
              {alerts.map((alert) => (
                <li key={alert.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      navigate(`/tasks?search=${encodeURIComponent(alert.title)}`);
                    }}
                    className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
                  >
                    {alert.kind === 'overdue' ? (
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
                    ) : (
                      <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {alert.title}
                      </p>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span
                          className={
                            alert.kind === 'overdue'
                              ? 'font-medium text-red-600 dark:text-red-400'
                              : 'font-medium text-amber-700 dark:text-amber-400'
                          }
                        >
                          {alert.kind === 'overdue' ? 'Overdue' : 'Due soon'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatDueShort(alert.dueDate)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{alert.priority}</span>
                      </div>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="border-t border-slate-100 dark:border-slate-800 px-4 py-2.5">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                navigate('/tasks');
              }}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
            >
              View all tasks
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
