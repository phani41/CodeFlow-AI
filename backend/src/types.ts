import type { Request } from 'express';
import type { Firestore } from 'firebase-admin/firestore';

export interface AuthRequest extends Request { uid?: string }
export interface TraceEvent { step: number; kind: string; line?: number; name?: string; value?: unknown; iteration?: number; variables?: Record<string, unknown>; callStack?: string[] }
export interface ExecutionResult { ok: boolean; output: string; error?: string; trace: TraceEvent[]; truncated: boolean }
export interface AppServices { db: Firestore }
