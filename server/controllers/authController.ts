import type { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { dataStore } from '../repositories/dataStore.ts';
import { signAuthToken } from '../utils/jwt.ts';
import {
  asCleanString,
  isValidEmail,
  validatePasswordStrength,
} from '../utils/validators.ts';
import { ApiError } from '../middleware/errorMiddleware.ts';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.ts';
import { createStarterWorkspaceForUser } from './taskController.ts';

export async function register(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const name = asCleanString(req.body?.name, 80);
    const emailRaw = req.body?.email;
    const password = req.body?.password;
    const roleTitle = asCleanString(req.body?.roleTitle, 80) || 'Software Engineer';
    const includeStarterWorkspace = req.body?.includeStarterWorkspace === true;

    const fieldErrors: Record<string, string> = {};

    if (!name || name.length < 2) {
      fieldErrors.name = 'Full name must be at least 2 characters.';
    }
    if (!isValidEmail(emailRaw)) {
      fieldErrors.email = 'Please enter a valid email address.';
    }
    const passwordErr = validatePasswordStrength(password);
    if (passwordErr) {
      fieldErrors.password = passwordErr;
    }

    if (Object.keys(fieldErrors).length > 0) {
      throw new ApiError(400, 'Please correct the highlighted registration fields.', fieldErrors);
    }

    const email = (emailRaw as string).trim().toLowerCase();
    const existing = await dataStore.findUserByEmail(email);
    if (existing) {
      throw new ApiError(409, 'An account with this email address already exists.', {
        email: 'This email is already registered.',
      });
    }

    const user = await dataStore.createUser({
      name: name as string,
      email,
      password: password as string,
      roleTitle,
    });

    if (includeStarterWorkspace) {
      await createStarterWorkspaceForUser(user.id);
    }

    const token = signAuthToken({ userId: user.id, email: user.email });

    res.status(201).json({
      success: true,
      message: 'Account created successfully.',
      data: {
        user,
        token,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function login(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const emailRaw = req.body?.email;
    const password = req.body?.password;

    if (!isValidEmail(emailRaw) || typeof password !== 'string' || password.length === 0) {
      throw new ApiError(400, 'Please provide a valid email address and password.');
    }

    const email = emailRaw.trim().toLowerCase();
    const userWithPassword = await dataStore.findUserByEmail(email);
    if (!userWithPassword) {
      throw new ApiError(401, 'Invalid email or password.');
    }

    const isMatch = await bcrypt.compare(password, userWithPassword.passwordHash);
    if (!isMatch) {
      throw new ApiError(401, 'Invalid email or password.');
    }

    const { passwordHash: _omitted, ...publicUser } = userWithPassword;
    const token = signAuthToken({ userId: publicUser.id, email: publicUser.email });

    res.status(200).json({
      success: true,
      message: 'Signed in successfully.',
      data: {
        user: publicUser,
        token,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getMe(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new ApiError(401, 'Authentication required.');
    }

    res.status(200).json({
      success: true,
      data: {
        user: req.user,
      },
    });
  } catch (err) {
    next(err);
  }
}
