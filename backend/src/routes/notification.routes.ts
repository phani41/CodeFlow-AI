import { Router, type NextFunction, type Request, type Response } from 'express';
import { getAuthContext } from '../middleware/clerkAuth.js';
import {
  createNotificationSchema,
  notificationsQuerySchema,
  updateNotificationSchema,
  uuidParamSchema,
} from '../schemas/workspace.schema.js';
import {
  createNotification,
  deleteNotification,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notification.service.js';
import type { AuthRequest } from '../types.js';

const wrap =
  (fn: (req: AuthRequest, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) =>
    Promise.resolve(fn(req as AuthRequest, res)).catch(next);

export function createNotificationRouter(): Router {
  const router = Router();

  router.get(
    '/notifications',
    wrap(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const query = notificationsQuerySchema.parse(req.query);
      const page = await listNotifications(profileId, query);
      return res.json(page);
    })
  );

  router.post(
    '/notifications',
    wrap(async (req, res) => {
      const { profileId, clerkUserId } = getAuthContext(req);
      const body = createNotificationSchema.parse(req.body);
      const item = await createNotification(profileId, clerkUserId, body);
      return res.status(201).json(item);
    })
  );

  router.post(
    '/notifications/read-all',
    wrap(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const result = await markAllNotificationsRead(profileId);
      return res.json(result);
    })
  );

  router.patch(
    '/notifications/:id',
    wrap(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const id = uuidParamSchema.parse(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id);
      const body = updateNotificationSchema.parse(req.body);
      const updated = await markNotificationRead(profileId, id, body.read);
      return res.json(updated);
    })
  );

  router.delete(
    '/notifications/:id',
    wrap(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const id = uuidParamSchema.parse(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id);
      await deleteNotification(profileId, id);
      return res.status(204).send();
    })
  );

  return router;
}
