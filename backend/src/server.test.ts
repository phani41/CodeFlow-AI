import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Express } from 'express';
import { injectApp } from './testUtils/injectApp.js';

const { mockConfig, dbMock } = vi.hoisted(() => ({
  mockConfig: {
    clerkReady: false,
    supabaseReady: false,
    webhookSecret: 'whsec_test_secret',
  },
  dbMock: {
    profiles: new Map<string, Record<string, unknown>>(),
    settings: new Map<string, Record<string, unknown>>(),
    topics: [
      {
        id: 't1',
        slug: 'variables',
        title: 'Variables and Data Types',
        description: 'Variables',
        category: 'Fundamentals',
        difficulty: 'Beginner',
        language: 'JavaScript',
        sort_order: 1,
        is_recommended_default: false,
      },
      {
        id: 't2',
        slug: 'loops',
        title: 'Loops',
        description: 'Loops',
        category: 'Control Flow',
        difficulty: 'Beginner',
        language: 'JavaScript',
        sort_order: 2,
        is_recommended_default: true,
      },
    ] as Array<Record<string, unknown>>,
    exercises: [
      {
        id: 'e1',
        topic_id: 't1',
        slug: 'ex-v1',
        title: 'Const vs Let',
        estimated_minutes: 5,
        sample_program_slug: 'sample-variables',
        sort_order: 1,
      },
      {
        id: 'e2',
        topic_id: 't2',
        slug: 'ex-l1',
        title: 'Loop Boundary',
        estimated_minutes: 7,
        sample_program_slug: 'sample-loops',
        sort_order: 1,
      },
    ] as Array<Record<string, unknown>>,
    progress: new Map<string, Record<string, unknown>>(),
    workspaceProjects: [] as Array<Record<string, unknown>>,
    workspaceFiles: [] as Array<Record<string, unknown>>,
    sessions: [] as Array<Record<string, unknown>>,
    traces: [] as Array<Record<string, unknown>>,
    snippets: [] as Array<Record<string, unknown>>,
    predictions: [] as Array<Record<string, unknown>>,
    misconceptions: [] as Array<Record<string, unknown>>,
    testRuns: [] as Array<Record<string, unknown>>,
    conversations: [] as Array<Record<string, unknown>>,
    messages: [] as Array<Record<string, unknown>>,
    aiInteractions: [] as Array<Record<string, unknown>>,
    notifications: [] as Array<Record<string, unknown>>,
    resources: [
      {
        id: 'r1',
        slug: 'loops',
        title: 'Loop Boundaries & Iterations',
        topic: 'control-flow',
        category: 'Control Flow',
        summary: 'Track loop conditions carefully.',
        explanation: 'Use < rather than <= on length.',
        example: 'for (let i = 0; i < n; i++) {}',
        common_mistake: 'Using i <= n.',
        related_slugs: ['arrays'],
      },
    ] as Array<Record<string, unknown>>,
    webhookEvents: new Set<string>(),
    nextError: null as { code?: string; message?: string } | null,
    idSeq: 1,
  },
}));

