import type { Request, Response, NextFunction } from 'express';

export class ApiError extends Error {
  statusCode: number;
  details?: Record<string, string>;

  constructor(statusCode: number, message: string, details?: Record<string, string>) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
}

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    success: false,
    message: `API endpoint not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof ApiError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(err.details ? { errors: err.details } : {}),
    });
    return;
  }

  // Handle Mongoose duplicate key errors (code 11000)
  if (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: number }).code === 11000
  ) {
    res.status(409).json({
      success: false,
      message: 'A record with this unique value already exists.',
    });
    return;
  }

  // Handle Mongoose validation errors
  if (
    typeof err === 'object' &&
    err !== null &&
    'name' in err &&
    (err as { name?: string }).name === 'ValidationError'
  ) {
    res.status(400).json({
      success: false,
      message: 'Validation failed for submitted data.',
    });
    return;
  }

  // Handle malformed JSON payload
  if (err instanceof SyntaxError && 'status' in err) {
    res.status(400).json({
      success: false,
      message: 'Invalid JSON request body.',
    });
    return;
  }

  if (process.env.NODE_ENV !== 'test') {
    console.error('[TaskFlow API Error]', err);
  }

  res.status(500).json({
    success: false,
    message: 'An unexpected server error occurred. Please try again.',
  });
}
