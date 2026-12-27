import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';

export class AppError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function httpError(status: number, code: string, message: string, details?: unknown): AppError {
  return new AppError(status, code, message, details);
}

interface PostgresLikeError {
  code?: string;
  message?: string;
  details?: string;
}

export function mapDatabaseError(error: PostgresLikeError, fallbackMessage = 'Database operation failed.'): AppError {
  const code = error.code;
  if (code === '23505') {
    return new AppError(409, 'conflict', 'A conflicting record already exists.');
  }
  if (code === '23503') {
    return new AppError(400, 'invalid_reference', 'Referenced resource does not exist.');
  }
  if (code === '22P02' || code === '23514') {
    return new AppError(400, 'validation', 'Invalid identifier or field constraint.');
  }
  if (code === 'PGRST116' || code === 'P0002') {
    return new AppError(404, 'not_found', 'Requested resource was not found.');
  }
  return new AppError(500, 'database_error', fallbackMessage);
}

export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (error instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'validation',
        message: error.issues[0]?.message || 'Request validation failed.',
        issues: error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      },
    });
    return;
  }

  if (error instanceof AppError) {
    res.status(error.status).json({
      error: {
        code: error.code,
        message: error.message,
        ...(error.details !== undefined ? { details: error.details } : {}),
      },
    });
    return;
  }

  const maybeStatus = Number((error as { status?: number })?.status || 500);
  const maybeCode = (error as { code?: string })?.code;

  if (maybeStatus >= 400 && maybeStatus < 500) {
    const message = error instanceof Error ? error.message : 'Invalid request.';
    res.status(maybeStatus).json({
      error: {
        code: maybeCode || 'request_error',
        message,
      },
    });
    return;
  }

  const safeMsg = error instanceof Error ? error.message.slice(0, 240) : 'Unexpected server error.';
  console.error('Unhandled backend error:', safeMsg);
  res.status(500).json({
    error: {
      code: maybeCode || 'server_error',
      message: maybeStatus === 503 ? safeMsg : 'The request could not be completed.',
    },
  });
}