function makeUuid(n: number) {
  return `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
}

vi.mock('./config/env.js', () => ({
  env: {
    NODE_ENV: 'test',
    PORT: 4000,
    FRONTEND_ORIGIN: 'http://localhost:5173',
    AI_SERVICE_URL: 'http://127.0.0.1:8000',
    AI_SERVICE_SECRET: 'test-secret',
    AI_REQUEST_TIMEOUT_MS: 150000,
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
    WORKSPACE_SECRET_KEY: 'test-workspace-secret-key-32-bytes!!',
    SUPABASE_URL: 'https://test.supabase.co',
    SUPABASE_ANON_KEY: 'anon',
    SUPABASE_SERVICE_ROLE_KEY: 'service-role',
    DATABASE_URL: '',
    CLERK_SECRET_KEY: 'sk_test_mock',
    get CLERK_WEBHOOK_SIGNING_SECRET() {
      return mockConfig.webhookSecret;
    },
    VITE_CLERK_PUBLISHABLE_KEY: 'pk_test_mock',
  },
  clerkServerConfigured: () => mockConfig.clerkReady,
  supabaseConfigured: () => mockConfig.supabaseReady,
  validateStartupConfig: () => ({
    supabaseReady: mockConfig.supabaseReady,
    clerkReady: mockConfig.clerkReady,
    warnings: [],
  }),
}));

vi.mock('./config/clerk.js', () => ({
  buildInitials: (name: string) =>
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase() || '')
      .join('') || 'CF',
  fetchClerkUserSummary: async (clerkUserId: string) => ({
    clerkUserId,
    email: `${clerkUserId}@university.edu`,
    name: 'Synced Student',
    avatarInitials: 'SS',
    avatarUrl: null,
  }),
  getClerkClient: () => ({}),
  resetClerkClientForTests: () => {},
}));

vi.mock('./config/supabase.js', () => {
  const getCollection = (table: string): Array<Record<string, unknown>> => {
    switch (table) {
      case 'profiles':
        return [...dbMock.profiles.values()];
      case 'user_settings':
        return [...dbMock.settings.values()];
      case 'learning_topics':
        return dbMock.topics;
      case 'learning_exercises':
        return dbMock.exercises;
      case 'user_exercise_progress':
        return [...dbMock.progress.values()];
      case 'coding_sessions':
        return dbMock.sessions;
      case 'execution_traces':
        return dbMock.traces;
      case 'saved_snippets':
        return dbMock.snippets;
      case 'prediction_records':
        return dbMock.predictions;
      case 'misconceptions':
        return dbMock.misconceptions;
      case 'test_runs':
        return dbMock.testRuns;
      case 'tutor_conversations':
        return dbMock.conversations;
      case 'tutor_messages':
        return dbMock.messages;
      case 'ai_interactions':
        return dbMock.aiInteractions;
      case 'notifications':
        return dbMock.notifications;
      case 'knowledge_resources':
        return dbMock.resources;
      case 'workspace_projects':
        return dbMock.workspaceProjects;
      case 'workspace_files':
        return dbMock.workspaceFiles;
      default:
        return [];
    }
  };

  const makeQueryBuilder = (table: string) => {
    const state = {
      mode: 'select' as 'select' | 'insert' | 'update' | 'upsert' | 'delete',
      filters: [] as Array<(row: Record<string, unknown>) => boolean>,
      payload: null as Record<string, unknown> | Array<Record<string, unknown>> | null,
      conflict: '',
      orderBy: [] as Array<{ col: string; asc: boolean }>,
      limitCount: 1000,
      head: false,
      wantCount: false,
      single: false,
      maybeSingle: false,
    };

    const execute = async () => {
      if (dbMock.nextError) {
        const err = dbMock.nextError;
        dbMock.nextError = null;
        return { data: null, error: err, count: null };
      }

      const rows = getCollection(table);
      const filtered = rows.filter((r) => state.filters.every((fn) => fn(r)));

      if (state.mode === 'select') {
        const sorted = [...filtered];
        for (const ord of [...state.orderBy].reverse()) {
          sorted.sort((a, b) => {
            const av = String(a[ord.col] ?? '');
            const bv = String(b[ord.col] ?? '');
            return ord.asc ? av.localeCompare(bv) : bv.localeCompare(av);
          });
        }
        const limited = sorted.slice(0, state.limitCount);
        if (state.head && state.wantCount) {
          return { data: null, error: null, count: filtered.length };
        }
        if (state.maybeSingle) {
          return { data: limited[0] ?? null, error: null };
        }
        if (state.single) {
          if (!limited[0]) return { data: null, error: { code: 'PGRST116', message: 'Not found' } };
          return { data: limited[0], error: null };
        }
        return { data: limited, error: null, count: filtered.length };
      }

      if (state.mode === 'insert' && state.payload) {
        const now = new Date(Date.now() + dbMock.idSeq * 1000).toISOString();
        const items = Array.isArray(state.payload) ? state.payload : [state.payload];
        const insertedRows = items.map((item) => {
          const row = {
            id: makeUuid(dbMock.idSeq++),
            created_at: now,
            updated_at: now,
            started_at: now,
            completed_at: null,
            duration_ms: null,
            topic_id: null,
            project_id: null,
            runtime_version: null,
            framework: null,
            exit_code: null,
            description: '',
            visibility: 'private',
            ai_model: null,
            status: 'active',
            ai_mode: null,
            model_used: null,
            prompt_tokens: null,
            completion_tokens: null,
            total_tokens: null,
            metadata: {},
            sources: [],
            read: false,
            ...item,
          };
          if (table === 'coding_sessions') dbMock.sessions.push(row);
          else if (table === 'saved_snippets') dbMock.snippets.push(row);
          else if (table === 'test_runs') dbMock.testRuns.push(row);
          else if (table === 'tutor_conversations') dbMock.conversations.push(row);
          else if (table === 'tutor_messages') dbMock.messages.push(row);
          else if (table === 'ai_interactions') dbMock.aiInteractions.push(row);
          else if (table === 'notifications') dbMock.notifications.push(row);
          else if (table === 'workspace_projects') dbMock.workspaceProjects.push(row);
          else if (table === 'workspace_files') dbMock.workspaceFiles.push(row);
          return row;
        });
        return { data: state.single ? insertedRows[0] : insertedRows, error: null };
      }

      if (state.mode === 'upsert' && state.payload) {
        const now = new Date().toISOString();
        if (table === 'workspace_files') {
          const items = Array.isArray(state.payload) ? state.payload : [state.payload];
          const out: Array<Record<string, unknown>> = [];
          for (const item of items) {
            const idx = dbMock.workspaceFiles.findIndex(
              (f) => f.project_id === item.project_id && f.path === item.path
            );
            const row = {
              id: idx >= 0 ? dbMock.workspaceFiles[idx].id : makeUuid(dbMock.idSeq++),
              created_at: idx >= 0 ? dbMock.workspaceFiles[idx].created_at : now,
              updated_at: now,
              is_folder: false,
              content: '',
              ...item,
            };
            if (idx >= 0) dbMock.workspaceFiles[idx] = row;
            else dbMock.workspaceFiles.push(row);
            out.push(row);
          }
          return { data: state.single ? out[0] : out, error: null };
        }
        if (Array.isArray(state.payload)) {
          return { data: [], error: null };
        }
        const singlePayload = state.payload;
        if (table === 'user_settings') {
          const uid = String(singlePayload.user_id);
          const existing = dbMock.settings.get(uid);
          const merged = {
            id: makeUuid(dbMock.idSeq++),
            ui_theme: 'light',
            editor_theme: 'dark',
            editor_font_size: 14,
            default_replay_speed: 800,
            show_inline_hints: true,
            notify_streak_reminders: true,
            notify_weekly_digest: true,
            notify_misconception_alerts: true,
            notify_new_exercises: false,
            created_at: now,
            updated_at: now,
            ...existing,
            ...singlePayload,
          };
          dbMock.settings.set(uid, merged);
          return { data: state.single ? merged : [merged], error: null };
        }
        if (table === 'user_exercise_progress') {
          const key = `${singlePayload.user_id}:${singlePayload.exercise_id}`;
          const existing = dbMock.progress.get(key);
          const merged = {
            id: existing?.id ?? makeUuid(dbMock.idSeq++),
            created_at: existing?.created_at ?? now,
            updated_at: now,
            ...singlePayload,
          };
          dbMock.progress.set(key, merged);
          return { data: state.single ? merged : [merged], error: null };
        }
        if (table === 'misconceptions') {
          const idx = dbMock.misconceptions.findIndex(
            (m) => m.user_id === singlePayload.user_id && m.slug === singlePayload.slug
          );
          const row = {
            id: idx >= 0 ? dbMock.misconceptions[idx].id : makeUuid(dbMock.idSeq++),
            created_at: idx >= 0 ? dbMock.misconceptions[idx].created_at : now,
            updated_at: now,
            ...singlePayload,
          };
          if (idx >= 0) dbMock.misconceptions[idx] = row;
          else dbMock.misconceptions.push(row);
          return { data: state.single ? row : [row], error: null };
        }
      }

      if (state.mode === 'update' && state.payload) {
        const now = new Date().toISOString();
        const updated = filtered.map((row) => {
          Object.assign(row, state.payload, { updated_at: now });
          return row;
        });
        if (state.single) {
          return updated[0]
            ? { data: updated[0], error: null }
            : { data: null, error: { code: 'PGRST116', message: 'Not found' } };
        }
        return { data: updated, error: null };
      }

      if (state.mode === 'delete') {
        const idsToRemove = new Set(filtered.map((r) => r.id));
        const removeFrom = (arr: Array<Record<string, unknown>>) => {
          for (let i = arr.length - 1; i >= 0; i--) {
            if (idsToRemove.has(arr[i].id)) arr.splice(i, 1);
          }
        };
        if (table === 'coding_sessions') removeFrom(dbMock.sessions);
        else if (table === 'saved_snippets') removeFrom(dbMock.snippets);
        else if (table === 'misconceptions') removeFrom(dbMock.misconceptions);
        else if (table === 'test_runs') removeFrom(dbMock.testRuns);
        else if (table === 'tutor_conversations') removeFrom(dbMock.conversations);
        else if (table === 'notifications') removeFrom(dbMock.notifications);
        else if (table === 'workspace_projects') removeFrom(dbMock.workspaceProjects);
        else if (table === 'workspace_files') removeFrom(dbMock.workspaceFiles);
        return { data: filtered, error: null };
      }

      return { data: [], error: null };
    };

    const builder: Record<string, unknown> = {
      select: (_cols?: string, opts?: { count?: string; head?: boolean }) => {
        if (opts?.head) state.head = true;
        if (opts?.count) state.wantCount = true;
        return builder;
      },
      insert: (payload: Record<string, unknown> | Array<Record<string, unknown>>) => {
        state.mode = 'insert';
        state.payload = payload;
        return builder;
      },
      upsert: (
        payload: Record<string, unknown> | Array<Record<string, unknown>>,
        opts?: { onConflict?: string }
      ) => {
        state.mode = 'upsert';
        state.payload = payload;
        state.conflict = opts?.onConflict ?? '';
        return builder;
      },
      update: (payload: Record<string, unknown>) => {
        state.mode = 'update';
        state.payload = payload;
        return builder;
      },
      delete: () => {
        state.mode = 'delete';
        return builder;
      },
      eq: (col: string, val: unknown) => {
        state.filters.push((r) => r[col] === val);
        return builder;
      },
      in: (col: string, vals: unknown[]) => {
        state.filters.push((r) => vals.includes(r[col]));
        return builder;
      },
      like: (col: string, pattern: string) => {
        const prefix = pattern.endsWith('%') ? pattern.slice(0, -1) : pattern;
        state.filters.push((r) => String(r[col] ?? '').startsWith(prefix));
        return builder;
      },
      is: (col: string, val: unknown) => {
        state.filters.push((r) => (r[col] ?? null) === val);
        return builder;
      },
      or: (expr: string) => {
        // Parse keyset pagination `created_at.lt.<ts>,and(created_at.eq.<ts>,id.lt.<id>)`
        const parts = expr.split(',and(');
        if (parts.length === 2) {
          const [colOpVal] = parts;
          const [col, op, tsVal] = colOpVal.split('.');
          const idMatch = /id\.(lt|gt)\.([^)]+)\)/.exec(parts[1]);
          if (idMatch) {
            const [, , idVal] = idMatch;
            state.filters.push((r) => {
              const rTs = String(r[col] ?? '');
              const rId = String(r.id ?? '');
              if (op === 'lt') return rTs < tsVal || (rTs === tsVal && rId < idVal);
              return rTs > tsVal || (rTs === tsVal && rId > idVal);
            });
          }
        }
        return builder;
      },
      order: (col: string, opts?: { ascending?: boolean }) => {
        state.orderBy.push({ col, asc: opts?.ascending ?? true });
        return builder;
      },
      limit: (n: number) => {
        state.limitCount = n;
        return builder;
      },
      single: () => {
        state.single = true;
        return execute();
      },
      maybeSingle: () => {
        state.maybeSingle = true;
        return execute();
      },
      then: (resolve: (v: unknown) => void, reject: (e: unknown) => void) =>
        execute().then(resolve, reject),
    };
    return builder;
  };

  return {
    verifySupabaseConnection: async () => ({ ok: mockConfig.supabaseReady }),
    getSupabaseClient: () => ({
      from: (table: string) => makeQueryBuilder(table),
      rpc: async (name: string, args: Record<string, unknown>) => {
        if (name === 'rpc_sync_clerk_user') {
          const eventId = args.p_event_id as string | undefined;
          if (eventId) {
            if (dbMock.webhookEvents.has(eventId)) {
              return { data: { duplicate: true, clerk_user_id: args.p_clerk_user_id }, error: null };
            }
            dbMock.webhookEvents.add(eventId);
          }
          const clerkId = String(args.p_clerk_user_id);
          const existing = dbMock.profiles.get(clerkId);
          const now = new Date().toISOString();
          const profile = existing
            ? { ...existing, deleted_at: null, email: String(args.p_email || existing.email), updated_at: now }
            : {
                id: makeUuid(dbMock.idSeq++),
                clerk_user_id: clerkId,
                email: String(args.p_email || `${clerkId}@clerk.local`),
                name: String(args.p_name || 'Student'),
                avatar_initials: String(args.p_avatar_initials || 'CF'),
                avatar_url: (args.p_avatar_url as string | null) ?? null,
                bio: '',
                experience: 'Beginner',
                preferred_language: 'JavaScript',
                learning_goals: [],
                topics_of_interest: [],
                onboarding_complete: false,
                joined_at: now,
                deleted_at: null,
                created_at: now,
                updated_at: now,
              };
          dbMock.profiles.set(clerkId, profile);
          return { data: { duplicate: false, profile }, error: null };
        }

        if (name === 'rpc_handle_clerk_user_deleted') {
          const eventId = args.p_event_id as string | undefined;
          if (eventId) {
            if (dbMock.webhookEvents.has(eventId)) {
              return { data: { duplicate: true, deleted: false }, error: null };
            }
            dbMock.webhookEvents.add(eventId);
          }
          const prof = dbMock.profiles.get(String(args.p_clerk_user_id));
          if (prof) {
            prof.deleted_at = new Date().toISOString();
            return { data: { duplicate: false, deleted: true }, error: null };
          }
          return { data: { duplicate: false, deleted: false }, error: null };
        }

        if (name === 'rpc_record_prediction_bundle') {
          const now = new Date().toISOString();
          const session: Record<string, unknown> = {
            id: makeUuid(dbMock.idSeq++),
            user_id: args.p_user_id,
            clerk_user_id: args.p_clerk_user_id,
            title: args.p_title,
            kind: 'Prediction',
            language: args.p_language ?? 'JavaScript',
            code: args.p_code,
            input: [],
            output: args.p_actual_output,
            error_message: args.p_error_message ?? null,
            execution_status: args.p_error_message ? 'Runtime Error' : 'Completed',
            prediction_result: args.p_correct ? 'Correct' : 'Incorrect',
            metadata: {},
            topic_id: null,
            started_at: now,
            completed_at: now,
            duration_ms: null,
            created_at: now,
            updated_at: now,
          };
          dbMock.sessions.push(session);
          const trace = {
            id: makeUuid(dbMock.idSeq++),
            user_id: args.p_user_id,
            clerk_user_id: args.p_clerk_user_id,
            session_id: session.id,
            title: args.p_title,
            language: args.p_language ?? 'JavaScript',
            code: args.p_code,
            steps: args.p_steps ?? [],
            truncated: Boolean(args.p_truncated),
            created_at: now,
            updated_at: now,
          };
          dbMock.traces.push(trace);
          session.metadata = { traceId: trace.id };
          const prediction = {
            id: makeUuid(dbMock.idSeq++),
            user_id: args.p_user_id,
            clerk_user_id: args.p_clerk_user_id,
            session_id: session.id,
            trace_id: trace.id,
            challenge_slug: args.p_challenge_slug,
            title: args.p_title,
            code: args.p_code,
            user_prediction: args.p_user_prediction,
            actual_output: args.p_actual_output,
            correct: args.p_correct,
            concept: args.p_concept,
            explanation: args.p_explanation,
            created_at: now,
          };
          dbMock.predictions.push(prediction);
          return { data: { session, trace, prediction }, error: null };
        }

        return { data: null, error: null };
      },
    }),
  };
});

import { createApp, type CreateAppOptions } from './app.js';
import { createRequireClerkAuth } from './middleware/clerkAuth.js';
import { resolveOrSyncProfile } from './services/profile.service.js';

describe('Express Clerk + Supabase API suite', () => {
  let app: Express;

  const request = (url: string, init?: { method?: string; headers?: Record<string, string>; body?: string }) =>
    injectApp(app, url, init);

  const webhookVerifierMock = vi.fn(async (req: { header: (h: string) => string | undefined; body: Buffer }) => {
    if (req.header('svix-signature') !== 'valid_sig') {
      throw new Error('Bad Svix signature');
    }
    return JSON.parse(req.body.toString('utf8'));
  });

  const authVerifierMock = vi.fn(async (req: { header: (h: string) => string | undefined }) => {
    const token = req.header('authorization')?.slice(7);
    if (token === 'valid_alice') return { authenticated: true, userId: 'user_alice', sessionId: 'sess_alice' };
    if (token === 'valid_bob') return { authenticated: true, userId: 'user_bob', sessionId: 'sess_bob' };
    if (token === 'expired') return { authenticated: false, userId: null, reason: 'token-expired' };
    return { authenticated: false, userId: null, reason: 'token-invalid' };
  });

  beforeAll(async () => {
    app = createApp({
      authMiddleware: createRequireClerkAuth(authVerifierMock, resolveOrSyncProfile),
      webhookVerifier: webhookVerifierMock as unknown as NonNullable<CreateAppOptions['webhookVerifier']>,
    });
  });

  beforeEach(() => {
    mockConfig.clerkReady = true;
    mockConfig.supabaseReady = true;
    dbMock.nextError = null;
  });

  it('exposes health & OpenAPI specs cleanly', async () => {
    const healthRes = await request('/health?checkDb=true');
    expect(healthRes.status).toBe(200);
    expect(await healthRes.json()).toMatchObject({
      status: 'ok',
      auth: 'clerk',
      database: 'supabase',
      dbConnected: true,
      execution: {
        provider: 'none',
        providerAvailable: false,
        providerConfigured: false,
        browserPreview: ['html', 'css', 'markdown'],
      },
    });

    const docsRes = await request('/api-docs');
    const docs = (await docsRes.json()) as { paths: Record<string, unknown> };
    expect(docsRes.status).toBe(200);
    expect(docs.paths).toHaveProperty('/api/webhooks/clerk');
    expect(docs.paths).toHaveProperty('/api/execute/instrument');
    expect(docs.paths).toHaveProperty('/api/settings');
    expect(docs.paths).toHaveProperty('/api/learning-topics');
    expect(docs.paths).toHaveProperty('/api/snippets');
    expect(docs.paths).toHaveProperty('/api/notifications');
  });

  it('auto-syncs a Clerk user on valid JWT and persists profile + settings', async () => {
    const res = await request('/api/profile', {
      headers: { authorization: 'Bearer valid_alice' },
    });
    expect(res.status).toBe(200);
    const profile = (await res.json()) as { clerkUserId: string; name: string };
    expect(profile.clerkUserId).toBe('user_alice');
    expect(profile.name).toBe('Synced Student');

    const updateRes = await request('/api/profile', {
      method: 'PATCH',
      headers: { authorization: 'Bearer valid_alice', 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Alice Patel', experience: 'Advanced', onboardingComplete: true }),
    });
    expect(updateRes.status).toBe(200);
    expect(await updateRes.json()).toMatchObject({ name: 'Alice Patel', experience: 'Advanced', onboardingComplete: true });

    const settingsRes = await request('/api/settings', {
      method: 'PATCH',
      headers: { authorization: 'Bearer valid_alice', 'content-type': 'application/json' },
      body: JSON.stringify({ editorTheme: 'midnight', editorFontSize: 16, notifications: { newExercises: true } }),
    });
    expect(settingsRes.status).toBe(200);
    expect(await settingsRes.json()).toMatchObject({
      editorTheme: 'midnight',
      editorFontSize: 16,
      notifications: { newExercises: true },
    });
  });

  it('rejects unknown fields, invalid Zod input, expired tokens, and unauthenticated requests', async () => {
    const noToken = await request('/api/profile');
    expect(noToken.status).toBe(401);

    const expired = await request('/api/profile', { headers: { authorization: 'Bearer expired' } });
    expect(expired.status).toBe(401);
    expect(((await expired.json()) as { error: { code: string } }).error.code).toBe('token_expired');

    const forgedField = await request('/api/profile', {
      method: 'PATCH',
      headers: { authorization: 'Bearer valid_alice', 'content-type': 'application/json' },
      body: JSON.stringify({ clerkUserId: 'forged', name: 'Bad' }),
    });
    expect(forgedField.status).toBe(400);
    expect(((await forgedField.json()) as { error: { code: string } }).error.code).toBe('validation');
  });

  it('supports coding sessions CRUD, keyset cursor pagination, snippets, predictions, misconceptions, tests, conversations, and notifications', async () => {
    for (let i = 1; i <= 3; i++) {
      const sRes = await request('/api/sessions', {
        method: 'POST',
        headers: { authorization: 'Bearer valid_alice', 'content-type': 'application/json' },
        body: JSON.stringify({ title: `Session ${i}`, kind: 'Playground', code: `console.log(${i})` }),
      });
      expect(sRes.status).toBe(201);
    }

    const page1Res = await request('/api/sessions?limit=2', {
      headers: { authorization: 'Bearer valid_alice' },
    });
    const page1 = (await page1Res.json()) as { items: Array<{ title: string }>; nextCursor: string | null; hasMore: boolean };
    expect(page1Res.status).toBe(200);
    expect(page1.items).toHaveLength(2);
    expect(page1.hasMore).toBe(true);
    expect(page1.nextCursor).toBeTruthy();

    const page2Res = await request(`/api/sessions?limit=2&cursor=${encodeURIComponent(page1.nextCursor!)}`, {
      headers: { authorization: 'Bearer valid_alice' },
    });
    const page2 = (await page2Res.json()) as { items: Array<{ title: string }>; hasMore: boolean };
    expect(page2Res.status).toBe(200);
    expect(page2.items).toHaveLength(1);
    expect(page2.hasMore).toBe(false);

    const exRes = await request('/api/learning-topics/exercises/ex-v1/progress', {
      method: 'PATCH',
      headers: { authorization: 'Bearer valid_alice', 'content-type': 'application/json' },
      body: JSON.stringify({ completed: true }),
    });
    expect(exRes.status).toBe(200);

    const topicsRes = await request('/api/learning-topics', {
      headers: { authorization: 'Bearer valid_alice' },
    });
    const topicsJson = (await topicsRes.json()) as { items: Array<{ slug: string; progress: number }> };
    expect(topicsJson.items.find((t) => t.slug === 'variables')?.progress).toBe(100);

    const resourcesRes = await request('/api/resources?q=loop', {
      headers: { authorization: 'Bearer valid_alice' },
    });
    expect(resourcesRes.status).toBe(200);
    expect(((await resourcesRes.json()) as { items: unknown[] }).items).toHaveLength(1);

    const draftRes = await request('/api/snippets/draft', {
      method: 'PUT',
      headers: { authorization: 'Bearer valid_alice', 'content-type': 'application/json' },
      body: JSON.stringify({ code: 'let a = 5;' }),
    });
    expect(draftRes.status).toBe(200);

    const predRes = await request('/api/predictions', {
      method: 'POST',
      headers: { authorization: 'Bearer valid_alice', 'content-type': 'application/json' },
      body: JSON.stringify({
        challengeSlug: 'pred-1',
        title: 'Simple Log',
        code: 'console.log(10)',
        userPrediction: '10',
        actualOutput: '10',
      }),
    });
    expect(predRes.status).toBe(201);
    expect(await predRes.json()).toMatchObject({ correct: true });

    const misRes = await request('/api/misconceptions', {
      method: 'POST',
      headers: { authorization: 'Bearer valid_alice', 'content-type': 'application/json' },
      body: JSON.stringify({
        slug: 'mis-loop-offbyone',
        title: 'Loop <= boundary',
        category: 'loops',
        description: 'Inclusive check adds extra iteration',
        severity: 'High',
      }),
    });
    expect(misRes.status).toBe(201);

    const testRes = await request('/api/tests', {
      method: 'POST',
      headers: { authorization: 'Bearer valid_alice', 'content-type': 'application/json' },
      body: JSON.stringify({
        title: 'Boundary Suite',
        code: 'function f(n){return n*2;}',
        cases: [{ id: 'c1', category: 'normal', label: 'n=3', input: '3', expectedOutput: '6', status: 'pass', rationale: 'doubled' }],
      }),
    });
    expect(testRes.status).toBe(201);

    const convRes = await request('/api/conversations', {
      method: 'POST',
      headers: { authorization: 'Bearer valid_alice', 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'Loop Help', attachedCode: 'for(;;){}' }),
    });
    expect(convRes.status).toBe(201);
    const conv = (await convRes.json()) as { id: string };
    const msgRes = await request(`/api/conversations/${conv.id}/messages`, {
      method: 'POST',
      headers: { authorization: 'Bearer valid_alice', 'content-type': 'application/json' },
      body: JSON.stringify({ content: 'Why infinite?' }),
    });
    expect(msgRes.status).toBe(201);

    const notifRes = await request('/api/notifications', {
      method: 'POST',
      headers: { authorization: 'Bearer valid_alice', 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'Streak', description: '5 days!', kind: 'achievement' }),
    });
    expect(notifRes.status).toBe(201);
    const readAllRes = await request('/api/notifications/read-all', {
      method: 'POST',
      headers: { authorization: 'Bearer valid_alice' },
    });
    expect(await readAllRes.json()).toMatchObject({ updatedCount: 1 });
  });

  it('maps database constraint errors cleanly without leaking internal SQL details', async () => {
    dbMock.nextError = { code: '23505', message: 'duplicate key value violates unique constraint' };
    const conflictRes = await request('/api/snippets', {
      method: 'POST',
      headers: { authorization: 'Bearer valid_alice', 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'Dup', code: 'const x = 1;' }),
    });
    expect(conflictRes.status).toBe(409);
    expect(((await conflictRes.json()) as { error: { code: string } }).error.code).toBe('conflict');
  });

  it('verifies Clerk webhook signatures, updates profiles, soft-deletes users, and handles duplicates idempotently', async () => {
    const badSig = await request('/api/webhooks/clerk', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'svix-signature': 'tampered' },
      body: JSON.stringify({ type: 'user.created', data: { id: 'user_hook_1' } }),
    });
    expect(badSig.status).toBe(400);

    const created = await request('/api/webhooks/clerk', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'svix-signature': 'valid_sig', 'svix-id': 'evt_1' },
      body: JSON.stringify({
        type: 'user.created',
        data: {
          id: 'user_hook_1',
          first_name: 'Neha',
          last_name: 'Rao',
          email_addresses: [{ id: 'em1', email_address: 'neha@uni.edu' }],
          primary_email_address_id: 'em1',
        },
      }),
    });
    expect(created.status).toBe(200);
    expect(await created.json()).toMatchObject({ received: true, duplicate: false, clerkUserId: 'user_hook_1' });

    const duplicate = await request('/api/webhooks/clerk', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'svix-signature': 'valid_sig', 'svix-id': 'evt_1' },
      body: JSON.stringify({
        type: 'user.created',
        data: { id: 'user_hook_1' },
      }),
    });
    expect(duplicate.status).toBe(200);
    expect(await duplicate.json()).toMatchObject({ received: true, duplicate: true });

    const updated = await request('/api/webhooks/clerk', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'svix-signature': 'valid_sig', 'svix-id': 'evt_2' },
      body: JSON.stringify({
        type: 'user.updated',
        data: {
          id: 'user_hook_1',
          first_name: 'Neha',
          last_name: 'Sharma',
          email_addresses: [{ id: 'em1', email_address: 'neha.sharma@uni.edu' }],
          primary_email_address_id: 'em1',
        },
      }),
    });
    expect(updated.status).toBe(200);
    expect(dbMock.profiles.get('user_hook_1')).toMatchObject({ name: 'Neha Sharma' });

    const emptyProgressRes = await request('/api/progress', {
      headers: { authorization: 'Bearer valid_bob' },
    });
    expect(emptyProgressRes.status).toBe(200);
    expect(await emptyProgressRes.json()).toMatchObject({
      totalSessions: 0,
      completedExercises: 0,
      totalPredictions: 0,
      predictionAccuracy: 0,
      activeMisconceptions: 0,
      streakDays: 0,
      weeklyActivity: [],
      monthlyActivity: [],
      accuracyTrend: [],
      topicMastery: [],
      mistakeTrend: [],
      strongConcepts: [],
      improvementConcepts: [],
    });

    const deleted = await request('/api/webhooks/clerk', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'svix-signature': 'valid_sig', 'svix-id': 'evt_3' },
      body: JSON.stringify({ type: 'user.deleted', data: { id: 'user_hook_1' } }),
    });
    expect(deleted.status).toBe(200);
    expect(await deleted.json()).toMatchObject({ received: true, deleted: true });
    expect(dbMock.profiles.get('user_hook_1')?.deleted_at).toBeTruthy();
  });

  it('persists schema-enrichment fields and links prediction trace metadata', async () => {
    const topicsRes = await request('/api/learning-topics', {
      headers: { authorization: 'Bearer valid_alice' },
    });
    expect(topicsRes.status).toBe(200);
    const topicsBody = (await topicsRes.json()) as {
      items: Array<{ slug: string; category: string; language: string }>;
    };
    expect(topicsBody.items[0]).toMatchObject({
      slug: 'variables',
      category: 'Fundamentals',
      language: 'JavaScript',
    });

    const settingsRes = await request('/api/settings', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', authorization: 'Bearer valid_alice' },
      body: JSON.stringify({ uiTheme: 'dark' }),
    });
    expect(settingsRes.status).toBe(200);
    expect(await settingsRes.json()).toMatchObject({ uiTheme: 'dark' });

    const snippetRes = await request('/api/snippets', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer valid_alice' },
      body: JSON.stringify({
        title: 'Shared Loop',
        code: 'for (let i = 0; i < 3; i++) console.log(i);',
        description: 'Prints 0 to 2',
        visibility: 'unlisted',
      }),
    });
    expect(snippetRes.status).toBe(201);
    expect(await snippetRes.json()).toMatchObject({
      title: 'Shared Loop',
      description: 'Prints 0 to 2',
      visibility: 'unlisted',
    });

    const predRes = await request('/api/predictions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer valid_alice' },
      body: JSON.stringify({
        challengeSlug: 'sum-check',
        title: 'Sum Check',
        code: 'const s = 1 + 2;\nconsole.log(s);',
        userPrediction: '3',
        actualOutput: '3',
      }),
    });
    expect(predRes.status).toBe(201);
    const predBody = (await predRes.json()) as {
      id: string;
      sessionId: string | null;
      traceId: string | null;
    };
    expect(predBody.sessionId).toBeTruthy();
    expect(predBody.traceId).toBeTruthy();

    const sessRes = await request(`/api/sessions/${predBody.sessionId}`, {
      headers: { authorization: 'Bearer valid_alice' },
    });
    expect(sessRes.status).toBe(200);
    const sessBody = (await sessRes.json()) as { metadata: Record<string, unknown> };
    expect(sessBody.metadata).toMatchObject({ traceId: predBody.traceId });
  });

  it('supports universal multi-language runtimes, project/file CRUD, ownership isolation, secret masking, and multi-language snippets', async () => {
    const instrumentOk = await request('/api/execute/instrument', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer valid_alice' },
      body: JSON.stringify({ code: 'let x = 1; console.log(x);' }),
    });
    expect(instrumentOk.status).toBe(200);
    expect(await instrumentOk.json()).toMatchObject({
      instrumentedCode: expect.stringContaining('__trace.set'),
      concepts: expect.arrayContaining(['variables']),
    });

    const instrumentBad = await request('/api/execute/instrument', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer valid_alice' },
      body: JSON.stringify({ code: 'import fs from "node:fs";' }),
    });
    expect(instrumentBad.status).toBe(400);

    const serverExecUnavail = await request('/api/execute', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer valid_alice' },
      body: JSON.stringify({ code: 'console.log(1);', language: 'JavaScript' }),
    });
    expect(serverExecUnavail.status).toBe(503);
    expect(await serverExecUnavail.json()).toMatchObject({
      error: { code: 'execution_provider_unavailable' },
    });

    const runtimesRes = await request('/api/runtimes', {
      headers: { authorization: 'Bearer valid_alice' },
    });
    expect(runtimesRes.status).toBe(200);
    const runtimes = (await runtimesRes.json()) as {
      externalProviderConfigured: boolean;
      externalProviderAvailable: boolean;
      providerId: string;
      browserLanguages: string[];
      languages: Array<{ id: string; available?: boolean }>;
      frameworks: Array<{ id: string }>;
    };
    expect(runtimes.externalProviderAvailable).toBe(false);
    expect(runtimes.providerId).toBe('none');
    expect(runtimes.browserLanguages).toEqual(expect.arrayContaining(['html', 'css', 'markdown']));
    expect(runtimes.languages.find((l) => l.id === 'javascript')?.available).toBe(false);
    expect(runtimes.languages.find((l) => l.id === 'python')?.available).toBe(false);
    expect(runtimes.languages.find((l) => l.id === 'html')?.available).toBe(true);
    expect(runtimes.languages.length).toBeGreaterThanOrEqual(20);
    expect(runtimes.frameworks.length).toBeGreaterThanOrEqual(10);

    const createProjRes = await request('/api/workspaces', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer valid_alice' },
      body: JSON.stringify({
        name: 'Polyglot App',
        language: 'python',
        runtimeVersion: '3.12',
        entryFile: 'main.py',
        envVars: [{ key: 'API_TOKEN', value: 'alice-secret-value-123', isSecret: true }],
      }),
    });
    expect(createProjRes.status).toBe(201);
    const project = (await createProjRes.json()) as {
      id: string;
      envVars: Array<{ key: string; value: string; isSecret: boolean }>;
      files: Array<{ id: string; path: string }>;
    };
    expect(project.envVars[0]).toMatchObject({ key: 'API_TOKEN', isSecret: true, value: '••••••••' });
    expect(project.files[0].path).toBe('main.py');

    // Bob cannot read or mutate Alice's workspace
    const bobGet = await request(`/api/workspaces/${project.id}`, {
      headers: { authorization: 'Bearer valid_bob' },
    });
    expect(bobGet.status).toBe(403);

    const createFileRes = await request(`/api/workspaces/${project.id}/files`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer valid_alice' },
      body: JSON.stringify({ path: 'utils/math.py', isFolder: false, content: 'def add(a, b): return a + b' }),
    });
    expect(createFileRes.status).toBe(201);

    const depRes = await request(`/api/workspaces/${project.id}/dependencies`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer valid_alice' },
      body: JSON.stringify({ packageName: 'pydantic', version: '2.9.0', manager: 'pip', installViaProvider: false }),
    });
    expect(depRes.status).toBe(200);

    // Multi-language snippet bookmark
    const rustSnippet = await request('/api/snippets', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer valid_alice' },
      body: JSON.stringify({
        title: 'Rust Main',
        filename: 'main.rs',
        language: 'rust',
        code: 'fn main() { println!("ok"); }',
      }),
    });
    expect(rustSnippet.status).toBe(201);
    expect(await rustSnippet.json()).toMatchObject({ language: 'Rust' });

    // Workspace execution reports clear unavailable state when no external provider is configured (never fakes output)
    const execRes = await request(`/api/workspaces/${project.id}/execute`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer valid_alice' },
      body: JSON.stringify({ stdin: '' }),
    });
    expect(execRes.status).toBe(200);
    const execBody = (await execRes.json()) as {
      executionMode: string;
      status: string;
      executionAvailable: boolean;
      unavailableReason?: string;
    };
    expect(execBody.executionAvailable).toBe(false);
    expect(execBody.status).toBe('unavailable');
    expect(execBody.unavailableReason).toMatch(/no (Judge0 \/ )?external execution provider/i);

    // Browser-preview languages return preview_ready without requiring an external provider
    const htmlPreviewRes = await request(`/api/workspaces/${project.id}/execute`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer valid_alice' },
      body: JSON.stringify({ language: 'html', stdin: '' }),
    });
    expect(htmlPreviewRes.status).toBe(200);
    expect(await htmlPreviewRes.json()).toMatchObject({
      ok: true,
      executionAvailable: true,
      executionMode: 'browser-preview',
      status: 'preview_ready',
    });
  });

  it('proxies AI requests with x-service-key, persists metadata, and surfaces timeout/unavailable errors cleanly', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch');

    // Health distinguishes backend/AI service availability vs model availability
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          status: 'ok',
          configValid: true,
          llm: { provider: 'ollama', model: 'llama3.2:3b', modelAvailable: false, error: 'Model missing' },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    );
    const healthRes = await request('/health?checkAi=true');
    expect(healthRes.status).toBe(200);
    expect(await healthRes.json()).toMatchObject({
      status: 'ok',
      aiServiceAvailable: true,
      aiModelAvailable: false,
      aiProvider: 'ollama',
      aiModel: 'llama3.2:3b',
      aiError: 'Model missing',
    });

    // Successful LangGraph + Ollama invocation through authenticated backend proxy
    fetchMock.mockImplementationOnce(async (_url, init) => {
      const headers = (init?.headers ?? {}) as Record<string, string>;
      expect(headers['x-service-key']).toBe('test-secret');
      return new Response(
        JSON.stringify({
          mode: 'llm',
          model_used: 'llama3.2:3b',
          explanation: 'Recursion decreases n until base case.',
          confidence: 0.9,
          agents_invoked: ['code_analysis'],
          sources: [],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    });
    const okRes = await request('/api/ai/code-analysis', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer valid_alice' },
      body: JSON.stringify({ code: 'def f(n): return n', language: 'Python' }),
    });
    expect(okRes.status).toBe(200);
    expect(await okRes.json()).toMatchObject({ mode: 'llm', model_used: 'llama3.2:3b' });
    expect(dbMock.aiInteractions[0]).toMatchObject({
      status: 'completed',
      ai_mode: 'llm',
      model_used: 'llama3.2:3b',
    });

    // Propagates 503 when model is unavailable
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ detail: 'Model llama3.2:3b unavailable' }), {
        status: 503,
        headers: { 'content-type': 'application/json' },
      })
    );
    const unavailRes = await request('/api/ai/code-analysis', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer valid_alice' },
      body: JSON.stringify({ code: 'def f(n): return n', language: 'Python' }),
    });
    expect(unavailRes.status).toBe(503);
    expect(await unavailRes.json()).toMatchObject({ error: { code: 'ai_model_unavailable' } });

    // Propagates 504 on timeout
    const timeoutErr = Object.assign(new Error('The operation was aborted due to timeout'), { name: 'TimeoutError' });
    fetchMock.mockRejectedValueOnce(timeoutErr);
    const timeoutRes = await request('/api/ai/code-analysis', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer valid_alice' },
      body: JSON.stringify({ code: 'def f(n): return n', language: 'Python' }),
    });
    expect(timeoutRes.status).toBe(504);
    expect(await timeoutRes.json()).toMatchObject({ error: { code: 'ai_timeout' } });

    fetchMock.mockRestore();
  });
});
