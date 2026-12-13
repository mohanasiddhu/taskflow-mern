import { useCallback, useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, CheckCircle2, Circle, Layers, Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { dashboardApi, extractApiError, taskApi } from '../services/api';
import type { DashboardStatsResponse, Task, TaskStatus } from '../types';
import type { WorkspaceOutletContext } from '../components/layout/AppLayout';
import { DashboardSkeleton } from '../components/ui/Skeletons';
import { TaskDetailDrawer } from '../components/tasks/TaskDetailDrawer';
import { ConfirmDialog } from '../components/tasks/ConfirmDialog';

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function formatDateShort(iso: string | null): string {
  if (!iso) return 'No date';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(new Date(iso));
}

const PRIORITY_BAR_COLORS: Record<string, string> = {
  High: '#DC2626',
  Medium: '#D97706',
  Low: '#2563EB',
};

export function DashboardPage() {
  const { user } = useAuth();
  const { theme } = useTheme();
  const { showToast } = useToast();
  const { refreshVersion, triggerRefresh, openCreateTask, openEditTask } =
    useOutletContext<WorkspaceOutletContext>();

  const [stats, setStats] = useState<DashboardStatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [taskToDelete, setTaskToDelete] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchStats = useCallback(async () => {
    setError(null);
    try {
      const data = await dashboardApi.stats();
      setStats(data);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats, refreshVersion]);

  const handleQuickStatusChange = async (task: Task, newStatus: TaskStatus) => {
    try {
      const updated = await taskApi.update(task.id, { status: newStatus });
      if (selectedTask?.id === task.id) setSelectedTask(updated);
      showToast(`Task marked as ${newStatus}.`, 'success');
      triggerRefresh();
    } catch (err) {
      showToast(extractApiError(err).message, 'error');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!taskToDelete) return;
    setDeleting(true);
    try {
      await taskApi.remove(taskToDelete.id);
      showToast('Task deleted.', 'success');
      if (selectedTask?.id === taskToDelete.id) setSelectedTask(null);
      setTaskToDelete(null);
      triggerRefresh();
    } catch (err) {
      showToast(extractApiError(err).message, 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleLoadStarterSprint = async () => {
    setSeeding(true);
    try {
      await taskApi.seedStarterPack();
      showToast('Starter projects and tasks added.', 'success');
      triggerRefresh();
    } catch (err) {
      showToast(extractApiError(err).message, 'error');
    } finally {
      setSeeding(false);
    }
  };

  if (loading) return <DashboardSkeleton />;

  if (error || !stats) {
    return (
      <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-white dark:bg-slate-900 p-8 text-center">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Unable to load dashboard analytics
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {error || 'Please check your connection and try again.'}
        </p>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            fetchStats();
          }}
          className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          Retry
        </button>
      </div>
    );
  }

  const { summary, weeklyProductivity, priorityDistribution, upcomingDeadlines, recentActivity } =
    stats;

  const isDark = theme === 'dark';
  const gridStroke = isDark ? '#1E293B' : '#E2E8F0';
  const tickColor = isDark ? '#94A3B8' : '#64748B';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
    borderColor: isDark ? '#1E293B' : '#E2E8F0',
    borderRadius: '8px',
    fontSize: '12px',
    color: isDark ? '#F1F5F9' : '#0F172A',
  };

  const todayFormatted = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(new Date());

  return (
    <div className="space-y-8">
      {/* Header Greeting */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{todayFormatted}</p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {getGreeting()}, {user?.name?.split(' ')[0]}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Live task metrics and sprint progress across {summary.totalProjects}{' '}
            {summary.totalProjects === 1 ? 'project' : 'projects'}.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            to="/kanban"
            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            Open Kanban
          </Link>
          <Link
            to="/tasks"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <span>All Tasks</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Empty Workspace Onboarding Banner (only when user has 0 tasks) */}
      {summary.totalTasks === 0 && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8">
          <div className="max-w-xl">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Your workspace is ready for your first tasks
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              All dashboard figures, productivity charts, and deadline alerts are computed directly
              from your saved tasks. Add your first task now or initialize a sample engineering
              sprint.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => openCreateTask('Pending')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                Create First Task
              </button>
              <button
                type="button"
                onClick={handleLoadStarterSprint}
                disabled={seeding}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                <Layers className="h-4 w-4" />
                {seeding ? 'Adding Starter Sprint...' : 'Load Starter Sprint'}
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Executive KPI Summary Strip */}
      <section
        aria-label="Task metrics summary"
        className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800 overflow-hidden"
      >
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Tasks</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {summary.totalTasks}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Completed</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
            {summary.completedTasks}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">In Progress</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-blue-600 dark:text-blue-400">
            {summary.inProgressTasks}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Pending</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-700 dark:text-slate-300">
            {summary.pendingTasks}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Overdue</p>
          <p
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              summary.overdueTasks > 0
                ? 'text-red-600 dark:text-red-400'
                : 'text-slate-900 dark:text-slate-100'
            }`}
          >
            {summary.overdueTasks}
          </p>
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Completion</p>
            <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {summary.completedTasks}/{summary.totalTasks}
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {summary.completionRate}%
          </p>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-blue-600 transition-all duration-300"
              style={{ width: `${summary.completionRate}%` }}
            />
          </div>
        </div>
      </section>

      {/* Analytics Charts Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Weekly Productivity
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Tasks created vs completed over the last 7 days
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-blue-600" />
                Completed
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-slate-300 dark:bg-slate-600" />
                Created
              </span>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={weeklyProductivity}
                margin={{ top: 4, right: 8, left: -20, bottom: 0 }}
                barGap={6}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: tickColor, fontSize: 12 }}
                />
                <YAxis
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: tickColor, fontSize: 12 }}
                />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: isDark ? '#1E293B50' : '#F1F5F9' }} />
                <Bar
                  dataKey="created"
                  name="Created"
                  fill={isDark ? '#475569' : '#CBD5E1'}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={26}
                />
                <Bar
                  dataKey="completed"
                  name="Completed"
                  fill="#2563EB"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={26}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="mb-6">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Priority Distribution
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Task volume segmented by urgency tier
            </p>
          </div>

          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={priorityDistribution}
                layout="vertical"
                margin={{ top: 0, right: 16, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={gridStroke} />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: tickColor, fontSize: 12 }}
                />
                <YAxis
                  type="category"
                  dataKey="priority"
                  axisLine={false}
                  tickLine={false}
                  width={60}
                  tick={{ fill: tickColor, fontSize: 12 }}
                />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: isDark ? '#1E293B50' : '#F1F5F9' }} />
                <Bar dataKey="count" name="Tasks" radius={[0, 4, 4, 0]} barSize={22}>
                  {priorityDistribution.map((entry) => (
                    <Cell
                      key={entry.priority}
                      fill={PRIORITY_BAR_COLORS[entry.priority] || '#2563EB'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-5 grid grid-cols-3 gap-3 border-t border-slate-100 dark:border-slate-800 pt-4">
            {priorityDistribution.map((item) => (
              <div key={item.priority}>
                <p className="text-xs text-slate-500 dark:text-slate-400">{item.priority}</p>
                <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {item.count}{' '}
                  <span className="font-normal text-xs text-slate-400">
                    ({item.completed} done)
                  </span>
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Deadlines & Recent Activity */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-6 py-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Upcoming Deadlines
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Open tasks sorted by earliest due date
              </p>
            </div>
            <Link
              to="/tasks?sortBy=dueDate&sortOrder=asc"
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
            >
              View schedule
            </Link>
          </div>

          {upcomingDeadlines.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No upcoming deadlines
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Tasks with due dates will appear here in chronological order.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {upcomingDeadlines.map((task) => (
                <li
                  key={task.id}
                  className="flex items-center justify-between gap-4 px-6 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => handleQuickStatusChange(task, 'Completed')}
                      aria-label={`Mark ${task.title} as completed`}
                      className="text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors shrink-0"
                    >
                      <Circle className="h-4.5 w-4.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedTask(task)}
                      className="min-w-0 text-left"
                    >
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400">
                        {task.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                        {task.category} · {task.priority} priority
                        {task.projectName ? ` · ${task.projectName}` : ''}
                      </p>
                    </button>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`font-mono text-xs font-medium tabular-nums ${
                        task.isOverdue
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {formatDateShort(task.dueDate)}
                    </p>
                    {task.isOverdue && (
                      <p className="text-[11px] font-medium text-red-600 dark:text-red-400">
                        Overdue
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-6 py-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Recent Activity
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Latest created and updated tasks in your workspace
              </p>
            </div>
            <Link
              to="/tasks"
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
            >
              Manage all
            </Link>
          </div>

          {recentActivity.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No recent activity yet
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Create or update tasks to see your latest activity stream.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentActivity.map((task) => (
                <li
                  key={task.id}
                  className="flex items-center justify-between gap-4 px-6 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedTask(task)}
                    className="flex items-center gap-3 min-w-0 text-left flex-1"
                  >
                    {task.status === 'Completed' ? (
                      <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Circle className="h-4.5 w-4.5 shrink-0 text-slate-300 dark:text-slate-600" />
                    )}
                    <div className="min-w-0">
                      <p
                        className={`truncate text-sm font-medium ${
                          task.status === 'Completed'
                            ? 'text-slate-500 line-through dark:text-slate-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {task.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {task.status} · {task.priority} · {task.category}
                      </p>
                    </div>
                  </button>
                  <span className="font-mono text-xs tabular-nums text-slate-400 shrink-0">
                    {formatDateShort(task.updatedAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <TaskDetailDrawer
        task={selectedTask}
        onClose={() => setSelectedTask(null)}
        onEdit={(task) => {
          setSelectedTask(null);
          openEditTask(task);
        }}
        onDelete={(task) => setTaskToDelete(task)}
        onStatusChange={handleQuickStatusChange}
      />

      <ConfirmDialog
        open={Boolean(taskToDelete)}
        title="Delete task"
        description={`Are you sure you want to permanently remove "${taskToDelete?.title}"? This action cannot be undone.`}
        confirmLabel="Delete Task"
        isSubmitting={deleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setTaskToDelete(null)}
      />
    </div>
  );
}
