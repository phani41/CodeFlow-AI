import type { NextFunction, Request, Response } from 'express';
import { uuidParamSchema } from '../schemas/workspace.schema.js';
import type { AuthRequest } from '../types.js';

/** Wraps async Express handlers and forwards thrown/rejected errors to `errorHandler`. */
export const wrapRoute =
  (fn: (req: AuthRequest, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) =>
    Promise.resolve(fn(req as AuthRequest, res)).catch(next);

/** Normalizes an Express route parameter to a single trimmed string. */
export function getRouteParam(req: Request, key: string): string {
  const value = req.params[key];
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}

/** Validates a UUID route parameter against the shared schema. */
export function parseUuidParam(req: Request, key = 'id'): string {
  return uuidParamSchema.parse(getRouteParam(req, key));
}
