import { Router, type NextFunction, type Request, type Response } from 'express';
import { getAuthContext } from '../middleware/clerkAuth.js';
import { cursorPaginationSchema } from '../schemas/learning.schema.js';
import {
  aiInvokeSchema,
  createConversationSchema,
  createMessageSchema,
  updateConversationSchema,
  uuidParamSchema,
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
import type { AuthRequest } from '../types.js';

const wrap =
  (fn: (req: AuthRequest, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) =>
    Promise.resolve(fn(req as AuthRequest, res)).catch(next);

export function createTutorRouter(): Router {
  const router = Router();

  router.get(
    '/conversations',
    wrap(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const pagination = cursorPaginationSchema.parse(req.query);
      const page = await listConversations(profileId, pagination);
      return res.json(page);
    })
  );

  router.post(
    '/conversations',
    wrap(async (req, res) => {
      const { profileId, clerkUserId } = getAuthContext(req);
      const body = createConversationSchema.parse(req.body);
      const created = await createConversation(profileId, clerkUserId, body);
      return res.status(201).json(created);
    })
  );

  router.get(
    '/conversations/:id',
    wrap(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const id = uuidParamSchema.parse(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id);
      const conv = await getConversationWithMessages(profileId, id);
      return res.json(conv);
    })
  );

  router.patch(
    '/conversations/:id',
    wrap(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const id = uuidParamSchema.parse(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id);
      const body = updateConversationSchema.parse(req.body);
      const updated = await updateConversation(profileId, id, body);
      return res.json(updated);
    })
  );

  router.delete(
    '/conversations/:id',
    wrap(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const id = uuidParamSchema.parse(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id);
      await deleteConversation(profileId, id);
      return res.status(204).send();
    })
  );

  router.post(
    '/conversations/:id/messages',
    wrap(async (req, res) => {
      const { profileId, clerkUserId } = getAuthContext(req);
      const id = uuidParamSchema.parse(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id);
      const body = createMessageSchema.parse(req.body);
      const message = await addTutorMessage(profileId, clerkUserId, id, body);
      return res.status(201).json(message);
    })
  );

  router.get(
    '/ai-interactions',
    wrap(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const pagination = cursorPaginationSchema.parse(req.query);
      const task = typeof req.query.task === 'string' ? req.query.task : undefined;
      const page = await listAiInteractions(profileId, { ...pagination, task });
      return res.json(page);
    })
  );

  router.post(
    '/ai/:task',
    wrap(async (req, res) => {
      const { profileId, clerkUserId } = getAuthContext(req);
      const task = Array.isArray(req.params.task) ? req.params.task[0] : req.params.task;
      const body = aiInvokeSchema.parse(req.body);
      const result = await invokeAiAndPersist(profileId, clerkUserId, task, body);
      return res.json(result);
    })
  );

  return router;
}
