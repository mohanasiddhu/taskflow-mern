export type TaskStatus = 'Pending' | 'In Progress' | 'Completed';
export type TaskPriority = 'Low' | 'Medium' | 'High';

export interface User {
  id: string;
  name: string;
  email: string;
  roleTitle: string;
  bio: string;
  avatarPreference: 'photo' | 'initials';
  createdAt: string;
  updatedAt: string;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  color: string;
  userId: string;
  totalTasks: number;
  completedTasks: number;
  inProgressTasks: number;
  createdAt: string;
  updatedAt: string;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  category: string;
  dueDate: string | null;
  completedAt: string | null;
  projectId: string | null;
  projectName?: string | null;
  projectColor?: string | null;
  userId: string;
  createdAt: string;
  updatedAt: string;
}

export interface TaskQueryParams {
  search?: string;
  status?: TaskStatus | 'All';
  priority?: TaskPriority | 'All';
  category?: string;
  projectId?: string;
  sortBy?: 'createdAt' | 'dueDate' | 'priority';
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface PaginatedTasksResponse {
  tasks: Task[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
  categories: string[];
}

export interface DashboardAlert {
  id: string;
  title: string;
  dueDate: string;
  priority: TaskPriority;
  status: TaskStatus;
  kind: 'overdue' | 'due_soon';
}

export interface DashboardStatsResponse {
  summary: {
    totalTasks: number;
    completedTasks: number;
    pendingTasks: number;
    inProgressTasks: number;
    overdueTasks: number;
    completionRate: number;
    totalProjects: number;
  };
  weeklyProductivity: Array<{
    date: string;
    label: string;
    created: number;
    completed: number;
  }>;
  priorityDistribution: Array<{
    priority: TaskPriority;
    count: number;
    completed: number;
  }>;
  upcomingDeadlines: Array<Task & { isOverdue: boolean }>;
  recentActivity: Task[];
  alerts: DashboardAlert[];
}
