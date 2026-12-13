export function DashboardSkeleton() {
  return (
    <div className="space-y-8 animate-pulse" aria-label="Loading dashboard">
      <div className="space-y-2">
        <div className="h-7 w-64 rounded bg-slate-200 dark:bg-slate-800" />
        <div className="h-4 w-96 max-w-full rounded bg-slate-200/70 dark:bg-slate-800/70" />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={idx}
            className="h-24 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
          >
            <div className="h-3 w-20 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-7 w-14 rounded bg-slate-200 dark:bg-slate-800" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 h-72 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5" />
        <div className="lg:col-span-5 h-72 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5" />
      </div>
    </div>
  );
}

export function TaskListSkeleton() {
  return (
    <div
      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 animate-pulse"
      aria-label="Loading tasks"
    >
      {Array.from({ length: 6 }).map((_, idx) => (
        <div key={idx} className="flex items-center justify-between gap-4 px-5 h-14">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div className="h-4 w-4 rounded bg-slate-200 dark:bg-slate-800 shrink-0" />
            <div className="h-4 w-64 max-w-[60%] rounded bg-slate-200 dark:bg-slate-800" />
          </div>
          <div className="hidden md:flex items-center gap-6">
            <div className="h-3.5 w-16 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-3.5 w-20 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-3.5 w-20 rounded bg-slate-200 dark:bg-slate-800" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function KanbanSkeleton() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-pulse" aria-label="Loading board">
      {Array.from({ length: 3 }).map((_, col) => (
        <div
          key={col}
          className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/60 p-4 space-y-3 min-h-[420px]"
        >
          <div className="h-5 w-28 rounded bg-slate-200 dark:bg-slate-800" />
          {Array.from({ length: 3 }).map((__, card) => (
            <div
              key={card}
              className="h-28 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5"
            >
              <div className="h-4 w-4/5 rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-3 w-3/5 rounded bg-slate-200/70 dark:bg-slate-800/70" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
