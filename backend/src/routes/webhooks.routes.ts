import express, { Router, type NextFunction, type Request, type Response } from 'express';
import { verifyWebhook } from '@clerk/express/webhooks';
import { env, supabaseConfigured } from '../config/env.js';
import {
  handleClerkUserDeletedWebhook,
  syncUserFromClerkWebhook,
  type ClerkWebhookUserPayload,
} from '../services/profile.service.js';

export interface VerifiedWebhookEvent {
  type: string;
  data: unknown;
}

export type WebhookVerifierFn = (
  req: Request,
  options?: { signingSecret?: string }
) => Promise<VerifiedWebhookEvent>;

export function createWebhooksRouter(
  verifier: WebhookVerifierFn = (req, opts) => verifyWebhook(req, opts)
): Router {
  const router = Router();

  router.post(
    '/clerk',
    express.raw({ type: 'application/json' }),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        if (!env.CLERK_WEBHOOK_SIGNING_SECRET) {
          res.status(503).json({
            error: {
              code: 'webhook_unconfigured',
              message: 'CLERK_WEBHOOK_SIGNING_SECRET is required to verify Clerk webhooks.',
            },
          });
          return;
        }

        if (!supabaseConfigured()) {
          res.status(503).json({
            error: {
              code: 'supabase_unconfigured',
              message: 'Supabase database credentials are required for webhook user synchronization.',
            },
          });
          return;
        }

        let event: VerifiedWebhookEvent;
        try {
          event = await verifier(req, { signingSecret: env.CLERK_WEBHOOK_SIGNING_SECRET });
        } catch {
          res.status(400).json({
            error: {
              code: 'invalid_webhook_signature',
              message: 'Clerk webhook signature verification failed.',
            },
          });
          return;
        }

        const svixId = req.header('svix-id');
        const payload = (event.data ?? {}) as ClerkWebhookUserPayload;
        const fallbackId = svixId || `${event.type}:${payload.id || 'unknown'}`;

        if (event.type === 'user.created' || event.type === 'user.updated') {
          if (!payload.id) {
            res.status(400).json({
              error: { code: 'validation', message: 'Webhook user payload is missing user id.' },
            });
            return;
          }
          const result = await syncUserFromClerkWebhook(fallbackId, event.type, payload);
          res.status(200).json({ received: true, ...result });
          return;
        }

        if (event.type === 'user.deleted') {
          const clerkUserId = payload.id;
          if (!clerkUserId) {
            res.status(400).json({
              error: { code: 'validation', message: 'Webhook deletion payload is missing user id.' },
            });
            return;
          }
          const result = await handleClerkUserDeletedWebhook(fallbackId, clerkUserId);
          res.status(200).json({ received: true, ...result });
          return;
        }

        res.status(200).json({ received: true, ignored: true, type: event.type });
      } catch (error) {
        next(error);
      }
    }
  );

  return router;
}
