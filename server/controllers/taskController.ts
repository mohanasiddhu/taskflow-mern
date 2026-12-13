import type { Response, NextFunction } from 'express';
import { dataStore, type TaskQueryOptions } from '../repositories/dataStore.ts';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.ts';
import { ApiError } from '../middleware/errorMiddleware.ts';
import {
  asCleanString,
  isValidId,
  isValidPriority,
  isValidStatus,
  parseOptionalDate,
} from '../utils/validators.ts';
import type { TaskPriority, TaskStatus } from '../models/Task.ts';

function daysFromNow(offsetDays: number): Date {
  const date = new Date();
  date.setHours(17, 0, 0, 0);
  date.setDate(date.getDate() + offsetDays);
  return date;
}

export async function createStarterWorkspaceForUser(userId: string): Promise<void> {
  const coreProject = await dataStore.createProject(userId, {
    name: 'Core Platform Launch',
    description: 'Production release milestones, API hardening, and QA verification.',
    color: '#2563EB',
  });
  const growthProject = await dataStore.createProject(userId, {
    name: 'Design System Refresh',
    description: 'Typography tokens, accessible form primitives, and responsive layouts.',
    color: '#0F766E',
  });

  const starterTasks: Array<{
    title: string;
    description: string;
    status: TaskStatus;
    priority: TaskPriority;
    category: string;
    dueDate: Date;
    projectId: string;
    completedAt?: Date;
  }> = [
    {
      title: 'Audit JWT token expiry and middleware error codes',
      description: 'Verify expired tokens return 401 and all private endpoints enforce user ownership.',
      status: 'Completed',
      priority: 'High',
      category: 'Security',
      dueDate: daysFromNow(-2),
      completedAt: daysFromNow(-2),
      projectId: coreProject.id,
    },
    {
      title: 'Optimize MongoDB compound indexes for task queries',
      description: 'Add compound indexes on (user, status) and (user, dueDate) to accelerate filtered dashboards.',
      status: 'Completed',
      priority: 'High',
      category: 'Backend',
      dueDate: daysFromNow(-1),
      completedAt: daysFromNow(-1),
      projectId: coreProject.id,
    },
    {
      title: 'Finalize responsive Kanban column drop targets',
      description: 'Validate pointer and drag transitions across To Do, In Progress, and Completed columns.',
      status: 'In Progress',
      priority: 'High',
      category: 'Frontend',
      dueDate: daysFromNow(1),
      projectId: growthProject.id,
    },
    {
      title: 'Write Supertest coverage for task filtering and pagination',
      description: 'Cover title search, priority filters, sort ordering, and cross-user isolation checks.',
      status: 'In Progress',
      priority: 'Medium',
      category: 'Testing',
      dueDate: daysFromNow(2),
      projectId: coreProject.id,
    },
    {
      title: 'Document deployment variables for Vercel and Render',
      description: 'List required environment keys, CORS origins, and MongoDB Atlas IP rules in README.',
      status: 'Pending',
      priority: 'Medium',
      category: 'Documentation',
      dueDate: daysFromNow(4),
      projectId: coreProject.id,
    },
    {
      title: 'Review color contrast for dark mode data tables',
      description: 'Check WCAG AA compliance across muted metadata labels and overdue warning tags.',
      status: 'Pending',
      priority: 'Low',
      category: 'Design',
      dueDate: daysFromNow(6),
      projectId: growthProject.id,
    },
    {
      title: 'Prepare release checklist for Q4 architecture review',
      description: 'Consolidate endpoint benchmarks, schema diagrams, and error rate observations.',
      status: 'Pending',
      priority: 'High',
      category: 'Operations',
      dueDate: daysFromNow(-1),
      projectId: coreProject.id,
    },
  ];

  for (const task of starterTasks) {
    await dataStore.createTask(userId, task);
  }
}

