import { useCallback, useEffect, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Circle,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { extractApiError, taskApi } from '../services/api';
import type { Task, TaskPriority, TaskStatus } from '../types';
import type { WorkspaceOutletContext } from '../components/layout/AppLayout';
import { TaskListSkeleton } from '../components/ui/Skeletons';
import { TaskDetailDrawer } from '../components/tasks/TaskDetailDrawer';
import { ConfirmDialog } from '../components/tasks/ConfirmDialog';

const STATUS_TABS: Array<TaskStatus | 'All'> = ['All', 'Pending', 'In Progress', 'Completed'];

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(iso));
}

function isTaskOverdue(task: Task): boolean {
  if (task.status === 'Completed' || !task.dueDate) return false;
  return new Date(task.dueDate).getTime() < new Date().setHours(0, 0, 0, 0);
}

export function TasksPage() {
  const { showToast } = useToast();
  const { projects, refreshVersion, triggerRefresh, openCreateTask, openEditTask } =
    useOutletContext<WorkspaceOutletContext>();
  const [searchParams, setSearchParams] = useSearchParams();

  const [searchInput, setSearchInput] = useState(() => searchParams.get('search') || '');
  const [debouncedSearch, setDebouncedSearch] = useState(() => searchParams.get('search') || '');
  const [statusFilter, setStatusFilter] = useState<TaskStatus | 'All'>('All');
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | 'All'>('All');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [projectFilter, setProjectFilter] = useState<string>(
    () => searchParams.get('projectId') || 'All'
  );
  const [sortBy, setSortBy] = useState<'createdAt' | 'dueDate' | 'priority'>(() => {
    const param = searchParams.get('sortBy');
    if (param === 'dueDate' || param === 'priority') return param;
    return 'createdAt';
  });
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>(() =>
    searchParams.get('sortOrder') === 'asc' ? 'asc' : 'desc'
  );
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');

  const [tasks, setTasks] = useState<Task[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 12, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [taskToDelete, setTaskToDelete] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Sync URL search param changes from global header search
  useEffect(() => {
    const urlSearch = searchParams.get('search') || '';
    const urlProject = searchParams.get('projectId') || 'All';
    setSearchInput(urlSearch);
    setDebouncedSearch(urlSearch);
    if (urlProject !== 'All') setProjectFilter(urlProject);
  }, [searchParams]);

  // Debounce local search input
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const result = await taskApi.list({
        search: debouncedSearch || undefined,
        status: statusFilter,
        priority: priorityFilter,
        category: categoryFilter,
        projectId: projectFilter,
        sortBy,
        sortOrder,
        page,
        limit: 12,
      });
      setTasks(result.tasks);
      setPagination(result.pagination);
      setCategories(result.categories);
    } catch (err) {
      showToast(extractApiError(err).message, 'error');
    } finally {
      setLoading(false);
    }
  }, [
    debouncedSearch,
    statusFilter,
    priorityFilter,
    categoryFilter,
    projectFilter,
    sortBy,
    sortOrder,
    page,
    showToast,
  ]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks, refreshVersion]);

  const handleToggleCompleted = async (task: Task) => {
    const nextStatus: TaskStatus = task.status === 'Completed' ? 'Pending' : 'Completed';
    try {
      const updated = await taskApi.update(task.id, { status: nextStatus });
      setTasks((prev) => prev.map((t) => (t.id === task.id ? updated : t)));
      if (selectedTask?.id === task.id) setSelectedTask(updated);
      showToast(`Task marked as ${nextStatus}.`, 'success');
      triggerRefresh();
    } catch (err) {
      showToast(extractApiError(err).message, 'error');
    }
  };

  const handleStatusChange = async (task: Task, newStatus: TaskStatus) => {
    try {
      const updated = await taskApi.update(task.id, { status: newStatus });
      setTasks((prev) => prev.map((t) => (t.id === task.id ? updated : t)));
      if (selectedTask?.id === task.id) setSelectedTask(updated);
      showToast(`Status updated to ${newStatus}.`, 'success');
      triggerRefresh();
    } catch (err) {
      showToast(extractApiError(err).message, 'error');
    }
  };

  const handleConfirmDelete = async () => {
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

  const hasActiveFilters =
    Boolean(debouncedSearch) ||
    statusFilter !== 'All' ||
    priorityFilter !== 'All' ||
    categoryFilter !== 'All' ||
    projectFilter !== 'All';

  const resetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setStatusFilter('All');
    setPriorityFilter('All');
    setCategoryFilter('All');
    setProjectFilter('All');
    setSortBy('createdAt');
    setSortOrder('desc');
    setPage(1);
    setSearchParams({});
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Tasks
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-200">
              {pagination.total}
            </span>{' '}
            {pagination.total === 1 ? 'task' : 'tasks'} matching current view
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div
            className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1"
            role="group"
            aria-label="Toggle view mode"
          >
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'list'
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              List
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'grid'
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Grid
            </button>
          </div>

          <button
            type="button"
            onClick={() => openCreateTask('Pending')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Add Task
          </button>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Status Segmented Tabs */}
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-950 p-1">
            {STATUS_TABS.map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => {
                  setStatusFilter(status);
                  setPage(1);
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === status
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          {/* Search Input */}
          <div className="relative flex-1 lg:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search title or description..."
              aria-label="Filter tasks by keyword"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-1 border-t border-slate-100 dark:border-slate-800">
          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value as TaskPriority | 'All');
              setPage(1);
            }}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 focus:border-blue-600 focus:outline-none"
          >
            <option value="All">All Priorities</option>
            <option value="High">High Priority</option>
            <option value="Medium">Medium Priority</option>
            <option value="Low">Low Priority</option>
          </select>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 focus:border-blue-600 focus:outline-none"
          >
            <option value="All">All Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by project"
            value={projectFilter}
            onChange={(e) => {
              setProjectFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 focus:border-blue-600 focus:outline-none"
          >
            <option value="All">All Projects</option>
            {projects.map((proj) => (
              <option key={proj.id} value={proj.id}>
                {proj.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort tasks"
            value={`${sortBy}:${sortOrder}`}
            onChange={(e) => {
              const [field, order] = e.target.value.split(':') as [
                'createdAt' | 'dueDate' | 'priority',
                'asc' | 'desc',
              ];
              setSortBy(field);
              setSortOrder(order);
              setPage(1);
            }}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 focus:border-blue-600 focus:outline-none"
          >
            <option value="createdAt:desc">Sort: Newest First</option>
            <option value="createdAt:asc">Sort: Oldest First</option>
            <option value="dueDate:asc">Sort: Earliest Due Date</option>
            <option value="dueDate:desc">Sort: Latest Due Date</option>
            <option value="priority:desc">Sort: Highest Priority</option>
          </select>

          <button
            type="button"
            onClick={resetFilters}
            disabled={!hasActiveFilters}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Filters
          </button>
        </div>
      </div>

      {/* Results View */}
      {loading ? (
        <TaskListSkeleton />
      ) : tasks.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-14 text-center">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {hasActiveFilters ? 'No tasks match your filters' : 'No tasks in your workspace yet'}
          </h2>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {hasActiveFilters
              ? 'Try clearing your search keyword or adjusting the status, priority, or category filter.'
              : 'Create your first task to start tracking milestones, priorities, and deadlines.'}
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Clear Filters
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openCreateTask('Pending')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                <Plus className="h-4 w-4" />
                Create First Task
              </button>
            )}
          </div>
        </div>
      ) : viewMode === 'list' ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3.5 pl-5 pr-3">Task</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Status</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Priority</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Category</th>
                <th className="py-3.5 px-3 whitespace-nowrap text-right">Due Date</th>
                <th className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {tasks.map((task) => {
                const overdue = isTaskOverdue(task);
                return (
                  <tr
                    key={task.id}
                    className="group hover:bg-slate-50/90 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3.5 pl-5 pr-3 max-w-md">
                      <div className="flex items-start gap-3">
                        <button
                          type="button"
                          onClick={() => handleToggleCompleted(task)}
                          aria-label={`Toggle completion for ${task.title}`}
                          className="mt-0.5 text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors shrink-0"
                        >
                          {task.status === 'Completed' ? (
                            <CheckCircle2 className="h-4.5 w-4.5 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Circle className="h-4.5 w-4.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedTask(task)}
                          className="min-w-0 text-left"
                        >
                          <p
                            className={`font-medium truncate ${
                              task.status === 'Completed'
                                ? 'line-through text-slate-400 dark:text-slate-500'
                                : 'text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400'
                            }`}
                          >
                            {task.title}
                          </p>
                          {task.projectName && (
                            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                              {task.projectName}
                            </p>
                          )}
                        </button>
                      </div>
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <select
                        aria-label={`Change status for ${task.title}`}
                        value={task.status}
                        onChange={(e) => handleStatusChange(task, e.target.value as TaskStatus)}
                        className="rounded-md border border-transparent hover:border-slate-200 dark:hover:border-slate-700 bg-transparent px-1.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
                      >
                        <option value="Pending">Pending</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Completed">Completed</option>
                      </select>
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap text-xs font-medium">
                      <span
                        className={
                          task.priority === 'High'
                            ? 'text-red-600 dark:text-red-400'
                            : task.priority === 'Medium'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-slate-600 dark:text-slate-400'
                        }
                      >
                        {task.priority}
                      </span>
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap text-xs text-slate-600 dark:text-slate-400">
                      {task.category}
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap text-right font-mono text-xs tabular-nums">
                      <span
                        className={
                          overdue
                            ? 'font-semibold text-red-600 dark:text-red-400'
                            : 'text-slate-600 dark:text-slate-400'
                        }
                      >
                        {formatDate(task.dueDate)}
                        {overdue ? ' · Overdue' : ''}
                      </span>
                    </td>

                    <td className="py-3.5 pl-3 pr-5 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditTask(task)}
                          aria-label={`Edit ${task.title}`}
                          className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setTaskToDelete(task)}
                          aria-label={`Delete ${task.title}`}
                          className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {tasks.map((task) => {
            const overdue = isTaskOverdue(task);
            return (
              <article
                key={task.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedTask(task)}
                      className="text-left"
                    >
                      <h3
                        className={`text-sm font-semibold leading-snug ${
                          task.status === 'Completed'
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400'
                        }`}
                      >
                        {task.title}
                      </h3>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleCompleted(task)}
                      aria-label={`Toggle completion for ${task.title}`}
                      className="text-slate-400 hover:text-emerald-600 shrink-0"
                    >
                      {task.status === 'Completed' ? (
                        <CheckCircle2 className="h-4.5 w-4.5 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Circle className="h-4.5 w-4.5" />
                      )}
                    </button>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <span
                      className={
                        task.priority === 'High'
                          ? 'font-semibold text-red-600 dark:text-red-400'
                          : task.priority === 'Medium'
                          ? 'font-medium text-amber-700 dark:text-amber-400'
                          : 'font-medium text-slate-600 dark:text-slate-400'
                      }
                    >
                      {task.priority}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{task.status}</span>
                    <span aria-hidden="true">·</span>
                    <span>{task.category}</span>
                  </div>

                  {task.description && (
                    <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {task.description}
                    </p>
                  )}
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-3">
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      overdue
                        ? 'font-semibold text-red-600 dark:text-red-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {task.dueDate ? `Due ${formatDate(task.dueDate)}` : 'No due date'}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditTask(task)}
                      aria-label={`Edit ${task.title}`}
                      className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setTaskToDelete(task)}
                      aria-label={`Delete ${task.title}`}
                      className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Pagination Footer */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-slate-200 dark:border-slate-800 pt-4">
          <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            Page {pagination.page} of {pagination.totalPages} · {pagination.total} total
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={pagination.page <= 1}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              disabled={pagination.page >= pagination.totalPages}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}

      <TaskDetailDrawer
        task={selectedTask}
        onClose={() => setSelectedTask(null)}
        onEdit={(task) => {
          setSelectedTask(null);
          openEditTask(task);
        }}
        onDelete={(task) => setTaskToDelete(task)}
        onStatusChange={handleStatusChange}
      />

      <ConfirmDialog
        open={Boolean(taskToDelete)}
        title="Delete task"
        description={`Are you sure you want to permanently remove "${taskToDelete?.title}"?`}
        confirmLabel="Delete Task"
        isSubmitting={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setTaskToDelete(null)}
      />
    </div>
  );
}
