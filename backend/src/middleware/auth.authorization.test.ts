import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Express, NextFunction, Response } from 'express';
import { injectApp } from '../testUtils/injectApp.js';
import type { AuthRequest } from '../types.js';

const { state } = vi.hoisted(() => ({
  state: {
    activeProfileId: '11111111-1111-4111-8111-111111111111',
    activeClerkUserId: 'user_alice',
    rows: new Map<string, Record<string, unknown>>(),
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
  clerkServerConfigured: () => true,
  supabaseConfigured: () => true,
  validateStartupConfig: () => ({ supabaseReady: true, clerkReady: true, warnings: [] }),
}));

vi.mock('../config/supabase.js', () => ({
  verifySupabaseConnection: async () => ({ ok: true }),
  getSupabaseClient: () => ({
    from: (table: string) => {
      const filters: Array<[string, unknown]> = [];
      const builder = {
        select: () => builder,
        eq: (col: string, val: unknown) => {
          filters.push([col, val]);
          return builder;
        },
        maybeSingle: async () => {
          const idFilter = filters.find(([col]) => col === 'id')?.[1];
          if (typeof idFilter === 'string') {
            const found = state.rows.get(`${table}:${idFilter}`) ?? null;
            return { data: found, error: null };
          }
          return { data: null, error: null };
        },
      };
      return builder;
    },
  }),
}));

import { createApp } from '../app.js';
import { createRequireClerkAuth } from './clerkAuth.js';
import type { ProfileDto } from '../services/profile.service.js';

describe('Clerk identity scoping & cross-user authorization rejection', () => {
  let app: Express;
  const aliceId = '11111111-1111-4111-8111-111111111111';
  const bobId = '22222222-2222-4222-8222-222222222222';
  const bobsSessionId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const bobsTraceId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const bobsConvId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  const bobsSnippetId = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
  const bobsMisconceptionId = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
  const bobsNotificationId = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
  const bobsTestRunId = '99999999-9999-4999-8999-999999999999';

  beforeEach(async () => {
    state.activeProfileId = aliceId;
    state.activeClerkUserId = 'user_alice';
    state.rows.clear();

    state.rows.set(`coding_sessions:${bobsSessionId}`, {
      id: bobsSessionId,
      user_id: bobId,
      clerk_user_id: 'user_bob',
      title: "Bob's private session",
      kind: 'Playground',
      language: 'JavaScript',
      code: 'console.log(42)',
      input: [],
      execution_status: 'Completed',
      metadata: {},
      created_at: '2026-12-27T00:00:00.000Z',
      updated_at: '2026-12-27T00:00:00.000Z',
    });
    state.rows.set(`execution_traces:${bobsTraceId}`, {
      id: bobsTraceId,
      user_id: bobId,
      clerk_user_id: 'user_bob',
      session_id: bobsSessionId,
      title: 'Private trace',
      language: 'JavaScript',
      code: 'let x = 1;',
      steps: [],
      truncated: false,
      created_at: '2026-12-27T00:00:00.000Z',
    });
    state.rows.set(`tutor_conversations:${bobsConvId}`, {
      id: bobsConvId,
      user_id: bobId,
      clerk_user_id: 'user_bob',
      title: 'Private chat',
      attached_code: '',
      created_at: '2026-12-27T00:00:00.000Z',
      updated_at: '2026-12-27T00:00:00.000Z',
    });
    state.rows.set(`saved_snippets:${bobsSnippetId}`, {
      id: bobsSnippetId,
      user_id: bobId,
      clerk_user_id: 'user_bob',
      title: 'Private snippet',
      filename: 'secret.js',
      language: 'JavaScript',
      code: 'const secret = 1;',
      default_input: '[]',
      is_draft: false,
      created_at: '2026-12-27T00:00:00.000Z',
      updated_at: '2026-12-27T00:00:00.000Z',
    });
    state.rows.set(`misconceptions:${bobsMisconceptionId}`, {
      id: bobsMisconceptionId,
      user_id: bobId,
      clerk_user_id: 'user_bob',
      slug: 'mis-loops',
      title: 'Loop mistake',
      category: 'loops',
      description: 'Desc',
      severity: 'Low',
      frequency: 1,
      status: 'Needs Review',
      evidence: [],
      recommended_exercises: [],
      created_at: '2026-12-27T00:00:00.000Z',
      updated_at: '2026-12-27T00:00:00.000Z',
    });
    state.rows.set(`notifications:${bobsNotificationId}`, {
      id: bobsNotificationId,
      user_id: bobId,
      clerk_user_id: 'user_bob',
      title: 'Private notification',
      description: 'Hidden',
      kind: 'insight',
      link: '/dashboard',
      read: false,
      created_at: '2026-12-27T00:00:00.000Z',
      updated_at: '2026-12-27T00:00:00.000Z',
    });
    state.rows.set(`test_runs:${bobsTestRunId}`, {
      id: bobsTestRunId,
      user_id: bobId,
      clerk_user_id: 'user_bob',
      title: 'Private tests',
      code: 'const x = 1;',
      cases: [],
      passed_count: 0,
      failed_count: 0,
      created_at: '2026-12-27T00:00:00.000Z',
      updated_at: '2026-12-27T00:00:00.000Z',
    });

    if (!app) {
      const authMiddleware = (req: AuthRequest, res: Response, next: NextFunction) => {
        req.authContext = {
          clerkUserId: state.activeClerkUserId,
          profileId: state.activeProfileId,
          sessionId: 'sess_authz_test',
        };
        next();
      };
      app = createApp({ authMiddleware });
    }
  });

  it('ignores caller-supplied user_id/uid in query and verifies Clerk JWT identity', async () => {
    const middleware = createRequireClerkAuth(
      async () => ({ authenticated: true, userId: 'user_verified_token', sessionId: 's1' }),
      async (clerkId) =>
        ({
          id: aliceId,
          clerkUserId: clerkId,
        }) as ProfileDto
    );
    const req = {
      header: () => 'Bearer valid-token',
      query: { uid: 'user_attacker', user_id: bobId },
      body: { userId: bobId, user_id: bobId },
    } as unknown as AuthRequest;
    const next = vi.fn() as NextFunction;
    await middleware(req, {} as Response, next);
    expect(req.authContext?.clerkUserId).toBe('user_verified_token');
    expect(req.authContext?.profileId).toBe(aliceId);
    expect(next).toHaveBeenCalledOnce();
  });

  it('rejects cross-user reads, updates, and deletes with 403 Forbidden across user-owned tables', async () => {
    const checks: Array<[string, string, unknown?]> = [
      ['GET', `/api/sessions/${bobsSessionId}`],
      ['DELETE', `/api/sessions/${bobsSessionId}`],
      ['GET', `/api/traces/${bobsTraceId}`],
      ['PATCH', `/api/snippets/${bobsSnippetId}`, { title: 'Hacked' }],
      ['DELETE', `/api/snippets/${bobsSnippetId}`],
      ['GET', `/api/conversations/${bobsConvId}`],
      ['DELETE', `/api/conversations/${bobsConvId}`],
      ['POST', `/api/conversations/${bobsConvId}/messages`, { content: 'Injected' }],
      ['PATCH', `/api/misconceptions/${bobsMisconceptionId}`, { status: 'Resolved' }],
      ['DELETE', `/api/misconceptions/${bobsMisconceptionId}`],
      ['PATCH', `/api/notifications/${bobsNotificationId}`, { read: true }],
      ['DELETE', `/api/notifications/${bobsNotificationId}`],
      ['DELETE', `/api/tests/${bobsTestRunId}`],
    ];

    for (const [method, path, body] of checks) {
      const res = await injectApp(app, path, {
        method,
        headers: { 'content-type': 'application/json' },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      expect(res.status, `${method} ${path}`).toBe(403);
      const json = (await res.json()) as { error: { code: string } };
      expect(json.error.code).toBe('forbidden');
    }
  });
});