export async function getTasks(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const options: TaskQueryOptions = {};

    if (typeof req.query.search === 'string' && req.query.search.trim().length > 0) {
      options.search = req.query.search.trim().slice(0, 100);
    }
    if (req.query.status !== undefined && req.query.status !== '' && req.query.status !== 'All') {
      if (!isValidStatus(req.query.status)) {
        throw new ApiError(400, 'Invalid status filter value.');
      }
      options.status = req.query.status;
    }
    if (
      req.query.priority !== undefined &&
      req.query.priority !== '' &&
      req.query.priority !== 'All'
    ) {
      if (!isValidPriority(req.query.priority)) {
        throw new ApiError(400, 'Invalid priority filter value.');
      }
      options.priority = req.query.priority;
    }
    if (
      typeof req.query.category === 'string' &&
      req.query.category.trim() !== '' &&
      req.query.category !== 'All'
    ) {
      options.category = req.query.category.trim().slice(0, 50);
    }
    if (
      typeof req.query.projectId === 'string' &&
      req.query.projectId.trim() !== '' &&
      req.query.projectId !== 'All'
    ) {
      if (!isValidId(req.query.projectId)) {
        throw new ApiError(400, 'Invalid projectId filter value.');
      }
      options.projectId = req.query.projectId;
    }

    if (
      req.query.sortBy === 'createdAt' ||
      req.query.sortBy === 'dueDate' ||
      req.query.sortBy === 'priority'
    ) {
      options.sortBy = req.query.sortBy;
    }
    if (req.query.sortOrder === 'asc' || req.query.sortOrder === 'desc') {
      options.sortOrder = req.query.sortOrder;
    }

    if (typeof req.query.page === 'string') {
      const parsedPage = Number.parseInt(req.query.page, 10);
      if (!Number.isNaN(parsedPage) && parsedPage > 0) options.page = parsedPage;
    }
    if (typeof req.query.limit === 'string') {
      const parsedLimit = Number.parseInt(req.query.limit, 10);
      if (!Number.isNaN(parsedLimit) && parsedLimit > 0) options.limit = parsedLimit;
    }

    const result = await dataStore.listTasks(userId, options);

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function getTaskById(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const { id } = req.params;

    if (!isValidId(id)) {
      throw new ApiError(400, 'Invalid task identifier.');
    }

    const task = await dataStore.findTaskByIdForUser(id, userId);
    if (!task) {
      throw new ApiError(404, 'Task not found.');
    }

    res.status(200).json({
      success: true,
      data: { task },
    });
  } catch (err) {
    next(err);
  }
}

