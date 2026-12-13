import crypto from 'crypto';
import jwt, { type SignOptions } from 'jsonwebtoken';

let ephemeralSecret: string | null = null;

function getJwtSecret(): string {
  const configured = process.env.JWT_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  if (!ephemeralSecret) {
    ephemeralSecret = crypto.randomBytes(32).toString('hex');
  }
  return ephemeralSecret;
}

export interface JwtPayload {
  userId: string;
  email: string;
}

export function signAuthToken(payload: JwtPayload): string {
  const expiresIn = (process.env.JWT_EXPIRES_IN?.trim() || '7d') as SignOptions['expiresIn'];
  return jwt.sign(payload, getJwtSecret(), { expiresIn });
}

export function verifyAuthToken(token: string): JwtPayload {
  const decoded = jwt.verify(token, getJwtSecret());
  if (
    typeof decoded !== 'object' ||
    decoded === null ||
    typeof (decoded as JwtPayload).userId !== 'string' ||
    typeof (decoded as JwtPayload).email !== 'string'
  ) {
    throw new Error('Invalid token payload');
  }
  return {
    userId: (decoded as JwtPayload).userId,
    email: (decoded as JwtPayload).email,
  };
}
