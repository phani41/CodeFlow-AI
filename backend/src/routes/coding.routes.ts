import { Router, type NextFunction, type Request, type Response } from 'express';
import { getAuthContext } from '../middleware/clerkAuth.js';
import { cursorPaginationSchema } from '../schemas/learning.schema.js';
import {
  createSessionSchema,
  createSnippetSchema,
  executeCodeSchema,
  sessionsQuerySchema,
  updateSnippetSchema,
  upsertDraftSnippetSchema,
  uuidParamSchema,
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
  listCodingSessions,
  listExecutionTraces,
  listSavedSnippets,
  updateSavedSnippet,
  upsertDraftSnippet,
} from '../services/coding.service.js';
import type { AuthRequest } from '../types.js';

const wrap =
  (fn: (req: AuthRequest, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) =>
    Promise.resolve(fn(req as AuthRequest, res)).catch(next);

export function createCodingRouter(): Router {
  const router = Router();

  router.get(
    '/sessions',
    wrap(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const query = sessionsQuerySchema.parse(req.query);
      const page = await listCodingSessions(profileId, query);
      return res.json(page);
    })
  );

  router.post(
    '/sessions',
    wrap(async (req, res) => {
      const { profileId, clerkUserId } = getAuthContext(req);
      const body = createSessionSchema.parse(req.body);
      const created = await createCodingSession(profileId, clerkUserId, body);
      return res.status(201).json(created);
    })
  );

  router.get(
    '/sessions/:id',
    wrap(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const id = uuidParamSchema.parse(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id);
      const session = await getCodingSessionById(profileId, id);
      return res.json(session);
    })
  );

  router.delete(
    '/sessions/:id',
    wrap(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const id = uuidParamSchema.parse(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id);
      await deleteCodingSession(profileId, id);
      return res.status(204).send();
    })
  );

  router.post(
    '/execute',
    wrap(async (req, res) => {
      const { profileId, clerkUserId } = getAuthContext(req);
      const body = executeCodeSchema.parse(req.body);
      const result = await executeAndPersistCode(profileId, clerkUserId, body);
      return res.json(result);
    })
  );

  router.get(
    '/traces',
    wrap(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const pagination = cursorPaginationSchema.parse(req.query);
      const page = await listExecutionTraces(profileId, pagination);
      return res.json(page);
    })
  );

  router.get(
    '/traces/:id',
    wrap(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const id = uuidParamSchema.parse(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id);
      const trace = await getExecutionTraceById(profileId, id);
      return res.json(trace);
    })
  );

  router.get(
    '/snippets',
    wrap(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const pagination = cursorPaginationSchema.parse(req.query);
      const page = await listSavedSnippets(profileId, pagination);
      return res.json(page);
    })
  );

  router.get(
    '/snippets/draft',
    wrap(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const draft = await getDraftSnippet(profileId);
      return res.json({ draft });
    })
  );

  router.put(
    '/snippets/draft',
    wrap(async (req, res) => {
      const { profileId, clerkUserId } = getAuthContext(req);
      const body = upsertDraftSnippetSchema.parse(req.body);
      const draft = await upsertDraftSnippet(profileId, clerkUserId, body);
      return res.json(draft);
    })
  );

  router.post(
    '/snippets',
    wrap(async (req, res) => {
      const { profileId, clerkUserId } = getAuthContext(req);
      const body = createSnippetSchema.parse(req.body);
      const snippet = await createSavedSnippet(profileId, clerkUserId, body);
      return res.status(201).json(snippet);
    })
  );

  router.patch(
    '/snippets/:id',
    wrap(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const id = uuidParamSchema.parse(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id);
      const body = updateSnippetSchema.parse(req.body);
      const updated = await updateSavedSnippet(profileId, id, body);
      return res.json(updated);
    })
  );

  router.delete(
    '/snippets/:id',
    wrap(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const id = uuidParamSchema.parse(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id);
      await deleteSavedSnippet(profileId, id);
      return res.status(204).send();
    })
  );

  return router;
}
