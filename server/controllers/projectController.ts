import type { Response, NextFunction } from 'express';
import { dataStore } from '../repositories/dataStore.ts';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.ts';
import { ApiError } from '../middleware/errorMiddleware.ts';
import { ALLOWED_PROJECT_COLORS, asCleanString, isValidId } from '../utils/validators.ts';

export async function getProjects(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const [projects, tasks] = await Promise.all([
      dataStore.listProjects(userId),
      dataStore.getAllUserTasksRaw(userId),
    ]);

    const enriched = projects.map((project) => {
      const scopedTasks = tasks.filter((t) => t.projectId === project.id);
      const completedTasks = scopedTasks.filter((t) => t.status === 'Completed').length;
      const inProgressTasks = scopedTasks.filter((t) => t.status === 'In Progress').length;
      return {
        ...project,
        totalTasks: scopedTasks.length,
        completedTasks,
        inProgressTasks,
      };
    });

    res.status(200).json({
      success: true,
      data: { projects: enriched },
    });
  } catch (err) {
    next(err);
  }
}

export async function createProject(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const name = asCleanString(req.body?.name, 80);
    const description = asCleanString(req.body?.description ?? '', 300) ?? '';
    const colorRaw = req.body?.color;
    const color =
      typeof colorRaw === 'string' && ALLOWED_PROJECT_COLORS.includes(colorRaw)
        ? colorRaw
        : '#2563EB';

    if (!name || name.length < 2) {
      throw new ApiError(400, 'Project name must be at least 2 characters.', {
        name: 'Project name must be at least 2 characters.',
      });
    }

    const project = await dataStore.createProject(userId, {
      name,
      description,
      color,
    });

    res.status(201).json({
      success: true,
      message: 'Project created successfully.',
      data: {
        project: {
          ...project,
          totalTasks: 0,
          completedTasks: 0,
          inProgressTasks: 0,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteProject(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const { id } = req.params;

    if (!isValidId(id)) {
      throw new ApiError(400, 'Invalid project identifier.');
    }

    const deleted = await dataStore.deleteProjectForUser(id, userId);
    if (!deleted) {
      throw new ApiError(404, 'Project not found.');
    }

    res.status(200).json({
      success: true,
      message: 'Project deleted successfully.',
    });
  } catch (err) {
    next(err);
  }
}
