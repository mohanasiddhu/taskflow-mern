import axios, { AxiosError } from 'axios';
import type {
  DashboardStatsResponse,
  PaginatedTasksResponse,
  Project,
  Task,
  TaskPriority,
  TaskQueryParams,
  TaskStatus,
  User,
} from '../types';

const baseURL = import.meta.env.VITE_API_BASE_URL
  ? `${String(import.meta.env.VITE_API_BASE_URL).replace(/\/$/, '')}/api`
  : '/api';

let inMemoryToken: string | null = null;
let onUnauthorizedCallback: (() => void) | null = null;

export function setApiAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function setOnUnauthorized(handler: () => void): void {
  onUnauthorizedCallback = handler;
}

export const apiClient = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

apiClient.interceptors.request.use((config) => {
  if (inMemoryToken) {
    config.headers.Authorization = `Bearer ${inMemoryToken}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ message?: string; errors?: Record<string, string> }>) => {
    if (error.response?.status === 401 && inMemoryToken && onUnauthorizedCallback) {
      const requestUrl = error.config?.url || '';
      if (!requestUrl.includes('/auth/login') && !requestUrl.includes('/users/password')) {
        onUnauthorizedCallback();
      }
    }
    return Promise.reject(error);
  }
);

export function extractApiError(error: unknown): {
  message: string;
  fields?: Record<string, string>;
} {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as
      | { message?: string; errors?: Record<string, string> }
      | undefined;
    if (data && typeof data === 'object' && typeof data.message === 'string') {
      return { message: data.message, fields: data.errors };
    }
    if (error.response?.status === 404) {
      return {
        message:
          'Authentication service endpoint could not be reached. Please redeploy with the API routes enabled or configure VITE_API_BASE_URL.',
      };
    }
    if (!error.response) {
      return {
        message: 'Unable to reach the server. Please check your internet connection and try again.',
      };
    }
    if (error.message) {
      return { message: error.message };
    }
  }
  if (error instanceof Error) {
    return { message: error.message };
  }
  return { message: 'Something went wrong. Please try again.' };
}

export const authApi = {
  async register(payload: {
    name: string;
    email: string;
    password: string;
    roleTitle?: string;
    includeStarterWorkspace?: boolean;
  }): Promise<{ user: User; token: string }> {
    const { data } = await apiClient.post('/auth/register', payload);
    return data.data;
  },

  async login(payload: {
    email: string;
    password: string;
  }): Promise<{ user: User; token: string }> {
    const { data } = await apiClient.post('/auth/login', payload);
    return data.data;
  },

  async me(): Promise<{ user: User }> {
    const { data } = await apiClient.get('/auth/me');
    return data.data;
  },
};

export const taskApi = {
  async list(params: TaskQueryParams = {}): Promise<PaginatedTasksResponse> {
    const cleanParams: Record<string, string | number> = {};
    if (params.search?.trim()) cleanParams.search = params.search.trim();
    if (params.status && params.status !== 'All') cleanParams.status = params.status;
    if (params.priority && params.priority !== 'All') cleanParams.priority = params.priority;
    if (params.category && params.category !== 'All') cleanParams.category = params.category;
    if (params.projectId && params.projectId !== 'All') cleanParams.projectId = params.projectId;
    if (params.sortBy) cleanParams.sortBy = params.sortBy;
    if (params.sortOrder) cleanParams.sortOrder = params.sortOrder;
    if (params.page) cleanParams.page = params.page;
    if (params.limit) cleanParams.limit = params.limit;

    const { data } = await apiClient.get('/tasks', { params: cleanParams });
    return data.data;
  },

  async getById(id: string): Promise<Task> {
    const { data } = await apiClient.get(`/tasks/${id}`);
    return data.data.task;
  },

  async create(payload: {
    title: string;
    description?: string;
    status?: TaskStatus;
    priority?: TaskPriority;
    category?: string;
    dueDate?: string | null;
    projectId?: string | null;
  }): Promise<Task> {
    const { data } = await apiClient.post('/tasks', payload);
    return data.data.task;
  },

  async update(
    id: string,
    payload: Partial<{
      title: string;
      description: string;
      status: TaskStatus;
      priority: TaskPriority;
      category: string;
      dueDate: string | null;
      projectId: string | null;
    }>
  ): Promise<Task> {
    const { data } = await apiClient.put(`/tasks/${id}`, payload);
    return data.data.task;
  },

  async remove(id: string): Promise<void> {
    await apiClient.delete(`/tasks/${id}`);
  },

  async seedStarterPack(): Promise<void> {
    await apiClient.post('/tasks/starter-pack');
  },
};

export const projectApi = {
  async list(): Promise<Project[]> {
    const { data } = await apiClient.get('/projects');
    return data.data.projects;
  },

  async create(payload: {
    name: string;
    description?: string;
    color?: string;
  }): Promise<Project> {
    const { data } = await apiClient.post('/projects', payload);
    return data.data.project;
  },

  async remove(id: string): Promise<void> {
    await apiClient.delete(`/projects/${id}`);
  },
};

export const dashboardApi = {
  async stats(): Promise<DashboardStatsResponse> {
    const { data } = await apiClient.get('/dashboard/stats');
    return data.data;
  },
};

export const userApi = {
  async getProfile(): Promise<User> {
    const { data } = await apiClient.get('/users/profile');
    return data.data.user;
  },

  async updateProfile(payload: {
    name?: string;
    roleTitle?: string;
    bio?: string;
    avatarPreference?: 'photo' | 'initials';
  }): Promise<User> {
    const { data } = await apiClient.put('/users/profile', payload);
    return data.data.user;
  },

  async changePassword(payload: {
    currentPassword: string;
    newPassword: string;
  }): Promise<void> {
    await apiClient.put('/users/password', payload);
  },
};
