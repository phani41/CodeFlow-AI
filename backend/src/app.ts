import cors from 'cors';
import express, { type RequestHandler } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { clerkServerConfigured, env, supabaseConfigured } from './config/env.js';
import { verifySupabaseConnection } from './config/supabase.js';
import { requireClerkAuth } from './middleware/clerkAuth.js';
import { errorHandler } from './middleware/errorHandler.js';
import { createAssessmentRouter } from './routes/assessment.routes.js';
import { createCodingRouter } from './routes/coding.routes.js';
import { createLearningCatalogRouter, createLearningRouter } from './routes/learning.routes.js';
import { createNotificationRouter } from './routes/notification.routes.js';
import { createProfileRouter } from './routes/profile.routes.js';
import { createTutorRouter } from './routes/tutor.routes.js';
import { createWebhooksRouter, type WebhookVerifierFn } from './routes/webhooks.routes.js';
import { createWorkspaceProjectsRouter } from './routes/workspaceProjects.routes.js';
import { getExecutionProvider } from './services/executionProvider.js';

export interface CreateAppOptions {
  authMiddleware?: RequestHandler;
  webhookVerifier?: WebhookVerifierFn;
}

export function createApp(options: CreateAppOptions = {}) {
  const app = express();
  const authMiddleware = options.authMiddleware ?? requireClerkAuth;

  app.disable('x-powered-by');
  if (env.NODE_ENV === 'production') {
    app.set('trust proxy', 1);
  }
  app.use(helmet());
  app.use(
    cors({
      origin: env.FRONTEND_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean),
      credentials: true,
    })
  );

  // Register Clerk webhook listener with raw JSON buffering BEFORE global express.json() and auth gate
  app.use('/api/webhooks', createWebhooksRouter(options.webhookVerifier));

  app.use(express.json({ limit: '200kb' }));
  app.use(
    '/api',
    rateLimit({
      windowMs: 60_000,
      limit: 180,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
    })
  );

  app.get('/health', async (req, res) => {
    const checkDb = req.query.checkDb === 'true';
    const checkAi = req.query.checkAi === 'true';
    const dbCheck = checkDb ? await verifySupabaseConnection() : undefined;

    let aiHealth:
      | {
          aiServiceAvailable: boolean;
          aiModelAvailable: boolean | null;
          aiProvider?: string;
          aiModel?: string;
          aiConfigValid?: boolean;
          aiError?: string;
        }
      | undefined;

    if (checkAi) {
      try {
        const upstream = await fetch(`${env.AI_SERVICE_URL.replace(/\/$/, '')}/health?checkModel=true`, {
          signal: AbortSignal.timeout(3500),
        });
        const data = (await upstream.json().catch(() => null)) as {
          configValid?: boolean;
          llm?: { provider?: string; model?: string; modelAvailable?: boolean | null; error?: string };
        } | null;
        aiHealth = {
          aiServiceAvailable: upstream.ok,
          aiModelAvailable: typeof data?.llm?.modelAvailable === 'boolean' ? data.llm.modelAvailable : null,
          aiProvider: data?.llm?.provider,
          aiModel: data?.llm?.model,
          aiConfigValid: data?.configValid,
          ...(data?.llm?.error ? { aiError: data.llm.error } : {}),
        };
      } catch (err) {
        aiHealth = {
          aiServiceAvailable: false,
          aiModelAvailable: false,
          aiError: err instanceof Error ? err.message : 'AI service unreachable',
        };
      }
    }

    const executionStatus = await getExecutionProvider().getStatus();

    return res.json({
      status: 'ok',
      auth: 'clerk',
      clerkConfigured: clerkServerConfigured(),
      database: 'supabase',
      supabaseConfigured: supabaseConfigured(),
      aiConfigured: Boolean(env.AI_SERVICE_URL && env.AI_SERVICE_SECRET),
      ...(dbCheck ? { dbConnected: dbCheck.ok, ...(dbCheck.error ? { dbError: dbCheck.error } : {}) } : {}),
      ...(aiHealth ? aiHealth : {}),
      execution: {
        provider: executionStatus.providerId,
        providerName: executionStatus.providerName,
        providerConfigured: executionStatus.configured,
        providerAvailable: executionStatus.available,
        supportedLanguages: executionStatus.supportedLanguages,
        browserPreview: ['html', 'css', 'markdown'],
      },
    });
  });

  app.get('/api-docs', (_req, res) =>
    res.json({
      openapi: '3.0.3',
      info: { title: 'CodeFlow AI API', version: '2.0.0' },
      servers: [{ url: '/' }],
      paths: {
        '/api/webhooks/clerk': { post: { summary: 'Verified Clerk Svix webhook endpoint' } },
        '/api/auth/verify': { get: { security: [{ bearerAuth: [] }], summary: 'Verify Clerk bearer JWT' } },
        '/api/profile': { get: { security: [{ bearerAuth: [] }] }, put: { security: [{ bearerAuth: [] }] }, patch: { security: [{ bearerAuth: [] }] } },
        '/api/settings': { get: { security: [{ bearerAuth: [] }] }, put: { security: [{ bearerAuth: [] }] }, patch: { security: [{ bearerAuth: [] }] } },
        '/api/learning-topics': { get: { security: [{ bearerAuth: [] }] } },
        '/api/learning-topics/exercises/{exerciseId}/progress': { patch: { security: [{ bearerAuth: [] }] } },
        '/api/progress': { get: { security: [{ bearerAuth: [] }] } },
        '/api/recommendations/{id}': { patch: { security: [{ bearerAuth: [] }] } },
        '/api/resources': { get: { security: [{ bearerAuth: [] }], summary: 'Search curated knowledge resources' } },
        '/api/resources/{slug}': { get: { security: [{ bearerAuth: [] }] } },
        '/api/sessions': { get: { security: [{ bearerAuth: [] }] }, post: { security: [{ bearerAuth: [] }] } },
        '/api/sessions/{id}': { get: { security: [{ bearerAuth: [] }] }, delete: { security: [{ bearerAuth: [] }] } },
        '/api/execute/instrument': { post: { security: [{ bearerAuth: [] }], summary: 'AST-instrument JavaScript for safe browser-sandbox trace capture (no server execution)' } },
        '/api/execute': { post: { security: [{ bearerAuth: [] }], summary: 'Execute multi-language code via configured external execution provider (Judge0 CE / HTTP)' } },
        '/api/traces': { get: { security: [{ bearerAuth: [] }] } },
        '/api/traces/{id}': { get: { security: [{ bearerAuth: [] }] } },
        '/api/snippets': { get: { security: [{ bearerAuth: [] }] }, post: { security: [{ bearerAuth: [] }] } },
        '/api/snippets/draft': { get: { security: [{ bearerAuth: [] }] }, put: { security: [{ bearerAuth: [] }] } },
        '/api/snippets/{id}': { patch: { security: [{ bearerAuth: [] }] }, delete: { security: [{ bearerAuth: [] }] } },
        '/api/runtimes': { get: { security: [{ bearerAuth: [] }], summary: 'List supported multi-language runtimes, browser sandbox capabilities, and external execution provider status' } },
        '/api/workspaces': { get: { security: [{ bearerAuth: [] }] }, post: { security: [{ bearerAuth: [] }] } },
        '/api/workspaces/{id}': { get: { security: [{ bearerAuth: [] }] }, patch: { security: [{ bearerAuth: [] }] }, delete: { security: [{ bearerAuth: [] }] } },
        '/api/workspaces/{id}/files': { post: { security: [{ bearerAuth: [] }] } },
        '/api/workspaces/{id}/files/upload': { post: { security: [{ bearerAuth: [] }] } },
        '/api/workspaces/{id}/files/{fileId}': { patch: { security: [{ bearerAuth: [] }] }, delete: { security: [{ bearerAuth: [] }] } },
        '/api/workspaces/{id}/dependencies': { post: { security: [{ bearerAuth: [] }] } },
        '/api/workspaces/{id}/dependencies/{name}': { delete: { security: [{ bearerAuth: [] }] } },
        '/api/workspaces/{id}/execute': { post: { security: [{ bearerAuth: [] }] } },
        '/api/workspaces/{id}/stop': { post: { security: [{ bearerAuth: [] }] } },
        '/api/predictions': { get: { security: [{ bearerAuth: [] }] }, post: { security: [{ bearerAuth: [] }] } },
        '/api/misconceptions': { get: { security: [{ bearerAuth: [] }] }, post: { security: [{ bearerAuth: [] }] } },
        '/api/misconceptions/{id}': { patch: { security: [{ bearerAuth: [] }] }, delete: { security: [{ bearerAuth: [] }] } },
        '/api/tests': { get: { security: [{ bearerAuth: [] }] }, post: { security: [{ bearerAuth: [] }] } },
        '/api/tests/{id}': { delete: { security: [{ bearerAuth: [] }] } },
        '/api/conversations': { get: { security: [{ bearerAuth: [] }] }, post: { security: [{ bearerAuth: [] }] } },
        '/api/conversations/{id}': { get: { security: [{ bearerAuth: [] }] }, patch: { security: [{ bearerAuth: [] }] }, delete: { security: [{ bearerAuth: [] }] } },
        '/api/conversations/{id}/messages': { post: { security: [{ bearerAuth: [] }] } },
        '/api/ai-interactions': { get: { security: [{ bearerAuth: [] }] } },
        '/api/ai/{task}': { post: { security: [{ bearerAuth: [] }], summary: 'Route authenticated request to LangGraph agent service' } },
        '/api/notifications': { get: { security: [{ bearerAuth: [] }] }, post: { security: [{ bearerAuth: [] }] } },
        '/api/notifications/read-all': { post: { security: [{ bearerAuth: [] }] } },
        '/api/notifications/{id}': { patch: { security: [{ bearerAuth: [] }] }, delete: { security: [{ bearerAuth: [] }] } },
      },
      components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer' } } },
    })
  );

  // Enforce Clerk JWT verification on every /api endpoint below
  app.use('/api', authMiddleware);

  app.use('/api', createProfileRouter());
  app.use('/api', createLearningRouter());
  app.use('/api', createLearningCatalogRouter());
  app.use('/api', createCodingRouter());
  app.use('/api', createWorkspaceProjectsRouter());
  app.use('/api', createAssessmentRouter());
  app.use('/api', createTutorRouter());
  app.use('/api', createNotificationRouter());

  app.use(errorHandler);
  return app;
}
