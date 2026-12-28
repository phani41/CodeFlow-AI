import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { NextFunction, Response } from 'express';
import { AppError } from './errorHandler.js';
import type { AuthRequest } from '../types.js';

const { envFlags } = vi.hoisted(() => ({
  envFlags: {
    clerkReady: true,
    supabaseReady: true,
  },
}));

vi.mock('../config/env.js', () => ({
  env: {
    NODE_ENV: 'test',
    PORT: 4000,
    FRONTEND_ORIGIN: 'http://localhost:5173',
    AI_SERVICE_URL: 'http://127.0.0.1:8000',
    AI_SERVICE_SECRET: 'test-ai-secret',
    EXECUTION_PROVIDER: 'none',
    JUDGE0_API_URL: '',
    JUDGE0_API_KEY: '',
    JUDGE0_API_HOST: '',
    JUDGE0_AUTH_HEADER: 'X-Auth-Token',
    EXECUTION_PROVIDER_URL: '',
    EXECUTION_PROVIDER_API_KEY: '',
    EXECUTION_TIMEOUT_MS: 3000,
    EXECUTION_MEMORY_LIMIT_KB: 131072,
    EXECUTION_RATE_LIMIT_MAX: 30,
    SUPABASE_URL: 'https://test.supabase.co',
    SUPABASE_ANON_KEY: 'anon',
    SUPABASE_SERVICE_ROLE_KEY: 'service-role',
    DATABASE_URL: '',
    CLERK_SECRET_KEY: 'sk_test_mock',
    CLERK_WEBHOOK_SIGNING_SECRET: 'whsec_mock',
    VITE_CLERK_PUBLISHABLE_KEY: 'pk_test_mock',
  },
  clerkServerConfigured: () => envFlags.clerkReady,
  supabaseConfigured: () => envFlags.supabaseReady,
  validateStartupConfig: () => ({
    supabaseReady: envFlags.supabaseReady,
    clerkReady: envFlags.clerkReady,
    warnings: [],
  }),
}));

import { createRequireClerkAuth } from './clerkAuth.js';
import type { ProfileDto } from '../services/profile.service.js';

const mockProfile: ProfileDto = {
  id: '11111111-1111-4111-8111-111111111111',
  clerkUserId: 'user_clerk_abc',
  name: 'Test Student',
  email: 'student@example.com',
  avatarInitials: 'TS',
  avatarUrl: null,
  bio: '',
  experience: 'Intermediate',
  preferredLanguage: 'JavaScript',
  learningGoals: [],
  topicsOfInterest: [],
  onboardingComplete: true,
  joinedAt: '2026-12-01T00:00:00.000Z',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

function makeResponse() {
  const status = vi.fn().mockReturnThis();
  const json = vi.fn();
  return { res: { status, json } as unknown as Response, status, json };
}

describe('Clerk JWT authentication middleware', () => {
  beforeEach(() => {
    envFlags.clerkReady = true;
    envFlags.supabaseReady = true;
  });

  it('returns 503 when Clerk server credentials are not configured', async () => {
    envFlags.clerkReady = false;
    const middleware = createRequireClerkAuth(vi.fn(), vi.fn());
    const { res, status, json } = makeResponse();
    await middleware({ header: () => 'Bearer tok' } as unknown as AuthRequest, res, vi.fn() as NextFunction);
    expect(status).toHaveBeenCalledWith(503);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.objectContaining({ code: 'clerk_unconfigured' }) })
    );
  });

  it('returns 503 when Supabase server credentials are not configured', async () => {
    envFlags.supabaseReady = false;
    const middleware = createRequireClerkAuth(vi.fn(), vi.fn());
    const { res, status, json } = makeResponse();
    await middleware({ header: () => 'Bearer tok' } as unknown as AuthRequest, res, vi.fn() as NextFunction);
    expect(status).toHaveBeenCalledWith(503);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.objectContaining({ code: 'supabase_unconfigured' }) })
    );
  });

  it('rejects requests without a Clerk bearer token', async () => {
    const middleware = createRequireClerkAuth(vi.fn(), vi.fn());
    const { res, status, json } = makeResponse();
    await middleware({ header: () => undefined } as unknown as AuthRequest, res, vi.fn() as NextFunction);
    expect(status).toHaveBeenCalledWith(401);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.objectContaining({ code: 'unauthorized' }) })
    );
  });

  it('rejects invalid Clerk JWTs with 401 invalid_token', async () => {
    const verifier = vi.fn().mockResolvedValue({ authenticated: false, userId: null, reason: 'token-invalid' });
    const middleware = createRequireClerkAuth(verifier, vi.fn());
    const { res, status, json } = makeResponse();
    await middleware(
      { header: () => 'Bearer tampered.jwt.value' } as unknown as AuthRequest,
      res,
      vi.fn() as NextFunction
    );
    expect(status).toHaveBeenCalledWith(401);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.objectContaining({ code: 'invalid_token' }) })
    );
  });

  it('rejects expired Clerk sessions with 401 token_expired', async () => {
    const verifier = vi.fn().mockResolvedValue({ authenticated: false, userId: null, reason: 'session-token-expired' });
    const middleware = createRequireClerkAuth(verifier, vi.fn());
    const { res, status, json } = makeResponse();
    await middleware(
      { header: () => 'Bearer expired.jwt.value' } as unknown as AuthRequest,
      res,
      vi.fn() as NextFunction
    );
    expect(status).toHaveBeenCalledWith(401);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.objectContaining({ code: 'token_expired' }) })
    );
  });

  it('rejects deleted profiles with 403 account_deleted', async () => {
    const verifier = vi.fn().mockResolvedValue({ authenticated: true, userId: 'user_deleted', sessionId: 'sess_1' });
    const resolver = vi.fn().mockRejectedValue(new AppError(403, 'account_deleted', 'Deactivated'));
    const middleware = createRequireClerkAuth(verifier, resolver);
    const { res, status, json } = makeResponse();
    await middleware(
      { header: () => 'Bearer valid.jwt.value' } as unknown as AuthRequest,
      res,
      vi.fn() as NextFunction
    );
    expect(status).toHaveBeenCalledWith(403);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.objectContaining({ code: 'account_deleted' }) })
    );
  });

  it('resolves a valid Clerk JWT into req.authContext with internal profile UUID', async () => {
    const verifier = vi.fn().mockResolvedValue({
      authenticated: true,
      userId: 'user_clerk_abc',
      sessionId: 'sess_live_99',
    });
    const resolver = vi.fn().mockResolvedValue(mockProfile);
    const middleware = createRequireClerkAuth(verifier, resolver);
    const request = { header: () => 'Bearer valid.clerk.jwt' } as unknown as AuthRequest;
    const next = vi.fn() as NextFunction;
    const { res } = makeResponse();

    await middleware(request, res, next);

    expect(resolver).toHaveBeenCalledWith('user_clerk_abc');
    expect(request.authContext).toEqual({
      clerkUserId: 'user_clerk_abc',
      profileId: '11111111-1111-4111-8111-111111111111',
      sessionId: 'sess_live_99',
    });
    expect(next).toHaveBeenCalledOnce();
  });
});
