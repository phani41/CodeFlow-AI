import { Router } from 'express';
import { getAuthContext } from '../middleware/clerkAuth.js';
import { cursorPaginationSchema } from '../schemas/learning.schema.js';
import {
  createMisconceptionSchema,
  createPredictionSchema,
  createTestRunSchema,
  misconceptionsQuerySchema,
  updateMisconceptionStatusSchema,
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
import { parseUuidParam, wrapRoute } from '../utils/http.js';

export function createAssessmentRouter(): Router {
  const router = Router();

  router.get(
    '/predictions',
    wrapRoute(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const pagination = cursorPaginationSchema.parse(req.query);
      const page = await listPredictions(profileId, pagination);
      return res.json(page);
    })
  );

  router.post(
    '/predictions',
    wrapRoute(async (req, res) => {
      const { profileId, clerkUserId } = getAuthContext(req);
      const body = createPredictionSchema.parse(req.body);
      const created = await submitPrediction(profileId, clerkUserId, body);
      return res.status(201).json(created);
    })
  );

  router.get(
    '/misconceptions',
    wrapRoute(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const query = misconceptionsQuerySchema.parse(req.query);
      const page = await listMisconceptions(profileId, query);
      return res.json(page);
    })
  );

  router.post(
    '/misconceptions',
    wrapRoute(async (req, res) => {
      const { profileId, clerkUserId } = getAuthContext(req);
      const body = createMisconceptionSchema.parse(req.body);
      const item = await upsertMisconception(profileId, clerkUserId, body);
      return res.status(201).json(item);
    })
  );

  router.patch(
    '/misconceptions/:id',
    wrapRoute(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const body = updateMisconceptionStatusSchema.parse(req.body);
      const updated = await updateMisconceptionStatus(profileId, parseUuidParam(req), body.status);
      return res.json(updated);
    })
  );

  router.delete(
    '/misconceptions/:id',
    wrapRoute(async (req, res) => {
      const { profileId } = getAuthContext(req);
      await deleteMisconception(profileId, parseUuidParam(req));
      return res.status(204).send();
    })
  );

  router.get(
    '/tests',
    wrapRoute(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const pagination = cursorPaginationSchema.parse(req.query);
      const page = await listTestRuns(profileId, pagination);
      return res.json(page);
    })
  );

  router.post(
    '/tests',
    wrapRoute(async (req, res) => {
      const { profileId, clerkUserId } = getAuthContext(req);
      const body = createTestRunSchema.parse(req.body);
      const created = await createTestRun(profileId, clerkUserId, body);
      return res.status(201).json(created);
    })
  );

  router.delete(
    '/tests/:id',
    wrapRoute(async (req, res) => {
      const { profileId } = getAuthContext(req);
      await deleteTestRun(profileId, parseUuidParam(req));
      return res.status(204).send();
    })
  );

  return router;
}