export async function createTask(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const title = asCleanString(req.body?.title, 140);
    const description = asCleanString(req.body?.description ?? '', 2000);
    const statusRaw = req.body?.status ?? 'Pending';
    const priorityRaw = req.body?.priority ?? 'Medium';
    const category = asCleanString(req.body?.category ?? 'General', 50) || 'General';
    const dueDateParsed = parseOptionalDate(req.body?.dueDate);
    const projectIdRaw = req.body?.projectId;

    const fieldErrors: Record<string, string> = {};
    if (!title || title.length < 2) {
      fieldErrors.title = 'Task title must be at least 2 characters.';
    }
    if (description === null) {
      fieldErrors.description = 'Description must be valid text.';
    }
    if (!isValidStatus(statusRaw)) {
      fieldErrors.status = 'Status must be Pending, In Progress, or Completed.';
    }
    if (!isValidPriority(priorityRaw)) {
      fieldErrors.priority = 'Priority must be Low, Medium, or High.';
    }
    if (dueDateParsed === 'invalid') {
      fieldErrors.dueDate = 'Please provide a valid due date.';
    }

    let validatedProjectId: string | null = null;
    if (projectIdRaw !== undefined && projectIdRaw !== null && projectIdRaw !== '') {
      if (!isValidId(projectIdRaw)) {
        fieldErrors.projectId = 'Invalid project reference.';
      } else {
        const project = await dataStore.findProjectByIdForUser(projectIdRaw, userId);
        if (!project) {
          fieldErrors.projectId = 'Selected project was not found in your workspace.';
        } else {
          validatedProjectId = project.id;
        }
      }
    }

    if (Object.keys(fieldErrors).length > 0) {
      throw new ApiError(400, 'Please correct the invalid task fields.', fieldErrors);
    }

    const task = await dataStore.createTask(userId, {
      title: title as string,
      description: description as string,
      status: statusRaw as TaskStatus,
      priority: priorityRaw as TaskPriority,
      category,
      dueDate: dueDateParsed === 'invalid' ? null : dueDateParsed,
      projectId: validatedProjectId,
    });

    res.status(201).json({
      success: true,
      message: 'Task created successfully.',
      data: { task },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateTask(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const { id } = req.params;

    if (!isValidId(id)) {
      throw new ApiError(400, 'Invalid task identifier.');
    }

    const updates: {
      title?: string;
      description?: string;
      status?: TaskStatus;
      priority?: TaskPriority;
      category?: string;
      dueDate?: Date | null;
      projectId?: string | null;
    } = {};

    const fieldErrors: Record<string, string> = {};

    if (req.body?.title !== undefined) {
      const title = asCleanString(req.body.title, 140);
      if (!title || title.length < 2) {
        fieldErrors.title = 'Task title must be at least 2 characters.';
      } else {
        updates.title = title;
      }
    }

    if (req.body?.description !== undefined) {
      const description = asCleanString(req.body.description, 2000);
      if (description === null) {
        fieldErrors.description = 'Description must be valid text.';
      } else {
        updates.description = description;
      }
    }

    if (req.body?.status !== undefined) {
      if (!isValidStatus(req.body.status)) {
        fieldErrors.status = 'Status must be Pending, In Progress, or Completed.';
      } else {
        updates.status = req.body.status;
      }
    }

    if (req.body?.priority !== undefined) {
      if (!isValidPriority(req.body.priority)) {
        fieldErrors.priority = 'Priority must be Low, Medium, or High.';
      } else {
        updates.priority = req.body.priority;
      }
    }

    if (req.body?.category !== undefined) {
      const category = asCleanString(req.body.category, 50);
      if (!category) {
        fieldErrors.category = 'Category must be non-empty text.';
      } else {
        updates.category = category;
      }
    }

    if (req.body?.dueDate !== undefined) {
      const parsedDate = parseOptionalDate(req.body.dueDate);
      if (parsedDate === 'invalid') {
        fieldErrors.dueDate = 'Please provide a valid due date.';
      } else {
        updates.dueDate = parsedDate;
      }
    }

    if (req.body?.projectId !== undefined) {
      if (req.body.projectId === null || req.body.projectId === '') {
        updates.projectId = null;
      } else if (!isValidId(req.body.projectId)) {
        fieldErrors.projectId = 'Invalid project identifier.';
      } else {
        const project = await dataStore.findProjectByIdForUser(req.body.projectId, userId);
        if (!project) {
          fieldErrors.projectId = 'Selected project does not exist in your workspace.';
        } else {
          updates.projectId = project.id;
        }
      }
    }

    if (Object.keys(fieldErrors).length > 0) {
      throw new ApiError(400, 'Please correct the invalid task fields.', fieldErrors);
    }

    const updated = await dataStore.updateTaskForUser(id, userId, updates);
    if (!updated) {
      throw new ApiError(404, 'Task not found.');
    }

    res.status(200).json({
      success: true,
      message: 'Task updated successfully.',
      data: { task: updated },
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteTask(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const { id } = req.params;

    if (!isValidId(id)) {
      throw new ApiError(400, 'Invalid task identifier.');
    }

    const deleted = await dataStore.deleteTaskForUser(id, userId);
    if (!deleted) {
      throw new ApiError(404, 'Task not found.');
    }

    res.status(200).json({
      success: true,
      message: 'Task deleted successfully.',
    });
  } catch (err) {
    next(err);
  }
}

export async function seedStarterWorkspace(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    await createStarterWorkspaceForUser(userId);
    res.status(201).json({
      success: true,
      message: 'Starter projects and tasks added to your workspace.',
    });
  } catch (err) {
    next(err);
  }
}
