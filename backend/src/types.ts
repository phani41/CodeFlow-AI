import type { Request } from 'express';

export interface VerifiedClerkContext {
  clerkUserId: string;
  profileId: string;
  sessionId: string | null;
}

export interface AuthRequest extends Request {
  authContext?: VerifiedClerkContext;
}

export interface TraceEvent {
  step: number;
  kind: string;
  line?: number;
  name?: string;
  value?: unknown;
  iteration?: number;
  variables?: Record<string, unknown>;
  callStack?: string[];
}

export interface ExecutionResult {
  ok: boolean;
  status?:
    | 'completed'
    | 'compile_error'
    | 'runtime_error'
    | 'timed_out'
    | 'stopped'
    | 'unavailable'
    | 'preview_ready'
    | 'editor_only';
  output: string;
  error?: string;
  compileOutput?: string;
  runtimeError?: string;
  executionTimeSec?: number | null;
  memoryKb?: number | null;
  trace: TraceEvent[];
  truncated: boolean;
}

export interface CursorPage<T> {
  items: T[];
  nextCursor: string | null;
  hasMore: boolean;
}
