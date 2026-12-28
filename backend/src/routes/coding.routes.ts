import { Router } from 'express';
import { getAuthContext } from '../middleware/clerkAuth.js';
import { createExecutionRateLimiter } from '../middleware/rateLimiters.js';
import { cursorPaginationSchema } from '../schemas/learning.schema.js';
import {
  createSessionSchema,
  createSnippetSchema,
  executeCodeSchema,
  instrumentCodeSchema,
  sessionsQuerySchema,
  updateSnippetSchema,
  upsertDraftSnippetSchema,
} from '../schemas/workspace.schema.js';
import {
  createCodingSession,
  createSavedSnippet,
  deleteCodingSession,
  deleteSavedSnippet,
  executeAndPersistCode,
  getCodingSessionById,
  getDraftSnippet,
  getExecutionTraceById,
  instrumentCodeForBrowser,
  listCodingSessions,
  listExecutionTraces,
  listSavedSnippets,
  updateSavedSnippet,
  upsertDraftSnippet,
} from '../services/coding.service.js';
import { parseUuidParam, wrapRoute } from '../utils/http.js';

export function createCodingRouter(): Router {
  const router = Router();
  const executionLimiter = createExecutionRateLimiter();

  router.get(
    '/sessions',
    wrapRoute(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const query = sessionsQuerySchema.parse(req.query);
      const page = await listCodingSessions(profileId, query);
      return res.json(page);
    })
  );

  router.post(
    '/sessions',
    wrapRoute(async (req, res) => {
      const { profileId, clerkUserId } = getAuthContext(req);
      const body = createSessionSchema.parse(req.body);
      const created = await createCodingSession(profileId, clerkUserId, body);
      return res.status(201).json(created);
    })
  );

  router.get(
    '/sessions/:id',
    wrapRoute(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const session = await getCodingSessionById(profileId, parseUuidParam(req));
      return res.json(session);
    })
  );

  router.delete(
    '/sessions/:id',
    wrapRoute(async (req, res) => {
      const { profileId } = getAuthContext(req);
      await deleteCodingSession(profileId, parseUuidParam(req));
      return res.status(204).send();
    })
  );

  router.post(
    '/execute/instrument',
    wrapRoute(async (req, res) => {
      const body = instrumentCodeSchema.parse(req.body);
      const result = instrumentCodeForBrowser(body.code);
      return res.json(result);
    })
  );

  router.post(
    '/execute',
    executionLimiter,
    wrapRoute(async (req, res) => {
      const { profileId, clerkUserId } = getAuthContext(req);
      const body = executeCodeSchema.parse(req.body);
      const result = await executeAndPersistCode(profileId, clerkUserId, body);
      return res.json(result);
    })
  );

  router.get(
    '/traces',
    wrapRoute(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const pagination = cursorPaginationSchema.parse(req.query);
      const page = await listExecutionTraces(profileId, pagination);
      return res.json(page);
    })
  );

  router.get(
    '/traces/:id',
    wrapRoute(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const trace = await getExecutionTraceById(profileId, parseUuidParam(req));
      return res.json(trace);
    })
  );

  router.get(
    '/snippets',
    wrapRoute(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const pagination = cursorPaginationSchema.parse(req.query);
      const page = await listSavedSnippets(profileId, pagination);
      return res.json(page);
    })
  );

  router.get(
    '/snippets/draft',
    wrapRoute(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const draft = await getDraftSnippet(profileId);
      return res.json({ draft });
    })
  );

  router.put(
    '/snippets/draft',
    wrapRoute(async (req, res) => {
      const { profileId, clerkUserId } = getAuthContext(req);
      const body = upsertDraftSnippetSchema.parse(req.body);
      const draft = await upsertDraftSnippet(profileId, clerkUserId, body);
      return res.json(draft);
    })
  );

  router.post(
    '/snippets',
    wrapRoute(async (req, res) => {
      const { profileId, clerkUserId } = getAuthContext(req);
      const body = createSnippetSchema.parse(req.body);
      const snippet = await createSavedSnippet(profileId, clerkUserId, body);
      return res.status(201).json(snippet);
    })
  );

  router.patch(
    '/snippets/:id',
    wrapRoute(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const body = updateSnippetSchema.parse(req.body);
      const updated = await updateSavedSnippet(profileId, parseUuidParam(req), body);
      return res.json(updated);
    })
  );

  router.delete(
    '/snippets/:id',
    wrapRoute(async (req, res) => {
      const { profileId } = getAuthContext(req);
      await deleteSavedSnippet(profileId, parseUuidParam(req));
      return res.status(204).send();
    })
  );

  return router;
}
