import React, { useCallback, useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  Kanban,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { dashboardApi, extractApiError, projectApi, taskApi } from '../../services/api';
import type { DashboardAlert, Project, Task, TaskStatus } from '../../types';
import { BrandMark } from '../ui/BrandMark';
import { NotificationPopover } from './NotificationPopover';
import { TaskModal, type TaskFormValues } from '../tasks/TaskModal';

const DEFAULT_AVATAR_URL = '/src/assets/images/avatar_default_engineer_1797155756527.jpg';

export interface WorkspaceOutletContext {
  projects: Project[];
  refreshVersion: number;
  triggerRefresh: () => void;
  openCreateTask: (defaultStatus?: TaskStatus) => void;
  openEditTask: (task: Task) => void;
}

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/tasks', label: 'Tasks', icon: ListChecks, end: false },
  { to: '/kanban', label: 'Kanban Board', icon: Kanban, end: false },
  { to: '/projects', label: 'Projects', icon: FolderKanban, end: false },
  { to: '/profile', label: 'Settings', icon: Settings, end: false },
];

function getBreadcrumbTitle(pathname: string): string {
  if (pathname === '/') return 'Overview';
  if (pathname.startsWith('/tasks')) return 'Tasks';
  if (pathname.startsWith('/kanban')) return 'Kanban Board';
  if (pathname.startsWith('/projects')) return 'Projects';
  if (pathname.startsWith('/profile')) return 'Profile & Settings';
  return 'Workspace';
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function AppLayout() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');

  const [projects, setProjects] = useState<Project[]>([]);
  const [alerts, setAlerts] = useState<DashboardAlert[]>([]);
  const [refreshVersion, setRefreshVersion] = useState(0);

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [defaultTaskStatus, setDefaultTaskStatus] = useState<TaskStatus>('Pending');
  const [savingTask, setSavingTask] = useState(false);
  const [avatarLoadError, setAvatarLoadError] = useState(false);

  const profileMenuRef = useRef<HTMLDivElement>(null);

  const loadWorkspaceMeta = useCallback(async () => {
    try {
      const [projectList, stats] = await Promise.all([
        projectApi.list(),
        dashboardApi.stats(),
      ]);
      setProjects(projectList);
      setAlerts(stats.alerts);
    } catch {
      // Errors handled on active pages
    }
  }, []);

  useEffect(() => {
    loadWorkspaceMeta();
  }, [loadWorkspaceMeta, refreshVersion]);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [profileMenuOpen]);

  const triggerRefresh = useCallback(() => {
    setRefreshVersion((prev) => prev + 1);
  }, []);

  const openCreateTask = useCallback((status: TaskStatus = 'Pending') => {
    setEditingTask(null);
    setDefaultTaskStatus(status);
    setTaskModalOpen(true);
  }, []);

  const openEditTask = useCallback((task: Task) => {
    setEditingTask(task);
    setDefaultTaskStatus(task.status);
    setTaskModalOpen(true);
  }, []);

  const handleTaskSubmit = async (values: TaskFormValues) => {
    setSavingTask(true);
    try {
      const payload = {
        title: values.title.trim(),
        description: values.description.trim(),
        status: values.status,
        priority: values.priority,
        category: values.category.trim() || 'General',
        dueDate: values.dueDate ? new Date(`${values.dueDate}T17:00:00`).toISOString() : null,
        projectId: values.projectId || null,
      };

      if (editingTask) {
        await taskApi.update(editingTask.id, payload);
        showToast('Task updated.', 'success');
      } else {
        await taskApi.create(payload);
        showToast('Task created.', 'success');
      }
      setTaskModalOpen(false);
      setEditingTask(null);
      triggerRefresh();
    } catch (error) {
      const { message } = extractApiError(error);
      showToast(message, 'error');
    } finally {
      setSavingTask(false);
    }
  };

  const handleGlobalSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const query = globalSearch.trim();
    navigate(query ? `/tasks?search=${encodeURIComponent(query)}` : '/tasks');
  };

  const handleSignOut = () => {
    setProfileMenuOpen(false);
    logout();
    showToast('Signed out of your workspace.', 'info');
    navigate('/auth');
  };

  const showPhotoAvatar = user?.avatarPreference === 'photo' && !avatarLoadError;

  const renderAvatar = (sizeClass = 'h-8 w-8 text-xs') =>
    showPhotoAvatar ? (
      <img
        src={DEFAULT_AVATAR_URL}
        alt={user?.name || 'User avatar'}
        referrerPolicy="no-referrer"
        onError={() => setAvatarLoadError(true)}
        className={`${sizeClass} rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0`}
      />
    ) : (
      <span
        className={`${sizeClass} flex items-center justify-center rounded-full bg-slate-900 dark:bg-blue-600 font-semibold text-white shrink-0`}
      >
        {getInitials(user?.name || 'User')}
      </span>
    );

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:flex flex-col shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] transition-[width] duration-150 ${
          sidebarCollapsed ? 'w-[72px]' : 'w-[248px]'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 dark:border-slate-800 px-4">
          <NavLink
            to="/"
            className="flex items-center gap-2.5 overflow-hidden whitespace-nowrap shrink-0"
          >
            <BrandMark className="h-7 w-7 shrink-0" />
            {!sidebarCollapsed && (
              <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-slate-100">
                TaskFlow
              </span>
            )}
          </NavLink>
          <button
            type="button"
            onClick={() => setSidebarCollapsed((prev) => !prev)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
          >
            {sidebarCollapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Main navigation">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              title={sidebarCollapsed ? label : undefined}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!sidebarCollapsed && <span>{label}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-200 dark:border-slate-800 p-3">
          <NavLink
            to="/profile"
            className="flex items-center gap-2.5 rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors"
          >
            {renderAvatar('h-8 w-8 text-xs')}
            {!sidebarCollapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                  {user?.name}
                </p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {user?.roleTitle || user?.email}
                </p>
              </div>
            )}
          </NavLink>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative flex w-72 max-w-[85vw] flex-col bg-white dark:bg-[#111827] border-r border-slate-200 dark:border-slate-800 shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-slate-200 dark:border-slate-800 px-4">
              <div className="flex items-center gap-2.5">
                <BrandMark className="h-7 w-7" />
                <span className="font-display text-base font-bold tracking-tight">TaskFlow</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-md p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </nav>
            <div className="border-t border-slate-200 dark:border-slate-800 p-4">
              <button
                type="button"
                onClick={handleSignOut}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#111827]/95 backdrop-blur-sm px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="md:hidden rounded-lg p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 dark:text-slate-500">Workspace</span>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-700">/</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {getBreadcrumbTitle(location.pathname)}
              </span>
            </div>
          </div>

          <form
            onSubmit={handleGlobalSearchSubmit}
            className="hidden lg:flex relative w-full max-w-sm"
          >
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Search tasks by title or category..."
              aria-label="Search tasks"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 pl-9 pr-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </form>

          <div className="flex items-center gap-2.5 shrink-0">
            <NotificationPopover alerts={alerts} />

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>

            <div ref={profileMenuRef} className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((prev) => !prev)}
                aria-label="Account menu"
                aria-expanded={profileMenuOpen}
                className="flex h-9 items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-1.5 pr-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                {renderAvatar('h-6 w-6 text-[11px]')}
                <span className="max-w-[110px] truncate text-xs font-medium text-slate-700 dark:text-slate-200">
                  {user?.name?.split(' ')[0]}
                </span>
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1.5 shadow-xl z-40">
                  <div className="border-b border-slate-100 dark:border-slate-800 px-3 py-2 mb-1">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {user?.name}
                    </p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {user?.email}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      navigate('/profile');
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <Settings className="h-4 w-4 text-slate-400" />
                    Profile & Security
                  </button>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => openCreateTask('Pending')}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>New Task</span>
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-[1440px] w-full mx-auto">
          <Outlet
            context={
              {
                projects,
                refreshVersion,
                triggerRefresh,
                openCreateTask,
                openEditTask,
              } satisfies WorkspaceOutletContext
            }
          />
        </main>
      </div>

      <TaskModal
        open={taskModalOpen}
        initialTask={editingTask}
        defaultStatus={defaultTaskStatus}
        projects={projects}
        isSubmitting={savingTask}
        onClose={() => {
          setTaskModalOpen(false);
          setEditingTask(null);
        }}
        onSubmit={handleTaskSubmit}
      />
    </div>
  );
}
