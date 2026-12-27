import { Router } from 'express';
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
import { getRouteParam, wrapRoute } from '../utils/http.js';

export function createLearningCatalogRouter(): Router {
  const router = Router();

  router.get(
    '/resources',
    wrapRoute(async (req, res) => {
      const parsed = resourcesQuerySchema.parse(req.query);
      const items = await listKnowledgeResources(parsed);
      return res.json({ items });
    })
  );

  router.get(
    '/resources/:slug',
    wrapRoute(async (req, res) => {
      const resource = await getKnowledgeResource(getRouteParam(req, 'slug'));
      return res.json(resource);
    })
  );

  return router;
}

export function createLearningRouter(): Router {
  const router = Router();

  router.get(
    '/learning-topics',
    wrapRoute(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const topics = await getLearningPathForUser(profileId);
      return res.json({ items: topics });
    })
  );

  router.patch(
    '/learning-topics/exercises/:exerciseId/progress',
    wrapRoute(async (req, res) => {
      const { profileId, clerkUserId } = getAuthContext(req);
      const exerciseId = getRouteParam(req, 'exerciseId');
      const body = exerciseProgressSchema.parse(req.body);
      const result = await setExerciseCompletion(profileId, clerkUserId, exerciseId, body.completed);
      return res.json(result);
    })
  );

  router.get(
    '/progress',
    wrapRoute(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const summary = await getProgressSummary(profileId);
      return res.json(summary);
    })
  );

  // Backward-compatible endpoint mapping recommendation toggles cleanly to exercise progress
  router.patch(
    '/recommendations/:id',
    wrapRoute(async (req, res) => {
      const { profileId, clerkUserId } = getAuthContext(req);
      const body = recommendationStatusSchema.parse(req.body);
      const result = await setExerciseCompletion(profileId, clerkUserId, getRouteParam(req, 'id'), body.completed);
      return res.json({ ok: true, ...result });
    })
  );

  return router;
}
