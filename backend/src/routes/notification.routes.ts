import { Router } from 'express';
import { getAuthContext } from '../middleware/clerkAuth.js';
import {
  createNotificationSchema,
  notificationsQuerySchema,
  updateNotificationSchema,
} from '../schemas/workspace.schema.js';
import {
  createNotification,
  deleteNotification,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notification.service.js';
import { parseUuidParam, wrapRoute } from '../utils/http.js';

export function createNotificationRouter(): Router {
  const router = Router();

  router.get(
    '/notifications',
    wrapRoute(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const query = notificationsQuerySchema.parse(req.query);
      const page = await listNotifications(profileId, query);
      return res.json(page);
    })
  );

  router.post(
    '/notifications',
    wrapRoute(async (req, res) => {
      const { profileId, clerkUserId } = getAuthContext(req);
      const body = createNotificationSchema.parse(req.body);
      const item = await createNotification(profileId, clerkUserId, body);
      return res.status(201).json(item);
    })
  );

  router.post(
    '/notifications/read-all',
    wrapRoute(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const result = await markAllNotificationsRead(profileId);
      return res.json(result);
    })
  );

  router.patch(
    '/notifications/:id',
    wrapRoute(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const body = updateNotificationSchema.parse(req.body);
      const updated = await markNotificationRead(profileId, parseUuidParam(req), body.read);
      return res.json(updated);
    })
  );

  router.delete(
    '/notifications/:id',
    wrapRoute(async (req, res) => {
      const { profileId } = getAuthContext(req);
      await deleteNotification(profileId, parseUuidParam(req));
      return res.status(204).send();
    })
  );

  return router;
}
