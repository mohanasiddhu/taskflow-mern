import type { Response, NextFunction } from 'express';
import { dataStore } from '../repositories/dataStore.ts';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.ts';

function toDayKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export async function getDashboardStats(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const [tasks, projects] = await Promise.all([
      dataStore.getAllUserTasksRaw(userId),
      dataStore.listProjects(userId),
    ]);

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const in48Hours = new Date(now.getTime() + 48 * 60 * 60 * 1000);

    const totalTasks = tasks.length;
    const completedTasks = tasks.filter((t) => t.status === 'Completed').length;
    const pendingTasks = tasks.filter((t) => t.status === 'Pending').length;
    const inProgressTasks = tasks.filter((t) => t.status === 'In Progress').length;

    const overdueTasksList = tasks.filter((t) => {
      if (t.status === 'Completed' || !t.dueDate) return false;
      return new Date(t.dueDate).getTime() < startOfToday.getTime();
    });
    const overdueTasks = overdueTasksList.length;

    const completionRate =
      totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

    // Build real 7-day productivity series from actual createdAt & completedAt timestamps
    const dayFormatter = new Intl.DateTimeFormat('en-US', { weekday: 'short' });
    const weeklyProductivity = Array.from({ length: 7 }, (_, index) => {
      const day = new Date(startOfToday);
      day.setDate(startOfToday.getDate() - (6 - index));
      const key = toDayKey(day);

      const createdCount = tasks.filter((t) => toDayKey(new Date(t.createdAt)) === key).length;
      const completedCount = tasks.filter((t) => {
        if (t.status !== 'Completed') return false;
        const refDate = t.completedAt ? new Date(t.completedAt) : new Date(t.updatedAt);
        return toDayKey(refDate) === key;
      }).length;

      return {
        date: key,
        label: dayFormatter.format(day),
        created: createdCount,
        completed: completedCount,
      };
    });

    const priorityDistribution = (['High', 'Medium', 'Low'] as const).map((priority) => {
      const matching = tasks.filter((t) => t.priority === priority);
      return {
        priority,
        count: matching.length,
        completed: matching.filter((t) => t.status === 'Completed').length,
      };
    });

    const upcomingDeadlines = tasks
      .filter((t) => t.status !== 'Completed' && t.dueDate !== null)
      .sort((a, b) => new Date(a.dueDate!).getTime() - new Date(b.dueDate!).getTime())
      .slice(0, 6)
      .map((t) => ({
        ...t,
        isOverdue: new Date(t.dueDate!).getTime() < startOfToday.getTime(),
      }));

    const recentActivity = [...tasks]
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, 6);

    // Real alerts for Notification Popover (overdue + due within 48 hours)
    const alerts = tasks
      .filter((t) => {
        if (t.status === 'Completed' || !t.dueDate) return false;
        return new Date(t.dueDate).getTime() <= in48Hours.getTime();
      })
      .sort((a, b) => new Date(a.dueDate!).getTime() - new Date(b.dueDate!).getTime())
      .slice(0, 8)
      .map((t) => {
        const dueMs = new Date(t.dueDate!).getTime();
        const isOverdue = dueMs < startOfToday.getTime();
        return {
          id: t.id,
          title: t.title,
          dueDate: t.dueDate!,
          priority: t.priority,
          status: t.status,
          kind: isOverdue ? ('overdue' as const) : ('due_soon' as const),
        };
      });

    res.status(200).json({
      success: true,
      data: {
        summary: {
          totalTasks,
          completedTasks,
          pendingTasks,
          inProgressTasks,
          overdueTasks,
          completionRate,
          totalProjects: projects.length,
        },
        weeklyProductivity,
        priorityDistribution,
        upcomingDeadlines,
        recentActivity,
        alerts,
      },
    });
  } catch (err) {
    next(err);
  }
}
