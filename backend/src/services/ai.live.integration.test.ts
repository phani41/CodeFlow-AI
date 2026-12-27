import { describe, expect, it, vi } from 'vitest';
import type { ProfileDto } from '../services/profile.service.js';

const { recordedInteractions } = vi.hoisted(() => ({
  recordedInteractions: [] as Array<Record<string, unknown>>,
}));

vi.mock('../config/supabase.js', () => ({
  getSupabaseClient: () => ({
    from: (table: string) => ({
      insert: async (row: Record<string, unknown>) => {
        if (table === 'ai_interactions') {
          recordedInteractions.push(row);
        }
        return { data: [row], error: null };
      },
    }),
  }),
  verifySupabaseConnection: async () => ({ ok: true }),
  resetSupabaseClientForTests: () => {},
}));

import { createApp } from '../app.js';
import { createRequireClerkAuth } from '../middleware/clerkAuth.js';
import { injectApp } from '../testUtils/injectApp.js';

const liveAiTest = process.env.RUN_LIVE_AI === '1' ? it : it.skip;

describe('live Express -> FastAPI -> LangGraph -> Ollama integration', () => {
  liveAiTest(
    'enforces auth, forwards AI requests to FastAPI/Ollama, and distinguishes service vs model health',
    async () => {
      const profileStub: ProfileDto = {
        id: '00000000-0000-4000-8000-000000000001',
        clerkUserId: 'user_live_verify',
        name: 'Verify Learner',
        email: 'verify@example.com',
        avatarInitials: 'VL',
        avatarUrl: null,
        bio: '',
        experience: 'Intermediate',
        preferredLanguage: 'Python',
        learningGoals: [],
        topicsOfInterest: ['Recursion'],
        onboardingComplete: true,
        joinedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const authMiddleware = createRequireClerkAuth(
        async (req) => {
          const auth = req.header('authorization');
          if (auth === 'Bearer valid_live_token') {
            return { authenticated: true, userId: 'user_live_verify', sessionId: 'sess_live' };
          }
          return { authenticated: false, reason: 'invalid_token' };
        },
        async () => profileStub
      );

      const app = createApp({ authMiddleware });

      // 1. Health distinguishes service vs model availability
      const healthRes = await injectApp(app, '/health?checkAi=true');
      expect(healthRes.status).toBe(200);
      const healthBody = (await healthRes.json()) as {
        status: string;
        aiServiceAvailable: boolean;
        aiModelAvailable: boolean | null;
        aiProvider?: string;
        aiModel?: string;
      };
      expect(healthBody.status).toBe('ok');
      expect(healthBody.aiServiceAvailable).toBe(true);
      expect(healthBody.aiModelAvailable).toBe(true);
      expect(healthBody.aiProvider).toBe('ollama');
      expect(healthBody.aiModel).toBe('llama3.2:3b');

      // 2. Rejects unauthenticated and invalid-token AI calls before hitting FastAPI
      const noAuth = await injectApp(app, '/api/ai/code-analysis', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code: 'print(1)', language: 'Python' }),
      });
      expect(noAuth.status).toBe(401);

      const badAuth = await injectApp(app, '/api/ai/code-analysis', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: 'Bearer bogus_token' },
        body: JSON.stringify({ code: 'print(1)', language: 'Python' }),
      });
      expect(badAuth.status).toBe(401);

      // 3. Forwards authenticated call through Express -> FastAPI -> LangGraph -> Ollama
      const startedAt = Date.now();
      const aiRes = await injectApp(app, '/api/ai/code-analysis', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: 'Bearer valid_live_token' },
        body: JSON.stringify({
          code: 'def fib(n):\n    return n if n < 2 else fib(n - 1) + fib(n - 2)',
          language: 'Python',
        }),
      });
      const elapsedMs = Date.now() - startedAt;

      expect(aiRes.status).toBe(200);
      const aiBody = (await aiRes.json()) as {
        mode?: string;
        model_used?: string;
        explanation?: string;
        agents_invoked?: string[];
        retrieval_used?: boolean;
      };
      expect(aiBody.mode).toBe('llm');
      expect(aiBody.model_used).toBe('llama3.2:3b');
      expect(aiBody.agents_invoked).toContain('code_analysis');
      expect(typeof aiBody.explanation).toBe('string');
      expect((aiBody.explanation ?? '').length).toBeGreaterThan(20);
      expect(elapsedMs).toBeLessThan(150_000);

      expect(recordedInteractions.length).toBe(1);
      expect(recordedInteractions[0]).toMatchObject({
        clerk_user_id: 'user_live_verify',
        task: 'code-analysis',
        status: 'completed',
        ai_mode: 'llm',
        model_used: 'llama3.2:3b',
      });
    },
    160_000
  );
});
