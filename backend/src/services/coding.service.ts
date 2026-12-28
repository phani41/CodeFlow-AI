import { resolveLanguageRuntime } from '../config/runtimes.js';
import { getSupabaseClient } from '../config/supabase.js';
import { AppError, mapDatabaseError } from '../middleware/errorHandler.js';
import type { CursorPage, TraceEvent } from '../types.js';
import type { Database, Json } from '../types/database.types.js';
import { buildCursorFilter, decodeCursor, finalizeCursorPage } from '../utils/pagination.js';
import { executeJavaScript, instrumentJavaScriptForBrowser } from './execution.js';

type SessionRow = Database['public']['Tables']['coding_sessions']['Row'];
type TraceRow = Database['public']['Tables']['execution_traces']['Row'];
type SnippetRow = Database['public']['Tables']['saved_snippets']['Row'];

export interface CodingSessionDto {
  id: string;
  title: string;
  kind: 'Playground' | 'Prediction' | 'Bug Replay' | 'Simulator' | 'Visualizer';
  language: string;
  code: string;
  input: unknown[];
  output: string | null;
  errorMessage: string | null;
  executionStatus: 'Completed' | 'Runtime Error' | 'Simulated';
  predictionResult: 'Correct' | 'Incorrect' | 'Not Predicted' | null;
  topicId: string | null;
  projectId: string | null;
  runtimeVersion: string | null;
  framework: string | null;
  exitCode: number | null;
  startedAt: string;
  completedAt: string | null;
  durationMs: number | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface ExecutionTraceDto {
  id: string;
  sessionId: string | null;
  title: string;
  language: string;
  code: string;
  steps: unknown[];
  truncated: boolean;
  createdAt: string;
}

export interface SavedSnippetDto {
  id: string;
  title: string;
  filename: string;
  description: string;
  visibility: 'private' | 'unlisted' | 'public';
  language: string;
  code: string;
  defaultInput: string;
  isDraft: boolean;
  createdAt: string;
  updatedAt: string;
}

function normalizeDisplayLanguage(value: string): string {
  return resolveLanguageRuntime(value)?.displayName ?? value;
}

function mapSessionRow(row: SessionRow): CodingSessionDto {
  return {
    id: row.id,
    title: row.title,
    kind: row.kind as CodingSessionDto['kind'],
    language: row.language,
    code: row.code,
    input: Array.isArray(row.input) ? row.input : [],
    output: row.output,
    errorMessage: row.error_message,
    executionStatus: row.execution_status as CodingSessionDto['executionStatus'],
    predictionResult: (row.prediction_result as CodingSessionDto['predictionResult']) ?? null,
    topicId: row.topic_id,
    projectId: row.project_id,
    runtimeVersion: row.runtime_version,
    framework: row.framework,
    exitCode: row.exit_code,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    durationMs: row.duration_ms,
    metadata:
      row.metadata && typeof row.metadata === 'object' && !Array.isArray(row.metadata)
        ? (row.metadata as Record<string, unknown>)
        : {},
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapTraceRow(row: TraceRow): ExecutionTraceDto {
  return {
    id: row.id,
    sessionId: row.session_id,
    title: row.title,
    language: row.language,
    code: row.code,
    steps: Array.isArray(row.steps) ? row.steps : [],
    truncated: row.truncated,
    createdAt: row.created_at,
  };
}

function mapSnippetRow(row: SnippetRow): SavedSnippetDto {
  return {
    id: row.id,
    title: row.title,
    filename: row.filename,
    description: row.description,
    visibility: row.visibility as SavedSnippetDto['visibility'],
    language: row.language,
    code: row.code,
    defaultInput: row.default_input,
    isDraft: row.is_draft,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listCodingSessions(
  profileId: string,
  params: {
    limit: number;
    cursor?: string;
    sortOrder?: 'asc' | 'desc';
    kind?: string;
    executionStatus?: string;
    language?: string;
    q?: string;
  }
): Promise<CursorPage<CodingSessionDto>> {
  const supabase = getSupabaseClient();
  const sortOrder = params.sortOrder ?? 'desc';
  const ascending = sortOrder === 'asc';
  const decoded = decodeCursor(params.cursor);
  if (params.cursor && !decoded) {
    throw new AppError(400, 'validation', 'Invalid pagination cursor.');
  }

  let query = supabase
    .from('coding_sessions')
    .select('*')
    .eq('user_id', profileId)
    .order('created_at', { ascending })
    .order('id', { ascending })
    .limit(params.limit + 1);

  if (params.kind) query = query.eq('kind', params.kind);
  if (params.executionStatus) query = query.eq('execution_status', params.executionStatus);
  if (params.language) query = query.eq('language', params.language);
  if (params.q?.trim()) {
    const safeQ = params.q.trim().replaceAll('%', '').replaceAll(',', '');
    query = query.or(`title.ilike.%${safeQ}%,code.ilike.%${safeQ}%`);
  }
  if (decoded) {
    query = query.or(buildCursorFilter(decoded, 'created_at', sortOrder));
  }

  const { data, error } = await query;
  if (error) throw mapDatabaseError(error, 'Failed to query coding sessions.');

  return finalizeCursorPage(data ?? [], params.limit, 'created_at', 'id', mapSessionRow);
}

export async function getCodingSessionById(profileId: string, sessionId: string): Promise<CodingSessionDto> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('coding_sessions')
    .select('*')
    .eq('id', sessionId)
    .maybeSingle();

  if (error) throw mapDatabaseError(error, 'Failed to load coding session.');
  if (!data) throw new AppError(404, 'not_found', 'Coding session not found.');
  if (data.user_id !== profileId) {
    throw new AppError(403, 'forbidden', 'You do not have permission to access this coding session.');
  }

  return mapSessionRow(data);
}

export async function createCodingSession(
  profileId: string,
  clerkUserId: string,
  input: {
    title: string;
    kind: 'Playground' | 'Prediction' | 'Bug Replay' | 'Simulator' | 'Visualizer';
    language: string;
    code: string;
    input: unknown[];
    output?: string | null;
    errorMessage?: string | null;
    executionStatus: 'Completed' | 'Runtime Error' | 'Simulated';
    predictionResult?: 'Correct' | 'Incorrect' | 'Not Predicted' | null;
    topicId?: string | null;
    durationMs?: number | null;
    metadata: Record<string, unknown>;
    steps?: Record<string, unknown>[];
    truncated?: boolean;
  }
): Promise<{ session: CodingSessionDto; trace?: ExecutionTraceDto }> {
  const supabase = getSupabaseClient();

  if (input.steps !== undefined) {
    const { data: rpcData, error: rpcErr } = await supabase.rpc('rpc_record_execution_bundle', {
      p_user_id: profileId,
      p_clerk_user_id: clerkUserId,
      p_title: input.title,
      p_kind: input.kind,
      p_language: normalizeDisplayLanguage(input.language),
      p_code: input.code,
      p_input: input.input as Json,
      p_output: (input.output ?? null) as unknown as string,
      p_error_message: (input.errorMessage ?? null) as unknown as string,
      p_execution_status: input.executionStatus,
      p_prediction_result: (input.predictionResult ?? null) as unknown as string,
      p_steps: input.steps as Json,
      p_truncated: Boolean(input.truncated),
    });

    if (rpcErr) throw mapDatabaseError(rpcErr, 'Failed to record coding session and trace.');
    const bundle = rpcData as { session: SessionRow; trace: TraceRow };
    return {
      session: mapSessionRow(bundle.session),
      trace: mapTraceRow(bundle.trace),
    };
  }

  const nowIso = new Date().toISOString();
  const { data, error } = await supabase
    .from('coding_sessions')
    .insert({
      user_id: profileId,
      clerk_user_id: clerkUserId,
      title: input.title,
      kind: input.kind,
      language: normalizeDisplayLanguage(input.language),
      code: input.code,
      input: input.input as unknown as NonNullable<Json>,
      output: input.output ?? null,
      error_message: input.errorMessage ?? null,
      execution_status: input.executionStatus,
      prediction_result: input.predictionResult ?? null,
      topic_id: input.topicId ?? null,
      started_at: nowIso,
      completed_at: nowIso,
      duration_ms: input.durationMs ?? null,
      metadata: input.metadata as unknown as NonNullable<Json>,
    })
    .select('*')
    .single();

  if (error) throw mapDatabaseError(error, 'Failed to save coding session.');
  return { session: mapSessionRow(data) };
}

export async function deleteCodingSession(profileId: string, sessionId: string): Promise<void> {
  await getCodingSessionById(profileId, sessionId);
  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from('coding_sessions')
    .delete()
    .eq('id', sessionId)
    .eq('user_id', profileId);

  if (error) throw mapDatabaseError(error, 'Failed to delete coding session.');
}

export function instrumentCodeForBrowser(code: string) {
  return instrumentJavaScriptForBrowser(code);
}

export async function executeAndPersistCode(
  profileId: string,
  clerkUserId: string,
  input: {
    code: string;
    input: unknown[];
    stdin?: string;
    includeTrace?: boolean;
    title: string;
    kind: 'Playground' | 'Prediction' | 'Bug Replay' | 'Simulator' | 'Visualizer';
    language: string;
  }
) {
  const runtime = resolveLanguageRuntime(input.language);
  const displayLanguage = runtime?.displayName ?? input.language;
  const result = await executeJavaScript(
    input.code,
    input.input,
    runtime?.id ?? input.language,
    {
      stdin: input.stdin,
      includeTrace: input.includeTrace,
    }
  );
  const supabase = getSupabaseClient();

  const { data: rpcData, error: rpcErr } = await supabase.rpc('rpc_record_execution_bundle', {
    p_user_id: profileId,
    p_clerk_user_id: clerkUserId,
    p_title: input.title,
    p_kind: input.kind,
    p_language: displayLanguage,
    p_code: input.code,
    p_input: (input.stdin ? [input.stdin] : input.input) as Json,
    p_output: result.output,
    p_error_message: (result.error ?? null) as unknown as string,
    p_execution_status: result.ok ? 'Completed' : 'Runtime Error',
    p_prediction_result: (null as unknown as string),
    p_steps: result.trace as unknown as Json,
    p_truncated: result.truncated,
  });

  if (rpcErr) throw mapDatabaseError(rpcErr, 'Execution finished, but saving the trace failed.');

  const bundle = rpcData as { session: SessionRow; trace: TraceRow };
  return {
    ok: result.ok,
    status: result.status ?? (result.ok ? 'completed' : 'runtime_error'),
    output: result.output,
    error: result.error,
    compileOutput: result.compileOutput ?? '',
    runtimeError: result.runtimeError ?? '',
    executionTimeSec: result.executionTimeSec ?? null,
    memoryKb: result.memoryKb ?? null,
    trace: result.trace as TraceEvent[],
    truncated: result.truncated,
    sessionId: bundle.session.id,
    traceId: bundle.trace.id,
  };
}

export async function listExecutionTraces(
  profileId: string,
  params: { limit: number; cursor?: string; sortOrder?: 'asc' | 'desc' }
): Promise<CursorPage<ExecutionTraceDto>> {
  const supabase = getSupabaseClient();
  const sortOrder = params.sortOrder ?? 'desc';
  const ascending = sortOrder === 'asc';
  const decoded = decodeCursor(params.cursor);
  if (params.cursor && !decoded) {
    throw new AppError(400, 'validation', 'Invalid pagination cursor.');
  }

  let query = supabase
    .from('execution_traces')
    .select('*')
    .eq('user_id', profileId)
    .order('created_at', { ascending })
    .order('id', { ascending })
    .limit(params.limit + 1);

  if (decoded) {
    query = query.or(buildCursorFilter(decoded, 'created_at', sortOrder));
  }

  const { data, error } = await query;
  if (error) throw mapDatabaseError(error, 'Failed to query execution traces.');

  return finalizeCursorPage(data ?? [], params.limit, 'created_at', 'id', mapTraceRow);
}

export async function getExecutionTraceById(profileId: string, traceId: string): Promise<ExecutionTraceDto> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('execution_traces')
    .select('*')
    .eq('id', traceId)
    .maybeSingle();

  if (error) throw mapDatabaseError(error, 'Failed to fetch execution trace.');
  if (!data) throw new AppError(404, 'not_found', 'Execution trace not found.');
  if (data.user_id !== profileId) {
    throw new AppError(403, 'forbidden', 'You do not have permission to access this trace.');
  }

  return mapTraceRow(data);
}

export async function listSavedSnippets(
  profileId: string,
  params: { limit: number; cursor?: string; sortOrder?: 'asc' | 'desc' }
): Promise<CursorPage<SavedSnippetDto>> {
  const supabase = getSupabaseClient();
  const sortOrder = params.sortOrder ?? 'desc';
  const ascending = sortOrder === 'asc';
  const decoded = decodeCursor(params.cursor);
  if (params.cursor && !decoded) {
    throw new AppError(400, 'validation', 'Invalid pagination cursor.');
  }

  let query = supabase
    .from('saved_snippets')
    .select('*')
    .eq('user_id', profileId)
    .eq('is_draft', false)
    .order('updated_at', { ascending })
    .order('id', { ascending })
    .limit(params.limit + 1);

  if (decoded) {
    query = query.or(buildCursorFilter(decoded, 'updated_at', sortOrder));
  }

  const { data, error } = await query;
  if (error) throw mapDatabaseError(error, 'Failed to query saved snippets.');

  return finalizeCursorPage(data ?? [], params.limit, 'updated_at', 'id', mapSnippetRow);
}

export async function getDraftSnippet(profileId: string): Promise<SavedSnippetDto | null> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('saved_snippets')
    .select('*')
    .eq('user_id', profileId)
    .eq('is_draft', true)
    .maybeSingle();

  if (error) throw mapDatabaseError(error, 'Failed to load draft snippet.');
  return data ? mapSnippetRow(data) : null;
}

export async function upsertDraftSnippet(
  profileId: string,
  clerkUserId: string,
  input: {
    title: string;
    filename: string;
    language: string;
    code: string;
    defaultInput: string;
  }
): Promise<SavedSnippetDto> {
  const supabase = getSupabaseClient();
  const normalizedLanguage = normalizeDisplayLanguage(input.language);
  const { data: existing, error: selErr } = await supabase
    .from('saved_snippets')
    .select('*')
    .eq('user_id', profileId)
    .eq('is_draft', true)
    .maybeSingle();

  if (selErr) throw mapDatabaseError(selErr, 'Failed to inspect draft snippet.');

  if (existing) {
    const { data: updated, error: updErr } = await supabase
      .from('saved_snippets')
      .update({
        title: input.title,
        filename: input.filename,
        language: normalizedLanguage,
        code: input.code,
        default_input: input.defaultInput,
      })
      .eq('id', existing.id)
      .eq('user_id', profileId)
      .select('*')
      .single();

    if (updErr) throw mapDatabaseError(updErr, 'Failed to update playground draft.');
    return mapSnippetRow(updated);
  }

  const { data: inserted, error: insErr } = await supabase
    .from('saved_snippets')
    .insert({
      user_id: profileId,
      clerk_user_id: clerkUserId,
      title: input.title,
      filename: input.filename,
      language: normalizedLanguage,
      code: input.code,
      default_input: input.defaultInput,
      is_draft: true,
    })
    .select('*')
    .single();

  if (insErr) throw mapDatabaseError(insErr, 'Failed to save playground draft.');
  return mapSnippetRow(inserted);
}

export async function createSavedSnippet(
  profileId: string,
  clerkUserId: string,
  input: {
    title: string;
    filename: string;
    description?: string;
    visibility?: 'private' | 'unlisted' | 'public';
    language: string;
    code: string;
    defaultInput: string;
    isDraft?: boolean;
  }
): Promise<SavedSnippetDto> {
  if (input.isDraft) {
    return upsertDraftSnippet(profileId, clerkUserId, input);
  }

  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('saved_snippets')
    .insert({
      user_id: profileId,
      clerk_user_id: clerkUserId,
      title: input.title,
      filename: input.filename,
      description: input.description ?? '',
      visibility: input.visibility ?? 'private',
      language: normalizeDisplayLanguage(input.language),
      code: input.code,
      default_input: input.defaultInput,
      is_draft: false,
    })
    .select('*')
    .single();

  if (error) throw mapDatabaseError(error, 'Failed to create snippet.');
  return mapSnippetRow(data);
}

export async function updateSavedSnippet(
  profileId: string,
  snippetId: string,
  input: {
    title?: string;
    filename?: string;
    description?: string;
    visibility?: 'private' | 'unlisted' | 'public';
    language?: string;
    code?: string;
    defaultInput?: string;
  }
): Promise<SavedSnippetDto> {
  const supabase = getSupabaseClient();
  const { data: existing, error: selErr } = await supabase
    .from('saved_snippets')
    .select('*')
    .eq('id', snippetId)
    .maybeSingle();

  if (selErr) throw mapDatabaseError(selErr, 'Failed to locate snippet.');
  if (!existing) throw new AppError(404, 'not_found', 'Snippet not found.');
  if (existing.user_id !== profileId) {
    throw new AppError(403, 'forbidden', 'You do not have permission to update this snippet.');
  }

  const patch: Database['public']['Tables']['saved_snippets']['Update'] = {};
  if (input.title !== undefined) patch.title = input.title;
  if (input.filename !== undefined) patch.filename = input.filename;
  if (input.description !== undefined) patch.description = input.description;
  if (input.visibility !== undefined) patch.visibility = input.visibility;
  if (input.language !== undefined) patch.language = normalizeDisplayLanguage(input.language);
  if (input.code !== undefined) patch.code = input.code;
  if (input.defaultInput !== undefined) patch.default_input = input.defaultInput;

  const { data: updated, error: updErr } = await supabase
    .from('saved_snippets')
    .update(patch)
    .eq('id', snippetId)
    .eq('user_id', profileId)
    .select('*')
    .single();

  if (updErr) throw mapDatabaseError(updErr, 'Failed to update snippet.');
  return mapSnippetRow(updated);
}

export async function deleteSavedSnippet(profileId: string, snippetId: string): Promise<void> {
  const supabase = getSupabaseClient();
  const { data: existing, error: selErr } = await supabase
    .from('saved_snippets')
    .select('id, user_id')
    .eq('id', snippetId)
    .maybeSingle();

  if (selErr) throw mapDatabaseError(selErr, 'Failed to locate snippet.');
  if (!existing) throw new AppError(404, 'not_found', 'Snippet not found.');
  if (existing.user_id !== profileId) {
    throw new AppError(403, 'forbidden', 'You do not have permission to delete this snippet.');
  }

  const { error: delErr } = await supabase
    .from('saved_snippets')
    .delete()
    .eq('id', snippetId)
    .eq('user_id', profileId);

  if (delErr) throw mapDatabaseError(delErr, 'Failed to delete snippet.');
}
