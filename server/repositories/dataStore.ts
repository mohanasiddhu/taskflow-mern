import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { isMongoConnected } from '../config/db.ts';
import { UserModel } from '../models/User.ts';
import { ProjectModel } from '../models/Project.ts';
import { TaskModel, type TaskPriority, type TaskStatus } from '../models/Task.ts';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  roleTitle: string;
  bio: string;
  avatarPreference: 'photo' | 'initials';
  createdAt: string;
  updatedAt: string;
}

interface StoredUser extends PublicUser {
  passwordHash: string;
}

export interface ProjectRecord {
  id: string;
  name: string;
  description: string;
  color: string;
  userId: string;
  createdAt: string;
  updatedAt: string;
}

export interface TaskRecord {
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

export interface TaskQueryOptions {
  search?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  category?: string;
  projectId?: string;
  sortBy?: 'createdAt' | 'dueDate' | 'priority';
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface PaginatedTasks {
  tasks: TaskRecord[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
  categories: string[];
}

interface LocalDbSchema {
  users: StoredUser[];
  projects: ProjectRecord[];
  tasks: TaskRecord[];
}

const DATA_DIR =
  process.env.VERCEL === '1'
    ? path.resolve('/tmp', 'taskflow-data')
    : path.resolve(process.cwd(), 'data');
const DATA_FILE = path.resolve(DATA_DIR, 'taskflow.local.json');

let memoryDb: LocalDbSchema | null = null;

function isTestMode(): boolean {
  return process.env.NODE_ENV === 'test';
}

function generateObjectId(): string {
  return crypto.randomBytes(12).toString('hex');
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function loadLocalDb(): LocalDbSchema {
  if (memoryDb) return memoryDb;
  if (isTestMode()) {
    memoryDb = { users: [], projects: [], tasks: [] };
    return memoryDb;
  }

  try {
    if (DATA_FILE.startsWith(DATA_DIR + path.sep) && fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<LocalDbSchema>;
      memoryDb = {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        projects: Array.isArray(parsed.projects) ? parsed.projects : [],
        tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      };
      return memoryDb;
    }
  } catch {
    // Fallback to clean store if local file is unreadable
  }

  memoryDb = { users: [], projects: [], tasks: [] };
  return memoryDb;
}

function saveLocalDb(): void {
  if (isTestMode() || !memoryDb) return;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (DATA_FILE.startsWith(DATA_DIR + path.sep)) {
      fs.writeFileSync(DATA_FILE, JSON.stringify(memoryDb, null, 2), 'utf-8');
    }
  } catch (error) {
    console.warn(
      '[TaskFlow] Failed to write local store:',
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
}

export function resetTestStore(): void {
  if (isTestMode()) {
    memoryDb = { users: [], projects: [], tasks: [] };
  }
}

function toPublicUser(user: StoredUser): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    roleTitle: user.roleTitle,
    bio: user.bio,
    avatarPreference: user.avatarPreference,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function mapMongoUser(doc: {
  _id: mongoose.Types.ObjectId;
  name: string;
  email: string;
  roleTitle?: string;
  bio?: string;
  avatarPreference?: 'photo' | 'initials';
  createdAt: Date;
  updatedAt: Date;
}): PublicUser {
  return {
    id: doc._id.toString(),
    name: doc.name,
    email: doc.email,
    roleTitle: doc.roleTitle || 'Software Engineer',
    bio: doc.bio || '',
    avatarPreference: doc.avatarPreference || 'initials',
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

function mapMongoProject(doc: {
  _id: mongoose.Types.ObjectId;
  name: string;
  description?: string;
  color?: string;
  user: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}): ProjectRecord {
  return {
    id: doc._id.toString(),
    name: doc.name,
    description: doc.description || '',
    color: doc.color || '#2563EB',
    userId: doc.user.toString(),
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

const PRIORITY_RANK: Record<TaskPriority, number> = {
  High: 3,
  Medium: 2,
  Low: 1,
};

export const dataStore = {
  async findUserByEmail(email: string): Promise<(PublicUser & { passwordHash: string }) | null> {
    const normalized = email.trim().toLowerCase();
    if (isMongoConnected()) {
      const doc = await UserModel.findOne({ email: normalized }).select('+password').exec();
      if (!doc) return null;
      return {
        ...mapMongoUser(doc),
        passwordHash: doc.password,
      };
    }

    const db = loadLocalDb();
    const found = db.users.find((u) => u.email === normalized);
    return found ? { ...found } : null;
  },

  async findUserById(id: string): Promise<PublicUser | null> {
    if (isMongoConnected()) {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await UserModel.findById(id).exec();
      return doc ? mapMongoUser(doc) : null;
    }

    const db = loadLocalDb();
    const found = db.users.find((u) => u.id === id);
    return found ? toPublicUser(found) : null;
  },

  async findUserWithPasswordById(id: string): Promise<(PublicUser & { passwordHash: string }) | null> {
    if (isMongoConnected()) {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await UserModel.findById(id).select('+password').exec();
      if (!doc) return null;
      return {
        ...mapMongoUser(doc),
        passwordHash: doc.password,
      };
    }

    const db = loadLocalDb();
    const found = db.users.find((u) => u.id === id);
    return found ? { ...found } : null;
  },

  async createUser(input: {
    name: string;
    email: string;
    password: string;
    roleTitle?: string;
  }): Promise<PublicUser> {
    const normalizedEmail = input.email.trim().toLowerCase();

    if (isMongoConnected()) {
      const created = await UserModel.create({
        name: input.name.trim(),
        email: normalizedEmail,
        password: input.password,
        roleTitle: input.roleTitle?.trim() || 'Software Engineer',
      });
      return mapMongoUser(created);
    }

    const db = loadLocalDb();
    const now = new Date().toISOString();
    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(input.password, salt);

    const newUser: StoredUser = {
      id: generateObjectId(),
      name: input.name.trim(),
      email: normalizedEmail,
      passwordHash,
      roleTitle: input.roleTitle?.trim() || 'Software Engineer',
      bio: '',
      avatarPreference: 'initials',
      createdAt: now,
      updatedAt: now,
    };

    db.users.push(newUser);
    saveLocalDb();
    return toPublicUser(newUser);
  },

  async updateUserProfile(
    userId: string,
    updates: {
      name?: string;
      roleTitle?: string;
      bio?: string;
      avatarPreference?: 'photo' | 'initials';
    }
  ): Promise<PublicUser | null> {
    if (isMongoConnected()) {
      if (!mongoose.isValidObjectId(userId)) return null;
      const doc = await UserModel.findByIdAndUpdate(
        userId,
        { $set: updates },
        { new: true, runValidators: true }
      ).exec();
      return doc ? mapMongoUser(doc) : null;
    }

    const db = loadLocalDb();
    const user = db.users.find((u) => u.id === userId);
    if (!user) return null;

    if (updates.name !== undefined) user.name = updates.name;
    if (updates.roleTitle !== undefined) user.roleTitle = updates.roleTitle;
    if (updates.bio !== undefined) user.bio = updates.bio;
    if (updates.avatarPreference !== undefined) user.avatarPreference = updates.avatarPreference;
    user.updatedAt = new Date().toISOString();
    saveLocalDb();
    return toPublicUser(user);
  },

  async updateUserPassword(userId: string, newPassword: string): Promise<boolean> {
    if (isMongoConnected()) {
      if (!mongoose.isValidObjectId(userId)) return false;
      const doc = await UserModel.findById(userId).select('+password').exec();
      if (!doc) return false;
      doc.password = newPassword;
      await doc.save();
      return true;
    }

    const db = loadLocalDb();
    const user = db.users.find((u) => u.id === userId);
    if (!user) return false;
    const salt = await bcrypt.genSalt(12);
    user.passwordHash = await bcrypt.hash(newPassword, salt);
    user.updatedAt = new Date().toISOString();
    saveLocalDb();
    return true;
  },

  async listProjects(userId: string): Promise<ProjectRecord[]> {
    if (isMongoConnected()) {
      const docs = await ProjectModel.find({ user: userId }).sort({ createdAt: -1 }).exec();
      return docs.map(mapMongoProject);
    }

    const db = loadLocalDb();
    return db.projects
      .filter((p) => p.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  async findProjectByIdForUser(projectId: string, userId: string): Promise<ProjectRecord | null> {
    if (isMongoConnected()) {
      if (!mongoose.isValidObjectId(projectId)) return null;
      const doc = await ProjectModel.findOne({ _id: projectId, user: userId }).exec();
      return doc ? mapMongoProject(doc) : null;
    }

    const db = loadLocalDb();
    return db.projects.find((p) => p.id === projectId && p.userId === userId) || null;
  },

  async createProject(
    userId: string,
    input: { name: string; description: string; color: string }
  ): Promise<ProjectRecord> {
    if (isMongoConnected()) {
      const doc = await ProjectModel.create({
        name: input.name,
        description: input.description,
        color: input.color,
        user: userId,
      });
      return mapMongoProject(doc);
    }

    const db = loadLocalDb();
    const now = new Date().toISOString();
    const record: ProjectRecord = {
      id: generateObjectId(),
      name: input.name,
      description: input.description,
      color: input.color,
      userId,
      createdAt: now,
      updatedAt: now,
    };
    db.projects.push(record);
    saveLocalDb();
    return record;
  },

  async deleteProjectForUser(projectId: string, userId: string): Promise<boolean> {
    if (isMongoConnected()) {
      if (!mongoose.isValidObjectId(projectId)) return false;
      const deleted = await ProjectModel.findOneAndDelete({ _id: projectId, user: userId }).exec();
      if (!deleted) return false;
      await TaskModel.updateMany({ user: userId, project: projectId }, { $set: { project: null } }).exec();
      return true;
    }

    const db = loadLocalDb();
    const idx = db.projects.findIndex((p) => p.id === projectId && p.userId === userId);
    if (idx === -1) return false;
    db.projects.splice(idx, 1);
    db.tasks.forEach((t) => {
      if (t.userId === userId && t.projectId === projectId) {
        t.projectId = null;
        t.projectName = null;
        t.projectColor = null;
      }
    });
    saveLocalDb();
    return true;
  },

  async listTasks(userId: string, options: TaskQueryOptions = {}): Promise<PaginatedTasks> {
    const page = Math.max(1, options.page || 1);
    const limit = Math.min(100, Math.max(1, options.limit || 50));
    const sortBy = options.sortBy || 'createdAt';
    const sortOrder = options.sortOrder || 'desc';

    if (isMongoConnected()) {
      const filter: Record<string, unknown> = { user: userId };
      if (options.status) filter.status = options.status;
      if (options.priority) filter.priority = options.priority;
      if (options.category) filter.category = options.category;
      if (options.projectId) filter.project = options.projectId;
      if (options.search) {
        const regex = new RegExp(escapeRegex(options.search), 'i');
        filter.$or = [{ title: regex }, { description: regex }, { category: regex }];
      }

      const allUserCategories = await TaskModel.distinct('category', { user: userId }).exec();
      const total = await TaskModel.countDocuments(filter).exec();

      let sortSpec: Record<string, 1 | -1> = { createdAt: sortOrder === 'asc' ? 1 : -1 };
      if (sortBy === 'dueDate') {
        sortSpec = { dueDate: sortOrder === 'asc' ? 1 : -1, createdAt: -1 };
      }

      const docs = await TaskModel.find(filter)
        .populate('project', 'name color')
        .sort(sortSpec)
        .skip((page - 1) * limit)
        .limit(limit)
        .exec();

      let mapped: TaskRecord[] = docs.map((doc) => {
        const populatedProject = doc.project as unknown as {
          _id?: mongoose.Types.ObjectId;
          name?: string;
          color?: string;
        } | null;
        return {
          id: doc._id.toString(),
          title: doc.title,
          description: doc.description || '',
          status: doc.status,
          priority: doc.priority,
          category: doc.category || 'General',
          dueDate: doc.dueDate ? doc.dueDate.toISOString() : null,
          completedAt: doc.completedAt ? doc.completedAt.toISOString() : null,
          projectId: populatedProject?._id ? populatedProject._id.toString() : null,
          projectName: populatedProject?.name || null,
          projectColor: populatedProject?.color || null,
          userId: doc.user.toString(),
          createdAt: doc.createdAt.toISOString(),
          updatedAt: doc.updatedAt.toISOString(),
        };
      });

      if (sortBy === 'priority') {
        mapped = mapped.sort((a, b) => {
          const diff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
          return sortOrder === 'asc' ? diff : -diff;
        });
      }

      return {
        tasks: mapped,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
        categories: allUserCategories.filter(Boolean).sort(),
      };
    }

    const db = loadLocalDb();
    const projectMap = new Map(
      db.projects.filter((p) => p.userId === userId).map((p) => [p.id, p])
    );

    const userTasks = db.tasks.filter((t) => t.userId === userId);
    const categories = Array.from(new Set(userTasks.map((t) => t.category).filter(Boolean))).sort();

    let filtered = userTasks.filter((task) => {
      if (options.status && task.status !== options.status) return false;
      if (options.priority && task.priority !== options.priority) return false;
      if (options.category && task.category !== options.category) return false;
      if (options.projectId && task.projectId !== options.projectId) return false;
      if (options.search) {
        const needle = options.search.toLowerCase();
        const haystack = `${task.title} ${task.description} ${task.category}`.toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });

    filtered = [...filtered].sort((a, b) => {
      if (sortBy === 'priority') {
        const diff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
        return sortOrder === 'asc' ? diff : -diff;
      }
      if (sortBy === 'dueDate') {
        const aTime = a.dueDate ? new Date(a.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
        const bTime = b.dueDate ? new Date(b.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
        return sortOrder === 'asc' ? aTime - bTime : bTime - aTime;
      }
      const aCreated = new Date(a.createdAt).getTime();
      const bCreated = new Date(b.createdAt).getTime();
      return sortOrder === 'asc' ? aCreated - bCreated : bCreated - aCreated;
    });

    const total = filtered.length;
    const start = (page - 1) * limit;
    const paged = filtered.slice(start, start + limit).map((t) => {
      const proj = t.projectId ? projectMap.get(t.projectId) : null;
      return {
        ...t,
        projectName: proj ? proj.name : null,
        projectColor: proj ? proj.color : null,
      };
    });

    return {
      tasks: paged,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      categories,
    };
  },

  async getAllUserTasksRaw(userId: string): Promise<TaskRecord[]> {
    const result = await this.listTasks(userId, { page: 1, limit: 1000, sortBy: 'createdAt', sortOrder: 'desc' });
    return result.tasks;
  },

  async findTaskByIdForUser(taskId: string, userId: string): Promise<TaskRecord | null> {
    if (isMongoConnected()) {
      if (!mongoose.isValidObjectId(taskId)) return null;
      const doc = await TaskModel.findOne({ _id: taskId, user: userId })
        .populate('project', 'name color')
        .exec();
      if (!doc) return null;
      const populatedProject = doc.project as unknown as {
        _id?: mongoose.Types.ObjectId;
        name?: string;
        color?: string;
      } | null;
      return {
        id: doc._id.toString(),
        title: doc.title,
        description: doc.description || '',
        status: doc.status,
        priority: doc.priority,
        category: doc.category || 'General',
        dueDate: doc.dueDate ? doc.dueDate.toISOString() : null,
        completedAt: doc.completedAt ? doc.completedAt.toISOString() : null,
        projectId: populatedProject?._id ? populatedProject._id.toString() : null,
        projectName: populatedProject?.name || null,
        projectColor: populatedProject?.color || null,
        userId: doc.user.toString(),
        createdAt: doc.createdAt.toISOString(),
        updatedAt: doc.updatedAt.toISOString(),
      };
    }

    const db = loadLocalDb();
    const task = db.tasks.find((t) => t.id === taskId && t.userId === userId);
    if (!task) return null;
    const proj = task.projectId
      ? db.projects.find((p) => p.id === task.projectId && p.userId === userId)
      : null;
    return {
      ...task,
      projectName: proj ? proj.name : null,
      projectColor: proj ? proj.color : null,
    };
  },

  async createTask(
    userId: string,
    input: {
      title: string;
      description: string;
      status: TaskStatus;
      priority: TaskPriority;
      category: string;
      dueDate: Date | null;
      projectId: string | null;
      completedAt?: Date | null;
    }
  ): Promise<TaskRecord> {
    const completedAt =
      input.status === 'Completed' ? input.completedAt || new Date() : null;

    if (isMongoConnected()) {
      const created = await TaskModel.create({
        title: input.title,
        description: input.description,
        status: input.status,
        priority: input.priority,
        category: input.category,
        dueDate: input.dueDate,
        completedAt,
        project: input.projectId || null,
        user: userId,
      });
      const fetched = await this.findTaskByIdForUser(created._id.toString(), userId);
      if (!fetched) throw new Error('Failed to load created task');
      return fetched;
    }

    const db = loadLocalDb();
    const now = new Date().toISOString();
    const proj = input.projectId
      ? db.projects.find((p) => p.id === input.projectId && p.userId === userId)
      : null;

    const task: TaskRecord = {
      id: generateObjectId(),
      title: input.title,
      description: input.description,
      status: input.status,
      priority: input.priority,
      category: input.category,
      dueDate: input.dueDate ? input.dueDate.toISOString() : null,
      completedAt: completedAt ? completedAt.toISOString() : null,
      projectId: proj ? proj.id : null,
      projectName: proj ? proj.name : null,
      projectColor: proj ? proj.color : null,
      userId,
      createdAt: now,
      updatedAt: now,
    };

    db.tasks.push(task);
    saveLocalDb();
    return { ...task };
  },

  async updateTaskForUser(
    taskId: string,
    userId: string,
    updates: {
      title?: string;
      description?: string;
      status?: TaskStatus;
      priority?: TaskPriority;
      category?: string;
      dueDate?: Date | null;
      projectId?: string | null;
    }
  ): Promise<TaskRecord | null> {
    if (isMongoConnected()) {
      if (!mongoose.isValidObjectId(taskId)) return null;
      const existing = await TaskModel.findOne({ _id: taskId, user: userId }).exec();
      if (!existing) return null;

      if (updates.title !== undefined) existing.title = updates.title;
      if (updates.description !== undefined) existing.description = updates.description;
      if (updates.priority !== undefined) existing.priority = updates.priority;
      if (updates.category !== undefined) existing.category = updates.category;
      if (updates.dueDate !== undefined) existing.dueDate = updates.dueDate;
      if (updates.projectId !== undefined) {
        existing.project = updates.projectId ? new mongoose.Types.ObjectId(updates.projectId) : null;
      }
      if (updates.status !== undefined) {
        existing.status = updates.status;
        existing.completedAt = updates.status === 'Completed' ? existing.completedAt || new Date() : null;
      }

      await existing.save();
      return this.findTaskByIdForUser(taskId, userId);
    }

    const db = loadLocalDb();
    const task = db.tasks.find((t) => t.id === taskId && t.userId === userId);
    if (!task) return null;

    if (updates.title !== undefined) task.title = updates.title;
    if (updates.description !== undefined) task.description = updates.description;
    if (updates.priority !== undefined) task.priority = updates.priority;
    if (updates.category !== undefined) task.category = updates.category;
    if (updates.dueDate !== undefined) {
      task.dueDate = updates.dueDate ? updates.dueDate.toISOString() : null;
    }
    if (updates.projectId !== undefined) {
      const proj = updates.projectId
        ? db.projects.find((p) => p.id === updates.projectId && p.userId === userId)
        : null;
      task.projectId = proj ? proj.id : null;
      task.projectName = proj ? proj.name : null;
      task.projectColor = proj ? proj.color : null;
    }
    if (updates.status !== undefined) {
      task.status = updates.status;
      task.completedAt =
        updates.status === 'Completed' ? task.completedAt || new Date().toISOString() : null;
    }
    task.updatedAt = new Date().toISOString();
    saveLocalDb();
    return { ...task };
  },

  async deleteTaskForUser(taskId: string, userId: string): Promise<boolean> {
    if (isMongoConnected()) {
      if (!mongoose.isValidObjectId(taskId)) return false;
      const deleted = await TaskModel.findOneAndDelete({ _id: taskId, user: userId }).exec();
      return Boolean(deleted);
    }

    const db = loadLocalDb();
    const idx = db.tasks.findIndex((t) => t.id === taskId && t.userId === userId);
    if (idx === -1) return false;
    db.tasks.splice(idx, 1);
    saveLocalDb();
    return true;
  },
};
