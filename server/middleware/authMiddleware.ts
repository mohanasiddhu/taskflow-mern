import type { Request, Response, NextFunction } from 'express';
import { verifyAuthToken } from '../utils/jwt.ts';
import { dataStore, type PublicUser } from '../repositories/dataStore.ts';

export interface AuthenticatedRequest extends Request {
  user?: PublicUser;
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        success: false,
        message: 'Authentication required. Please sign in to continue.',
      });
      return;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      res.status(401).json({
        success: false,
        message: 'Invalid authentication token.',
      });
      return;
    }

    const payload = verifyAuthToken(token);
    const user = await dataStore.findUserById(payload.userId);
    if (!user) {
      res.status(401).json({
        success: false,
        message: 'Account session is no longer valid.',
      });
      return;
    }

    req.user = user;
    next();
  } catch {
    res.status(401).json({
      success: false,
      message: 'Session expired or invalid token. Please sign in again.',
    });
  }
}
