import type { Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { dataStore } from '../repositories/dataStore.ts';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.ts';
import { ApiError } from '../middleware/errorMiddleware.ts';
import { asCleanString, validatePasswordStrength } from '../utils/validators.ts';

export async function getProfile(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = await dataStore.findUserById(req.user!.id);
    if (!user) {
      throw new ApiError(404, 'User profile not found.');
    }

    res.status(200).json({
      success: true,
      data: { user },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateProfile(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const updates: {
      name?: string;
      roleTitle?: string;
      bio?: string;
      avatarPreference?: 'photo' | 'initials';
    } = {};

    const fieldErrors: Record<string, string> = {};

    if (req.body?.name !== undefined) {
      const name = asCleanString(req.body.name, 80);
      if (!name || name.length < 2) {
        fieldErrors.name = 'Full name must be at least 2 characters.';
      } else {
        updates.name = name;
      }
    }

    if (req.body?.roleTitle !== undefined) {
      const roleTitle = asCleanString(req.body.roleTitle, 80);
      if (roleTitle === null) {
        fieldErrors.roleTitle = 'Role title must be valid text.';
      } else {
        updates.roleTitle = roleTitle;
      }
    }

    if (req.body?.bio !== undefined) {
      const bio = asCleanString(req.body.bio, 300);
      if (bio === null) {
        fieldErrors.bio = 'Bio must be valid text.';
      } else {
        updates.bio = bio;
      }
    }

    if (req.body?.avatarPreference !== undefined) {
      if (req.body.avatarPreference !== 'photo' && req.body.avatarPreference !== 'initials') {
        fieldErrors.avatarPreference = 'Invalid avatar preference.';
      } else {
        updates.avatarPreference = req.body.avatarPreference;
      }
    }

    if (Object.keys(fieldErrors).length > 0) {
      throw new ApiError(400, 'Please correct the highlighted profile fields.', fieldErrors);
    }

    const updated = await dataStore.updateUserProfile(userId, updates);
    if (!updated) {
      throw new ApiError(404, 'User profile not found.');
    }

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      data: { user: updated },
    });
  } catch (err) {
    next(err);
  }
}

export async function changePassword(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const currentPassword = req.body?.currentPassword;
    const newPassword = req.body?.newPassword;

    if (typeof currentPassword !== 'string' || currentPassword.length === 0) {
      throw new ApiError(400, 'Current password is required.', {
        currentPassword: 'Enter your current password.',
      });
    }

    const strengthError = validatePasswordStrength(newPassword);
    if (strengthError) {
      throw new ApiError(400, strengthError, { newPassword: strengthError });
    }

    if (currentPassword === newPassword) {
      throw new ApiError(400, 'New password must be different from your current password.', {
        newPassword: 'Choose a different password.',
      });
    }

    const userWithHash = await dataStore.findUserWithPasswordById(userId);
    if (!userWithHash) {
      throw new ApiError(404, 'Account not found.');
    }

    const isMatch = await bcrypt.compare(currentPassword, userWithHash.passwordHash);
    if (!isMatch) {
      throw new ApiError(401, 'Current password is incorrect.', {
        currentPassword: 'Current password is incorrect.',
      });
    }

    await dataStore.updateUserPassword(userId, newPassword as string);

    res.status(200).json({
      success: true,
      message: 'Password updated successfully.',
    });
  } catch (err) {
    next(err);
  }
}
