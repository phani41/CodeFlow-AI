import type { NextFunction, Response } from 'express';
import { authAdmin, firebaseConfigured } from '../firebase.js';
import type { AuthRequest } from '../types.js';

export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  if (!firebaseConfigured()) return res.status(503).json({ error: { code: 'firebase_unconfigured', message: 'Firebase Admin credentials are required for student data.' } });
  const header = req.header('authorization');
  if (!header?.startsWith('Bearer ')) return res.status(401).json({ error: { code: 'unauthorized', message: 'A Firebase ID token is required.' } });
  try { const decoded = await authAdmin().verifyIdToken(header.slice(7)); req.uid = decoded.uid; next(); }
  catch { return res.status(401).json({ error: { code: 'invalid_token', message: 'The Firebase ID token is invalid or expired.' } }); }
}
