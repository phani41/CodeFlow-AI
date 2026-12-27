import { Router } from 'express';
import { getAuthContext } from '../middleware/clerkAuth.js';
import { cursorPaginationSchema } from '../schemas/learning.schema.js';
import {
  aiInvokeSchema,
  createConversationSchema,
  createMessageSchema,
  updateConversationSchema,
} from '../schemas/workspace.schema.js';
import {
  addTutorMessage,
  createConversation,
  deleteConversation,
  getConversationWithMessages,
  invokeAiAndPersist,
  listAiInteractions,
  listConversations,
  updateConversation,
} from '../services/tutor.service.js';
import { getRouteParam, parseUuidParam, wrapRoute } from '../utils/http.js';

export function createTutorRouter(): Router {
  const router = Router();

  router.get(
    '/conversations',
    wrapRoute(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const pagination = cursorPaginationSchema.parse(req.query);
      const page = await listConversations(profileId, pagination);
      return res.json(page);
    })
  );

  router.post(
    '/conversations',
    wrapRoute(async (req, res) => {
      const { profileId, clerkUserId } = getAuthContext(req);
      const body = createConversationSchema.parse(req.body);
      const created = await createConversation(profileId, clerkUserId, body);
      return res.status(201).json(created);
    })
  );

  router.get(
    '/conversations/:id',
    wrapRoute(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const conv = await getConversationWithMessages(profileId, parseUuidParam(req));
      return res.json(conv);
    })
  );

  router.patch(
    '/conversations/:id',
    wrapRoute(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const body = updateConversationSchema.parse(req.body);
      const updated = await updateConversation(profileId, parseUuidParam(req), body);
      return res.json(updated);
    })
  );

  router.delete(
    '/conversations/:id',
    wrapRoute(async (req, res) => {
      const { profileId } = getAuthContext(req);
      await deleteConversation(profileId, parseUuidParam(req));
      return res.status(204).send();
    })
  );

  router.post(
    '/conversations/:id/messages',
    wrapRoute(async (req, res) => {
      const { profileId, clerkUserId } = getAuthContext(req);
      const body = createMessageSchema.parse(req.body);
      const message = await addTutorMessage(profileId, clerkUserId, parseUuidParam(req), body);
      return res.status(201).json(message);
    })
  );

  router.get(
    '/ai-interactions',
    wrapRoute(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const pagination = cursorPaginationSchema.parse(req.query);
      const task = typeof req.query.task === 'string' ? req.query.task : undefined;
      const page = await listAiInteractions(profileId, { ...pagination, task });
      return res.json(page);
    })
  );

  router.post(
    '/ai/:task',
    wrapRoute(async (req, res) => {
      const { profileId, clerkUserId } = getAuthContext(req);
      const task = getRouteParam(req, 'task');
      const body = aiInvokeSchema.parse(req.body);
      const result = await invokeAiAndPersist(profileId, clerkUserId, task, body);
      return res.json(result);
    })
  );

  return router;
}
