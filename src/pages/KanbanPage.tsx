import React, { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Calendar, GripVertical, Plus } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { extractApiError, taskApi } from '../services/api';
import type { Task, TaskStatus } from '../types';
import type { WorkspaceOutletContext } from '../components/layout/AppLayout';
import { KanbanSkeleton } from '../components/ui/Skeletons';
import { TaskDetailDrawer } from '../components/tasks/TaskDetailDrawer';
import { ConfirmDialog } from '../components/tasks/ConfirmDialog';

interface KanbanColumnConfig {
  status: TaskStatus;
  title: string;
  description: string;
}

const COLUMNS: KanbanColumnConfig[] = [
  { status: 'Pending', title: 'To Do', description: 'Scoped and queued for work' },
  { status: 'In Progress', title: 'In Progress', description: 'Currently under active execution' },
  { status: 'Completed', title: 'Completed', description: 'Finished and verified deliverables' },
];

const COLUMN_ORDER: TaskStatus[] = ['Pending', 'In Progress', 'Completed'];

function formatDueShort(iso: string | null): string {
  if (!iso) return 'No due date';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(new Date(iso));
}

export function KanbanPage() {
  const { showToast } = useToast();
  const { projects, refreshVersion, triggerRefresh, openCreateTask, openEditTask } =
    useOutletContext<WorkspaceOutletContext>();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [projectFilter, setProjectFilter] = useState<string>('All');
  const [loading, setLoading] = useState(true);

  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatus | null>(null);

  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [taskToDelete, setTaskToDelete] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadBoardTasks = useCallback(async () => {
    setLoading(true);
    try {
      const result = await taskApi.list({
        projectId: projectFilter !== 'All' ? projectFilter : undefined,
        limit: 100,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });
      setTasks(result.tasks);
    } catch (err) {
      showToast(extractApiError(err).message, 'error');
    } finally {
      setLoading(false);
    }
  }, [projectFilter, showToast]);

  useEffect(() => {
    loadBoardTasks();
  }, [loadBoardTasks, refreshVersion]);

  const moveTaskToStatus = async (task: Task, targetStatus: TaskStatus) => {
    if (task.status === targetStatus) return;

    const previousTasks = tasks;
    // Optimistic update for responsive 60fps interaction
    setTasks((prev) =>
      prev.map((item) => (item.id === task.id ? { ...item, status: targetStatus } : item))
    );
    if (selectedTask?.id === task.id) {
      setSelectedTask({ ...task, status: targetStatus });
    }

    try {
      const updated = await taskApi.update(task.id, { status: targetStatus });
      setTasks((prev) => prev.map((item) => (item.id === task.id ? updated : item)));
      if (selectedTask?.id === task.id) setSelectedTask(updated);
      showToast(`Moved "${task.title}" to ${targetStatus === 'Pending' ? 'To Do' : targetStatus}.`, 'success');
      triggerRefresh();
    } catch (err) {
      setTasks(previousTasks);
      showToast(extractApiError(err).message, 'error');
    }
  };

  const handleDragStart = (e: React.DragEvent, taskId: string) => {
    setDraggedTaskId(taskId);
    e.dataTransfer.setData('text/plain', taskId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, status: TaskStatus) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverColumn !== status) setDragOverColumn(status);
  };

  const handleDrop = async (e: React.DragEvent, targetStatus: TaskStatus) => {
    e.preventDefault();
    const droppedId = e.dataTransfer.getData('text/plain') || draggedTaskId;
    setDraggedTaskId(null);
    setDragOverColumn(null);

    if (!droppedId) return;
    const task = tasks.find((t) => t.id === droppedId);
    if (!task) return;
    await moveTaskToStatus(task, targetStatus);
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Kanban Board
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Drag cards across workflow columns or use quick-move arrows. All changes save
            automatically.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            aria-label="Filter board by project"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 focus:border-blue-600 focus:outline-none"
          >
            <option value="All">All Projects</option>
            {projects.map((proj) => (
              <option key={proj.id} value={proj.id}>
                {proj.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => openCreateTask('Pending')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            New Task
          </button>
        </div>
      </div>

      {loading ? (
        <KanbanSkeleton />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {COLUMNS.map((column) => {
            const columnTasks = tasks.filter((t) => t.status === column.status);
            const isDropTarget = dragOverColumn === column.status;
            const colIndex = COLUMN_ORDER.indexOf(column.status);

            return (
              <section
                key={column.status}
                aria-label={`${column.title} column`}
                onDragOver={(e) => handleDragOver(e, column.status)}
                onDragLeave={() => {
                  if (dragOverColumn === column.status) setDragOverColumn(null);
                }}
                onDrop={(e) => handleDrop(e, column.status)}
                className={`rounded-xl border p-4 min-h-[460px] transition-colors ${
                  isDropTarget
                    ? 'border-blue-500 bg-blue-50/40 dark:bg-blue-950/20'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-100/60 dark:bg-slate-900/50'
                }`}
              >
                <div className="flex items-center justify-between mb-4 px-1">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {column.title}
                      </h2>
                      <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        {columnTasks.length}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {column.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openCreateTask(column.status)}
                    aria-label={`Add task to ${column.title}`}
                    className="rounded-md p-1.5 text-slate-500 hover:bg-white dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                {columnTasks.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 px-4 py-10 text-center">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Drop tasks here
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {columnTasks.map((task) => {
                      const isOverdue =
                        task.status !== 'Completed' &&
                        task.dueDate !== null &&
                        new Date(task.dueDate).getTime() < new Date().setHours(0, 0, 0, 0);

                      return (
                        <article
                          key={task.id}
                          draggable
                          onDragStart={(e) => handleDragStart(e, task.id)}
                          onDragEnd={() => {
                            setDraggedTaskId(null);
                            setDragOverColumn(null);
                          }}
                          className={`group rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 cursor-grab active:cursor-grabbing transition-all ${
                            draggedTaskId === task.id
                              ? 'opacity-50 scale-[0.99]'
                              : 'hover:border-slate-300 dark:hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedTask(task)}
                              className="text-left flex-1 min-w-0"
                            >
                              <h3 className="text-sm font-semibold leading-snug text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                                {task.title}
                              </h3>
                            </button>
                            <GripVertical
                              className="h-4 w-4 shrink-0 text-slate-300 dark:text-slate-600"
                              aria-hidden="true"
                            />
                          </div>

                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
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
                            <span>{task.category}</span>
                            {task.projectName && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="truncate max-w-[120px]">{task.projectName}</span>
                              </>
                            )}
                          </div>

                          {task.description && (
                            <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                              {task.description}
                            </p>
                          )}

                          <div className="mt-4 flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-3">
                            <span
                              className={`inline-flex items-center gap-1 font-mono text-xs tabular-nums ${
                                isOverdue
                                  ? 'font-semibold text-red-600 dark:text-red-400'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              <Calendar className="h-3 w-3" />
                              {formatDueShort(task.dueDate)}
                            </span>

                            <div className="flex items-center gap-1">
                              {colIndex > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    moveTaskToStatus(task, COLUMN_ORDER[colIndex - 1])
                                  }
                                  aria-label={`Move ${task.title} left`}
                                  className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                                >
                                  <ArrowLeft className="h-3.5 w-3.5" />
                                </button>
                              )}
                              {colIndex < COLUMN_ORDER.length - 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    moveTaskToStatus(task, COLUMN_ORDER[colIndex + 1])
                                  }
                                  aria-label={`Move ${task.title} right`}
                                  className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                                >
                                  <ArrowRight className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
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
        onStatusChange={moveTaskToStatus}
      />

      <ConfirmDialog
        open={Boolean(taskToDelete)}
        title="Delete task"
        description={`Are you sure you want to permanently remove "${taskToDelete?.title}"?`}
        confirmLabel="Delete Task"
        isSubmitting={deleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setTaskToDelete(null)}
      />
    </div>
  );
}
