import { Router, type NextFunction, type Request, type Response } from 'express';
import { getAuthContext } from '../middleware/clerkAuth.js';
import {
  exerciseProgressSchema,
  recommendationStatusSchema,
  resourcesQuerySchema,
} from '../schemas/learning.schema.js';
import {
  getKnowledgeResource,
  getLearningPathForUser,
  getProgressSummary,
  listKnowledgeResources,
  setExerciseCompletion,
} from '../services/learning.service.js';
import type { AuthRequest } from '../types.js';

const wrap =
  (fn: (req: AuthRequest, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) =>
    Promise.resolve(fn(req as AuthRequest, res)).catch(next);

export function createLearningCatalogRouter(): Router {
  const router = Router();

  router.get(
    '/resources',
    wrap(async (req, res) => {
      const parsed = resourcesQuerySchema.parse(req.query);
      const items = await listKnowledgeResources(parsed);
      return res.json({ items });
    })
  );

  router.get(
    '/resources/:slug',
    wrap(async (req, res) => {
      const slug = Array.isArray(req.params.slug) ? req.params.slug[0] : req.params.slug;
      const resource = await getKnowledgeResource(slug);
      return res.json(resource);
    })
  );

  return router;
}

export function createLearningRouter(): Router {
  const router = Router();

  router.get(
    '/learning-topics',
    wrap(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const topics = await getLearningPathForUser(profileId);
      return res.json({ items: topics });
    })
  );

  router.patch(
    '/learning-topics/exercises/:exerciseId/progress',
    wrap(async (req, res) => {
      const { profileId, clerkUserId } = getAuthContext(req);
      const exerciseId = Array.isArray(req.params.exerciseId)
        ? req.params.exerciseId[0]
        : req.params.exerciseId;
      const body = exerciseProgressSchema.parse(req.body);
      const result = await setExerciseCompletion(profileId, clerkUserId, exerciseId, body.completed);
      return res.json(result);
    })
  );

  router.get(
    '/progress',
    wrap(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const summary = await getProgressSummary(profileId);
      return res.json(summary);
    })
  );

  // Backward-compatible endpoint mapping recommendation toggles cleanly to exercise progress
  router.patch(
    '/recommendations/:id',
    wrap(async (req, res) => {
      const { profileId, clerkUserId } = getAuthContext(req);
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const body = recommendationStatusSchema.parse(req.body);
      const result = await setExerciseCompletion(profileId, clerkUserId, id, body.completed);
      return res.json({ ok: true, ...result });
    })
  );

  return router;
}
