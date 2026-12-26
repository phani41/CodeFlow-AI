import { auth } from './firebase';
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';
export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null;
  const response = await fetch(`${API_URL}${path}`, { ...options, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...options.headers } });
  let body: unknown;
  try { body = await response.json(); } catch { body = null; }
  if (!response.ok) {
    const message = (body as { error?: { message?: string }; detail?: string } | null)?.error?.message || (body as { detail?: string } | null)?.detail || `Request failed (${response.status})`;
    throw new Error(message);
  }
  return body as T;
}
export type TraceEvent = { step: number; kind: string; line?: number; name?: string; value?: unknown; iteration?: number; variables?: Record<string, unknown>; callStack?: string[] };
export type Execution = { ok: boolean; output: string; error?: string; trace: TraceEvent[]; traceId: string; sessionId: string; truncated: boolean };
export type RecordData = { id: string; createdAt?: string; [key: string]: any };
