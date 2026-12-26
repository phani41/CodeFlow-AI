import './config.js';
import { applicationDefault, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

let configured = false;
try {
  configured = Boolean(process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.FIREBASE_CONFIG || process.env.GOOGLE_CLOUD_PROJECT || process.env.GCLOUD_PROJECT || process.env.K_SERVICE);
  if (configured && getApps().length === 0) initializeApp({ credential: applicationDefault() });
} catch (error) {
  console.warn('Firebase Admin is not configured. Protected API routes will return a configuration error.');
}
export function firebaseConfigured() { return configured; }
export function authAdmin() { if (!configured) throw new Error('Firebase Admin credentials are not configured'); return getAuth(); }
export function firestore() { if (!configured) throw new Error('Firebase Admin credentials are not configured'); return getFirestore(); }
