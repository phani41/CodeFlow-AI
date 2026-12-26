import express, { type NextFunction, type Request, type Response } from 'express';
import { readFileSync } from 'node:fs';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { firestore, firebaseConfigured } from './firebase.js';
import { requireAuth } from './middleware/auth.js';
import { executeJavaScript } from './services/execution.js';
import { analyzeConcepts } from './services/concepts.js';
import type { AuthRequest } from './types.js';

const app = express();
const port = Number(process.env.PORT || 4000);
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_ORIGIN?.split(',') ?? ['http://localhost:5173'], credentials: true }));
app.use(express.json({ limit: '100kb' }));
app.use('/api', rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: 'draft-7', legacyHeaders: false }));

const asyncRoute = (handler: (req: AuthRequest, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) => Promise.resolve(handler(req as AuthRequest, res)).catch(next);
const uid = (req: AuthRequest) => { if (!req.uid) throw Object.assign(new Error('Authentication required.'), { status: 401 }); return req.uid; };
const routeId = (value: string | string[]) => Array.isArray(value) ? value[0] || '' : value;
const dataSchema = z.record(z.string(), z.unknown());
const codeSchema = z.object({ code: z.string().min(1).max(50_000), input: z.array(z.unknown()).optional(), title: z.string().max(120).optional() });
function userCollection(userId: string, collection: string) { return firestore().collection('users').doc(userId).collection(collection); }
async function addRecord(userId: string, collection: string, data: Record<string, unknown>) {
  const record = { ...data, createdAt: new Date().toISOString() };
  const ref = await userCollection(userId, collection).add(record);
  return { id: ref.id, ...record };
}
async function listRecords(userId: string, collection: string, limit = 100) {
  const snap = await userCollection(userId, collection).orderBy('createdAt', 'desc').limit(limit).get();
  return snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
}

app.get('/health', (_req, res) => res.json({ status: 'ok', firebaseConfigured: firebaseConfigured(), execution: 'docker-container-required' }));
app.get('/api-docs', (_req, res) => res.json({ openapi: '3.0.3', info: { title: 'CodeFlow AI API', version: '1.0.0' }, servers: [{ url: '/' }], paths: {
  '/api/auth/verify': { get: { security: [{ bearerAuth: [] }], summary: 'Verify Firebase bearer token' } },
  '/api/profile': { get: { security: [{ bearerAuth: [] }] }, put: { security: [{ bearerAuth: [] }] } },
  '/api/sessions': { get: { security: [{ bearerAuth: [] }] }, post: { security: [{ bearerAuth: [] }] } },
  '/api/sessions/{id}': { get: { security: [{ bearerAuth: [] }] } },
  '/api/execute': { post: { security: [{ bearerAuth: [] }], summary: 'Run instrumented JavaScript in a restricted Docker container' } },
  '/api/traces/{id}': { get: { security: [{ bearerAuth: [] }], summary: 'Get a student-owned execution trace' } },
  '/api/predictions': { get: { security: [{ bearerAuth: [] }] }, post: { security: [{ bearerAuth: [] }], summary: 'Submit a prediction then receive verified execution output' } },
  '/api/misconceptions': { get: { security: [{ bearerAuth: [] }] }, post: { security: [{ bearerAuth: [] }] } },
  '/api/conversations': { get: { security: [{ bearerAuth: [] }] }, post: { security: [{ bearerAuth: [] }] } },
  '/api/tests': { get: { security: [{ bearerAuth: [] }] }, post: { security: [{ bearerAuth: [] }] } },
  '/api/simulations': { get: { security: [{ bearerAuth: [] }] }, post: { security: [{ bearerAuth: [] }] } },
  '/api/progress': { get: { security: [{ bearerAuth: [] }] }, post: { security: [{ bearerAuth: [] }] } },
  '/api/recommendations': { get: { security: [{ bearerAuth: [] }] }, post: { security: [{ bearerAuth: [] }] } },
  '/api/recommendations/{id}': { patch: { security: [{ bearerAuth: [] }], summary: 'Update exercise completion status' } },
  '/api/resources': { get: { security: [{ bearerAuth: [] }], summary: 'Search the shared JavaScript knowledge resources' } },
  '/api/ai/{task}': { post: { security: [{ bearerAuth: [] }], summary: 'Route request to the relevant LangGraph agent' } }
}, components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer' } } } }));

app.use('/api', requireAuth);
app.get('/api/auth/verify', asyncRoute(async (req, res) => res.json({ uid: uid(req), verified: true })));
app.get('/api/profile', asyncRoute(async (req, res) => {
  const userId = uid(req); const ref = firestore().collection('users').doc(userId); const doc = await ref.get();
  return res.json(doc.exists ? { id: doc.id, ...doc.data() } : { id: userId });
}));
app.put('/api/profile', asyncRoute(async (req, res) => {
  const userId = uid(req); const parsed = z.object({ displayName: z.string().max(100).optional(), experience: z.string().max(40).optional(), language: z.enum(['javascript', 'python']).optional(), goals: z.array(z.string().max(100)).max(10).optional(), onboardingComplete: z.boolean().optional() }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'validation', message: 'Profile fields are invalid.' } });
  await firestore().collection('users').doc(userId).set({ ...parsed.data, updatedAt: new Date().toISOString() }, { merge: true });
  return res.json({ ok: true, ...parsed.data });
}));
app.get('/api/sessions', asyncRoute(async (req, res) => res.json(await listRecords(uid(req), 'coding_sessions'))));
app.post('/api/sessions', asyncRoute(async (req, res) => {
  const parsed = codeSchema.safeParse(req.body); if (!parsed.success) return res.status(400).json({ error: { code: 'validation', message: 'A code string up to 50 KB is required.' } });
  return res.status(201).json(await addRecord(uid(req), 'coding_sessions', { code: parsed.data.code, input: parsed.data.input || [], title: parsed.data.title || 'Untitled session', language: 'javascript' }));
}));
app.get('/api/sessions/:id', asyncRoute(async (req, res) => {
  const doc = await userCollection(uid(req), 'coding_sessions').doc(routeId(req.params.id)).get();
  if (!doc.exists) return res.status(404).json({ error: { code: 'not_found', message: 'Session not found.' } });
  return res.json({ id: doc.id, ...doc.data() });
}));
app.post('/api/execute', asyncRoute(async (req, res) => {
  const parsed = codeSchema.safeParse(req.body); if (!parsed.success) return res.status(400).json({ error: { code: 'validation', message: 'A code string up to 50 KB is required.' } });
  const result = await executeJavaScript(parsed.data.code, parsed.data.input || []);
  const record = await addRecord(uid(req), 'coding_sessions', { code: parsed.data.code, input: parsed.data.input || [], title: parsed.data.title || 'Run session', language: 'javascript', output: result.output, error: result.error || null, ok: result.ok });
  const trace = await addRecord(uid(req), 'execution_traces', { sessionId: record.id, events: result.trace, truncated: result.truncated });
  await userCollection(uid(req), 'coding_sessions').doc(record.id).update({ traceId: trace.id });
  return res.json({ ...result, sessionId: record.id, traceId: trace.id });
}));
app.get('/api/traces/:id', asyncRoute(async (req, res) => {
  const doc = await userCollection(uid(req), 'execution_traces').doc(routeId(req.params.id)).get();
  if (!doc.exists) return res.status(404).json({ error: { code: 'not_found', message: 'Trace not found.' } });
  return res.json({ id: doc.id, ...doc.data() });
}));
app.post('/api/predictions', asyncRoute(async (req, res) => {
  const parsed = z.object({ code: z.string().min(1).max(50_000), prediction: z.string().max(10_000) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'validation', message: 'Code and prediction are required.' } });
  // Execution begins only after the prediction request has been accepted.
  const result = await executeJavaScript(parsed.data.code);
  const correct = result.ok && parsed.data.prediction.trim() === result.output.trim();
  const concepts = analyzeConcepts(parsed.data.code);
  const record = await addRecord(uid(req), 'predictions', { code: parsed.data.code, prediction: parsed.data.prediction, actual: result.output, correct, concepts, executionError: result.error || null });
  const trace = await addRecord(uid(req), 'execution_traces', { predictionId: record.id, events: result.trace, truncated: result.truncated });
  await userCollection(uid(req), 'predictions').doc(record.id).update({ traceId: trace.id });
  for (const concept of concepts) await addRecord(uid(req), 'learning_progress', { kind: 'prediction', predictionId: record.id, concept, correct });
  return res.status(201).json({ ...record, traceId: trace.id, trace: result.trace });
}));
app.get('/api/predictions', asyncRoute(async (req, res) => res.json(await listRecords(uid(req), 'predictions'))));

const collections: Record<string, string> = { misconceptions: 'misconceptions', conversations: 'ai_conversations', tests: 'test_cases', simulations: 'simulations', progress: 'learning_progress', recommendations: 'learning_recommendations' };
for (const [route, collection] of Object.entries(collections)) {
  app.get(`/api/${route}`, asyncRoute(async (req, res) => res.json(await listRecords(uid(req), collection))));
  app.post(`/api/${route}`, asyncRoute(async (req, res) => {
    const parsed = dataSchema.safeParse(req.body); if (!parsed.success) return res.status(400).json({ error: { code: 'validation', message: 'Request data must be a JSON object.' } });
    return res.status(201).json(await addRecord(uid(req), collection, parsed.data));
  }));
}
app.patch('/api/recommendations/:id', asyncRoute(async (req, res) => {
  const record = userCollection(uid(req), 'learning_recommendations').doc(routeId(req.params.id)); const doc = await record.get();
  if (!doc.exists) return res.status(404).json({ error: { code: 'not_found', message: 'Recommendation not found.' } });
  const completed = z.object({ completed: z.boolean() }).safeParse(req.body); if (!completed.success) return res.status(400).json({ error: { code: 'validation', message: 'completed must be boolean.' } });
  await record.update({ completed: completed.data.completed, updatedAt: new Date().toISOString() });
  await userCollection(uid(req), 'learning_progress').doc(`exercise-${routeId(req.params.id)}`).set({ kind: 'exercise', recommendationId: routeId(req.params.id), title: doc.data()?.title || 'Exercise', completed: completed.data.completed, updatedAt: new Date().toISOString() }, { merge: true });
  return res.json({ ok: true });
}));

app.post('/api/ai/:task', asyncRoute(async (req, res) => {
  const parsed = dataSchema.safeParse(req.body); if (!parsed.success) return res.status(400).json({ error: { code: 'validation', message: 'Request must be a JSON object.' } });
  const conversation = req.params.task === 'tutor' ? await listRecords(uid(req), 'ai_conversations', 12) : [];
  const endpoint = `${process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000'}/invoke`;
  const response = await fetch(endpoint, { method: 'POST', headers: { 'content-type': 'application/json', 'x-service-key': process.env.AI_SERVICE_SECRET || '' }, body: JSON.stringify({ task: req.params.task, user_id: uid(req), payload: parsed.data, conversation }) });
  if (!response.ok) return res.status(502).json({ error: { code: 'ai_service', message: 'AI service request failed. Check that the AI service is running.' } });
  const result = await response.json() as Record<string, unknown>;
  if (req.params.task === 'tutor') await addRecord(uid(req), 'ai_conversations', { question: parsed.data.question || '', answer: result, code: parsed.data.code || '' });
  return res.json(result);
}));

const resources = JSON.parse(readFileSync(new URL('../../knowledge/resources.json', import.meta.url), 'utf-8')) as { id: string; title: string; topic: string; summary: string; example: string; mistake: string; detail: string }[];
app.get('/api/resources', (req, res) => {
  const query = String(req.query.q || '').toLowerCase();
  return res.json(resources.filter((item) => !query || `${item.title} ${item.topic} ${item.summary} ${item.mistake}`.toLowerCase().includes(query)));
});

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const status = Number((error as { status?: number })?.status || 500);
  const message = error instanceof Error ? error.message : 'Unexpected server error.';
  if (status >= 500) console.error('API request failed:', message.slice(0, 300));
  return res.status(status).json({ error: { code: status >= 500 ? 'server_error' : 'request_error', message: status >= 500 ? 'The request could not be completed.' : message } });
});

if (process.env.NODE_ENV !== 'test') app.listen(port, () => console.info(`CodeFlow API listening on ${port}`));
export { app };
