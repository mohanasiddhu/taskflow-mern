import { useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { ArrowRight, Plus, Trash2, X } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { extractApiError, projectApi } from '../services/api';
import type { Project } from '../types';
import type { WorkspaceOutletContext } from '../components/layout/AppLayout';
import { ConfirmDialog } from '../components/tasks/ConfirmDialog';

const COLOR_OPTIONS = [
  { label: 'Cobalt', value: '#2563EB' },
  { label: 'Teal', value: '#0F766E' },
  { label: 'Amber', value: '#D97706' },
  { label: 'Crimson', value: '#DC2626' },
  { label: 'Indigo', value: '#4F46E5' },
  { label: 'Slate', value: '#475569' },
];

interface ProjectFormValues {
  name: string;
  description: string;
  color: string;
}

export function ProjectsPage() {
  const { projects, triggerRefresh } = useOutletContext<WorkspaceOutletContext>();
  const { showToast } = useToast();

  const [createOpen, setCreateOpen] = useState(false);
  const [projectToDelete, setProjectToDelete] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProjectFormValues>({
    defaultValues: {
      name: '',
      description: '',
      color: '#2563EB',
    },
  });

  const selectedColor = watch('color');

  const onCreateProject = async (values: ProjectFormValues) => {
    try {
      await projectApi.create({
        name: values.name.trim(),
        description: values.description.trim(),
        color: values.color,
      });
      showToast(`Project "${values.name.trim()}" created.`, 'success');
      reset();
      setCreateOpen(false);
      triggerRefresh();
    } catch (err) {
      showToast(extractApiError(err).message, 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!projectToDelete) return;
    setDeleting(true);
    try {
      await projectApi.remove(projectToDelete.id);
      showToast(`Project "${projectToDelete.name}" removed.`, 'success');
      setProjectToDelete(null);
      triggerRefresh();
    } catch (err) {
      showToast(extractApiError(err).message, 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Projects
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Group related tasks into initiatives and monitor live completion progress.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          New Project
        </button>
      </div>

      {projects.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-14 text-center">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            No projects yet
          </h2>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Create a project to organize related tasks, track delivery progress, and filter your
            Kanban board.
          </p>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Create First Project
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {projects.map((project) => {
            const pct =
              project.totalTasks === 0
                ? 0
                : Math.round((project.completedTasks / project.totalTasks) * 100);

            return (
              <article
                key={project.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="h-3 w-3 rounded-xs shrink-0"
                        style={{ backgroundColor: project.color }}
                        aria-hidden="true"
                      />
                      <h2 className="truncate text-base font-semibold text-slate-900 dark:text-slate-100">
                        {project.name}
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setProjectToDelete(project)}
                      aria-label={`Delete project ${project.name}`}
                      className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400 min-h-[2.5rem]">
                    {project.description || 'No description added for this project.'}
                  </p>
                </div>

                <div className="mt-6 space-y-3 border-t border-slate-100 dark:border-slate-800 pt-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500 dark:text-slate-400">
                      <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                        {project.completedTasks}/{project.totalTasks}
                      </span>{' '}
                      tasks completed
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                      {pct}%
                    </span>
                  </div>

                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${pct}%`, backgroundColor: project.color }}
                    />
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="font-mono text-xs tabular-nums text-slate-400">
                      {project.inProgressTasks} in progress
                    </span>
                    <Link
                      to={`/tasks?projectId=${project.id}`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      <span>View Tasks</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create Project Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-project-title"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4">
              <h2
                id="create-project-title"
                className="text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                Create New Project
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Close modal"
                className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit(onCreateProject)} className="p-6 space-y-4">
              <div>
                <label
                  htmlFor="project-name"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Project Name
                </label>
                <input
                  id="project-name"
                  type="text"
                  placeholder="e.g., Mobile API v2"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  {...register('name', {
                    required: 'Project name is required.',
                    minLength: { value: 2, message: 'At least 2 characters required.' },
                  })}
                />
                {errors.name && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {errors.name.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="project-desc"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Description
                </label>
                <textarea
                  id="project-desc"
                  rows={3}
                  placeholder="Goals, deliverables, or team scope..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 resize-none"
                  {...register('description', {
                    maxLength: { value: 300, message: 'Max 300 characters.' },
                  })}
                />
              </div>

              <div>
                <p className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Project Accent Color
                </p>
                <div className="flex items-center gap-2.5">
                  {COLOR_OPTIONS.map((swatch) => (
                    <button
                      key={swatch.value}
                      type="button"
                      onClick={() => setValue('color', swatch.value)}
                      aria-label={`Select ${swatch.label} color`}
                      className={`h-7 w-7 rounded-md transition-transform ${
                        selectedColor === swatch.value
                          ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-slate-900 scale-105'
                          : 'opacity-80 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: swatch.value }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 dark:border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {isSubmitting ? 'Creating...' : 'Create Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(projectToDelete)}
        title="Delete project"
        description={`Removing "${projectToDelete?.name}" will unlink its tasks without deleting the tasks themselves. Continue?`}
        confirmLabel="Delete Project"
        isSubmitting={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setProjectToDelete(null)}
      />
    </div>
  );
}
