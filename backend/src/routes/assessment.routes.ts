import { Router, type NextFunction, type Request, type Response } from 'express';
import { getAuthContext } from '../middleware/clerkAuth.js';
import { cursorPaginationSchema } from '../schemas/learning.schema.js';
import {
  createMisconceptionSchema,
  createPredictionSchema,
  createTestRunSchema,
  misconceptionsQuerySchema,
  updateMisconceptionStatusSchema,
  uuidParamSchema,
} from '../schemas/workspace.schema.js';
import {
  createTestRun,
  deleteMisconception,
  deleteTestRun,
  listMisconceptions,
  listPredictions,
  listTestRuns,
  submitPrediction,
  updateMisconceptionStatus,
  upsertMisconception,
} from '../services/assessment.service.js';
import type { AuthRequest } from '../types.js';

const wrap =
  (fn: (req: AuthRequest, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) =>
    Promise.resolve(fn(req as AuthRequest, res)).catch(next);

export function createAssessmentRouter(): Router {
  const router = Router();

  router.get(
    '/predictions',
    wrap(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const pagination = cursorPaginationSchema.parse(req.query);
      const page = await listPredictions(profileId, pagination);
      return res.json(page);
    })
  );

  router.post(
    '/predictions',
    wrap(async (req, res) => {
      const { profileId, clerkUserId } = getAuthContext(req);
      const body = createPredictionSchema.parse(req.body);
      const created = await submitPrediction(profileId, clerkUserId, body);
      return res.status(201).json(created);
    })
  );

  router.get(
    '/misconceptions',
    wrap(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const query = misconceptionsQuerySchema.parse(req.query);
      const page = await listMisconceptions(profileId, query);
      return res.json(page);
    })
  );

  router.post(
    '/misconceptions',
    wrap(async (req, res) => {
      const { profileId, clerkUserId } = getAuthContext(req);
      const body = createMisconceptionSchema.parse(req.body);
      const item = await upsertMisconception(profileId, clerkUserId, body);
      return res.status(201).json(item);
    })
  );

  router.patch(
    '/misconceptions/:id',
    wrap(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const id = uuidParamSchema.parse(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id);
      const body = updateMisconceptionStatusSchema.parse(req.body);
      const updated = await updateMisconceptionStatus(profileId, id, body.status);
      return res.json(updated);
    })
  );

  router.delete(
    '/misconceptions/:id',
    wrap(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const id = uuidParamSchema.parse(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id);
      await deleteMisconception(profileId, id);
      return res.status(204).send();
    })
  );

  router.get(
    '/tests',
    wrap(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const pagination = cursorPaginationSchema.parse(req.query);
      const page = await listTestRuns(profileId, pagination);
      return res.json(page);
    })
  );

  router.post(
    '/tests',
    wrap(async (req, res) => {
      const { profileId, clerkUserId } = getAuthContext(req);
      const body = createTestRunSchema.parse(req.body);
      const created = await createTestRun(profileId, clerkUserId, body);
      return res.status(201).json(created);
    })
  );

  router.delete(
    '/tests/:id',
    wrap(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const id = uuidParamSchema.parse(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id);
      await deleteTestRun(profileId, id);
      return res.status(204).send();
    })
  );

  return router;
}
