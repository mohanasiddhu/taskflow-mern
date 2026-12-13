import type { TaskPriority, TaskStatus } from '../models/Task.ts';

export const ALLOWED_STATUSES: readonly TaskStatus[] = ['Pending', 'In Progress', 'Completed'];
export const ALLOWED_PRIORITIES: readonly TaskPriority[] = ['Low', 'Medium', 'High'];
export const ALLOWED_PROJECT_COLORS: readonly string[] = [
  '#2563EB',
  '#0F766E',
  '#D97706',
  '#DC2626',
  '#4F46E5',
  '#0284C7',
  '#475569',
];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const OBJECT_ID_REGEX = /^[a-f0-9]{24}$/i;

export function asCleanString(value: unknown, maxLen: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (trimmed.length > maxLen) return trimmed.slice(0, maxLen);
  return trimmed;
}

export function isValidEmail(email: unknown): email is string {
  if (typeof email !== 'string') return false;
  const cleaned = email.trim().toLowerCase();
  return cleaned.length >= 5 && cleaned.length <= 120 && EMAIL_REGEX.test(cleaned);
}

export function isValidId(id: unknown): id is string {
  return typeof id === 'string' && OBJECT_ID_REGEX.test(id);
}

export function isValidStatus(status: unknown): status is TaskStatus {
  return typeof status === 'string' && (ALLOWED_STATUSES as readonly string[]).includes(status);
}

export function isValidPriority(priority: unknown): priority is TaskPriority {
  return typeof priority === 'string' && (ALLOWED_PRIORITIES as readonly string[]).includes(priority);
}

export function parseOptionalDate(value: unknown): Date | null | 'invalid' {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string' && !(value instanceof Date)) return 'invalid';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return 'invalid';
  return parsed;
}

export function validatePasswordStrength(password: unknown): string | null {
  if (typeof password !== 'string') {
    return 'Password must be a valid string.';
  }
  if (password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (password.length > 128) {
    return 'Password must be at most 128 characters long.';
  }
  return null;
}
