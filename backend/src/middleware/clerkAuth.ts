import { authenticateRequest } from '@clerk/express';
import type { NextFunction, Request, Response } from 'express';
import { getClerkClient } from '../config/clerk.js';
import { clerkServerConfigured, env, supabaseConfigured } from '../config/env.js';
import { AppError } from './errorHandler.js';
import { resolveOrSyncProfile } from '../services/profile.service.js';
import type { AuthRequest } from '../types.js';

export interface ClerkSessionVerificationResult {
  authenticated: boolean;
  userId?: string | null;
  sessionId?: string | null;
  reason?: string | null;
}

export async function verifyClerkRequest(req: Request): Promise<ClerkSessionVerificationResult> {
  const clerkClient = getClerkClient();
  const requestState = await authenticateRequest({
    clerkClient,
    request: req,
    options: {
      secretKey: env.CLERK_SECRET_KEY,
      publishableKey: env.VITE_CLERK_PUBLISHABLE_KEY || undefined,
    },
  });

  const auth = requestState.toAuth();
  const reason = (requestState as { reason?: string }).reason ?? null;

  return {
    authenticated: requestState.isAuthenticated && Boolean(auth?.userId),
    userId: auth?.userId ?? null,
    sessionId: auth?.sessionId ?? null,
    reason,
  };
}

export function createRequireClerkAuth(
  verifier: (req: Request) => Promise<ClerkSessionVerificationResult> = verifyClerkRequest,
  profileResolver: typeof resolveOrSyncProfile = resolveOrSyncProfile
) {
  return async function requireClerkAuth(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!clerkServerConfigured()) {
        res.status(503).json({
          error: {
            code: 'clerk_unconfigured',
            message: 'Clerk server credentials (CLERK_SECRET_KEY) are required for protected endpoints.',
          },
        });
        return;
      }

      if (!supabaseConfigured()) {
        res.status(503).json({
          error: {
            code: 'supabase_unconfigured',
            message: 'Supabase database credentials are required for student data endpoints.',
          },
        });
        return;
      }

      const authHeader = req.header('authorization');
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({
          error: {
            code: 'unauthorized',
            message: 'A Clerk session bearer token is required.',
          },
        });
        return;
      }

      const verified = await verifier(req);
      if (!verified.authenticated || !verified.userId) {
        const isExpired = verified.reason?.toLowerCase().includes('expired');
        res.status(401).json({
          error: {
            code: isExpired ? 'token_expired' : 'invalid_token',
            message: isExpired
              ? 'Your Clerk session token has expired. Please refresh your session.'
              : 'Invalid or unauthorized Clerk session token.',
          },
        });
        return;
      }

      const profile = await profileResolver(verified.userId);
      req.authContext = {
        clerkUserId: verified.userId,
        profileId: profile.id,
        sessionId: verified.sessionId ?? null,
      };
      next();
    } catch (error) {
      if (error instanceof AppError) {
        res.status(error.status).json({
          error: { code: error.code, message: error.message },
        });
        return;
      }
      next(error);
    }
  };
}

export const requireClerkAuth = createRequireClerkAuth();

export function getAuthContext(req: AuthRequest) {
  if (!req.authContext) {
    throw new AppError(401, 'unauthorized', 'Authentication required.');
  }
  return req.authContext;
}
