import type { Request } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import type { AuthRequest } from '../types.js';

export function createExecutionRateLimiter(maxPerMinute = env.EXECUTION_RATE_LIMIT_MAX) {
  return rateLimit({
    windowMs: 60_000,
    limit: maxPerMinute,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: (req: Request) => {
      const authReq = req as AuthRequest;
      return authReq.authContext?.profileId || req.ip || 'anonymous';
    },
    handler: (_req, res) => {
      res.status(429).json({
        error: {
          code: 'rate_limit_exceeded',
          message: 'Too many code execution requests. Please wait a moment before running again.',
        },
      });
    },
  });
}
