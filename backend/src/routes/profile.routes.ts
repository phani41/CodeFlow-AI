import { Router, type NextFunction, type Request, type Response } from 'express';
import { getAuthContext } from '../middleware/clerkAuth.js';
import { updateProfileSchema, updateSettingsSchema } from '../schemas/profile.schema.js';
import {
  getProfileById,
  getUserSettings,
  updateProfileById,
  updateUserSettings,
} from '../services/profile.service.js';
import type { AuthRequest } from '../types.js';

const wrap =
  (fn: (req: AuthRequest, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) =>
    Promise.resolve(fn(req as AuthRequest, res)).catch(next);

export function createProfileRouter(): Router {
  const router = Router();

  router.get(
    '/auth/verify',
    wrap(async (req, res) => {
      const ctx = getAuthContext(req);
      return res.json({
        verified: true,
        clerkUserId: ctx.clerkUserId,
        profileId: ctx.profileId,
        sessionId: ctx.sessionId,
      });
    })
  );

  router.get(
    '/profile',
    wrap(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const profile = await getProfileById(profileId);
      return res.json(profile);
    })
  );

  const handleProfileUpdate = wrap(async (req, res) => {
    const { profileId } = getAuthContext(req);
    const parsed = updateProfileSchema.parse(req.body);
    const updated = await updateProfileById(profileId, parsed);
    return res.json(updated);
  });

  router.put('/profile', handleProfileUpdate);
  router.patch('/profile', handleProfileUpdate);

  router.get(
    '/settings',
    wrap(async (req, res) => {
      const { profileId, clerkUserId } = getAuthContext(req);
      const settings = await getUserSettings(profileId, clerkUserId);
      return res.json(settings);
    })
  );

  const handleSettingsUpdate = wrap(async (req, res) => {
    const { profileId, clerkUserId } = getAuthContext(req);
    const parsed = updateSettingsSchema.parse(req.body);
    const updated = await updateUserSettings(profileId, clerkUserId, parsed);
    return res.json(updated);
  });

  router.put('/settings', handleSettingsUpdate);
  router.patch('/settings', handleSettingsUpdate);

  return router;
}
