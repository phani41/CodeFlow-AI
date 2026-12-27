import { getSupabaseClient } from '../config/supabase.js';
import { AppError, mapDatabaseError } from '../middleware/errorHandler.js';
import type { CursorPage, TraceEvent } from '../types.js';
import type { Database, Json } from '../types/database.types.js';
import { buildCursorFilter, decodeCursor, finalizeCursorPage } from '../utils/pagination.js';
import { analyzeConcepts } from './concepts.js';
import { executeJavaScript } from './execution.js';

type PredictionRow = Database['public']['Tables']['prediction_records']['Row'];
type MisconceptionRow = Database['public']['Tables']['misconceptions']['Row'];
type TestRunRow = Database['public']['Tables']['test_runs']['Row'];
type SessionRow = Database['public']['Tables']['coding_sessions']['Row'];
type TraceRow = Database['public']['Tables']['execution_traces']['Row'];

export interface PredictionDto {
  id: string;
  challengeId: string;
  sessionId: string | null;
  traceId: string | null;
  title: string;
  code: string;
  userPrediction: string;
  actualOutput: string;
  correct: boolean;
  concept: string;
  explanation: string;
  createdAt: string;
}

export interface MisconceptionDto {
  id: string;
  slug: string;
  title: string;
  category: 'loops' | 'variables' | 'conditions' | 'functions' | 'arrays';
  description: string;
  severity: 'High' | 'Moderate' | 'Low';
  frequency: number;
  status: 'Needs Review' | 'Improving' | 'Resolved';
  evidence: unknown[];
  recommendedExercises: unknown[];
  createdAt: string;
  updatedAt: string;
}

export interface TestRunDto {
  id: string;
  title: string;
  code: string;
  cases: unknown[];
  passedCount: number;
  failedCount: number;
  createdAt: string;
  updatedAt: string;
}

function mapPredictionRow(row: PredictionRow): PredictionDto {
  return {
    id: row.id,
    challengeId: row.challenge_slug,
    sessionId: row.session_id,
    traceId: row.trace_id,
    title: row.title,
    code: row.code,
    userPrediction: row.user_prediction,
    actualOutput: row.actual_output,
    correct: row.correct,
    concept: row.concept,
    explanation: row.explanation,
    createdAt: row.created_at,
  };
}

function mapMisconceptionRow(row: MisconceptionRow): MisconceptionDto {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    category: row.category as MisconceptionDto['category'],
    description: row.description,
    severity: row.severity as MisconceptionDto['severity'],
    frequency: row.frequency,
    status: row.status as MisconceptionDto['status'],
    evidence: Array.isArray(row.evidence) ? row.evidence : [],
    recommendedExercises: Array.isArray(row.recommended_exercises) ? row.recommended_exercises : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapTestRunRow(row: TestRunRow): TestRunDto {
  return {
    id: row.id,
    title: row.title,
    code: row.code,
    cases: Array.isArray(row.cases) ? row.cases : [],
    passedCount: row.passed_count,
    failedCount: row.failed_count,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listPredictions(
  profileId: string,
  params: { limit: number; cursor?: string; sortOrder?: 'asc' | 'desc' }
): Promise<CursorPage<PredictionDto>> {
  const supabase = getSupabaseClient();
  const sortOrder = params.sortOrder ?? 'desc';
  const ascending = sortOrder === 'asc';
  const decoded = decodeCursor(params.cursor);
  if (params.cursor && !decoded) {
    throw new AppError(400, 'validation', 'Invalid pagination cursor.');
  }

  let query = supabase
    .from('prediction_records')
    .select('*')
    .eq('user_id', profileId)
    .order('created_at', { ascending })
    .order('id', { ascending })
    .limit(params.limit + 1);

  if (decoded) {
    query = query.or(buildCursorFilter(decoded, 'created_at', sortOrder));
  }

  const { data, error } = await query;
  if (error) throw mapDatabaseError(error, 'Failed to query prediction history.');

  return finalizeCursorPage(data ?? [], params.limit, 'created_at', 'id', mapPredictionRow);
}

export async function submitPrediction(
  profileId: string,
  clerkUserId: string,
  input: {
    challengeSlug: string;
    title: string;
    code: string;
    userPrediction?: string;
    prediction?: string;
    actualOutput?: string;
    correct?: boolean;
    concept?: string;
    explanation?: string;
    language: 'JavaScript' | 'Python' | 'TypeScript';
    steps?: Record<string, unknown>[];
    truncated?: boolean;
    errorMessage?: string | null;
  }
) {
  const userPrediction = (input.userPrediction ?? input.prediction ?? '').trim();
  let actualOutput = input.actualOutput;
  let correct = input.correct;
  let trace: TraceEvent[] = (input.steps as TraceEvent[] | undefined) ?? [];
  let truncated = Boolean(input.truncated);
  let errorMessage: string | null = input.errorMessage ?? null;

  if (actualOutput === undefined) {
    const execResult = await executeJavaScript(input.code, [], input.language);
    actualOutput = execResult.output;
    correct = execResult.ok && userPrediction === execResult.output.trim();
    trace = execResult.trace;
    truncated = execResult.truncated;
    errorMessage = execResult.error ?? null;
  } else if (correct === undefined) {
    correct = !errorMessage && userPrediction === actualOutput.trim();
  }

  let detectedConcepts: string[] = [];
  try {
    detectedConcepts = analyzeConcepts(input.code);
  } catch {
    detectedConcepts = [];
  }

  const concept = input.concept ?? detectedConcepts[0] ?? 'fundamentals';
  const supabase = getSupabaseClient();

  const { data: rpcData, error: rpcErr } = await supabase.rpc('rpc_record_prediction_bundle', {
    p_user_id: profileId,
    p_clerk_user_id: clerkUserId,
    p_challenge_slug: input.challengeSlug,
    p_title: input.title,
    p_code: input.code,
    p_user_prediction: userPrediction,
    p_actual_output: actualOutput,
    p_correct: Boolean(correct),
    p_concept: concept,
    p_explanation: input.explanation ?? '',
    p_language: input.language,
    p_steps: trace as unknown as Json,
    p_truncated: truncated,
    p_error_message: errorMessage ?? undefined,
  });

  if (rpcErr) throw mapDatabaseError(rpcErr, 'Failed to persist prediction record.');

  const bundle = rpcData as {
    prediction: PredictionRow;
    session: SessionRow;
    trace: TraceRow;
  };

  return {
    ...mapPredictionRow(bundle.prediction),
    concepts: detectedConcepts,
    trace,
  };
}

export async function listMisconceptions(
  profileId: string,
  params: {
    limit: number;
    cursor?: string;
    sortOrder?: 'asc' | 'desc';
    category?: string;
    status?: string;
  }
): Promise<CursorPage<MisconceptionDto>> {
  const supabase = getSupabaseClient();
  const sortOrder = params.sortOrder ?? 'desc';
  const ascending = sortOrder === 'asc';
  const decoded = decodeCursor(params.cursor);
  if (params.cursor && !decoded) {
    throw new AppError(400, 'validation', 'Invalid pagination cursor.');
  }

  let query = supabase
    .from('misconceptions')
    .select('*')
    .eq('user_id', profileId)
    .order('created_at', { ascending })
    .order('id', { ascending })
    .limit(params.limit + 1);

  if (params.category) query = query.eq('category', params.category);
  if (params.status) query = query.eq('status', params.status);
  if (decoded) {
    query = query.or(buildCursorFilter(decoded, 'created_at', sortOrder));
  }

  const { data, error } = await query;
  if (error) throw mapDatabaseError(error, 'Failed to query misconceptions.');

  return finalizeCursorPage(data ?? [], params.limit, 'created_at', 'id', mapMisconceptionRow);
}

export async function upsertMisconception(
  profileId: string,
  clerkUserId: string,
  input: {
    slug: string;
    title: string;
    category: 'loops' | 'variables' | 'conditions' | 'functions' | 'arrays';
    description: string;
    severity: 'High' | 'Moderate' | 'Low';
    frequency: number;
    status: 'Needs Review' | 'Improving' | 'Resolved';
    evidence: Record<string, unknown>[];
    recommendedExercises: Record<string, unknown>[];
  }
): Promise<MisconceptionDto> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('misconceptions')
    .upsert(
      {
        user_id: profileId,
        clerk_user_id: clerkUserId,
        slug: input.slug,
        title: input.title,
        category: input.category,
        description: input.description,
        severity: input.severity,
        frequency: input.frequency,
        status: input.status,
        evidence: input.evidence as unknown as NonNullable<Json>,
        recommended_exercises: input.recommendedExercises as unknown as NonNullable<Json>,
      },
      { onConflict: 'user_id,slug' }
    )
    .select('*')
    .single();

  if (error) throw mapDatabaseError(error, 'Failed to upsert misconception.');
  return mapMisconceptionRow(data);
}

export async function updateMisconceptionStatus(
  profileId: string,
  misconceptionId: string,
  status: 'Needs Review' | 'Improving' | 'Resolved'
): Promise<MisconceptionDto> {
  const supabase = getSupabaseClient();
  const { data: existing, error: selErr } = await supabase
    .from('misconceptions')
    .select('id, user_id')
    .eq('id', misconceptionId)
    .maybeSingle();

  if (selErr) throw mapDatabaseError(selErr, 'Failed to locate misconception.');
  if (!existing) throw new AppError(404, 'not_found', 'Misconception record not found.');
  if (existing.user_id !== profileId) {
    throw new AppError(403, 'forbidden', 'You do not have permission to update this misconception.');
  }

  const { data: updated, error: updErr } = await supabase
    .from('misconceptions')
    .update({ status })
    .eq('id', misconceptionId)
    .eq('user_id', profileId)
    .select('*')
    .single();

  if (updErr) throw mapDatabaseError(updErr, 'Failed to update misconception status.');
  return mapMisconceptionRow(updated);
}

export async function deleteMisconception(profileId: string, misconceptionId: string): Promise<void> {
  const supabase = getSupabaseClient();
  const { data: existing, error: selErr } = await supabase
    .from('misconceptions')
    .select('id, user_id')
    .eq('id', misconceptionId)
    .maybeSingle();

  if (selErr) throw mapDatabaseError(selErr, 'Failed to locate misconception.');
  if (!existing) throw new AppError(404, 'not_found', 'Misconception record not found.');
  if (existing.user_id !== profileId) {
    throw new AppError(403, 'forbidden', 'You do not have permission to delete this misconception.');
  }

  const { error: delErr } = await supabase
    .from('misconceptions')
    .delete()
    .eq('id', misconceptionId)
    .eq('user_id', profileId);

  if (delErr) throw mapDatabaseError(delErr, 'Failed to delete misconception.');
}

export async function listTestRuns(
  profileId: string,
  params: { limit: number; cursor?: string; sortOrder?: 'asc' | 'desc' }
): Promise<CursorPage<TestRunDto>> {
  const supabase = getSupabaseClient();
  const sortOrder = params.sortOrder ?? 'desc';
  const ascending = sortOrder === 'asc';
  const decoded = decodeCursor(params.cursor);
  if (params.cursor && !decoded) {
    throw new AppError(400, 'validation', 'Invalid pagination cursor.');
  }

  let query = supabase
    .from('test_runs')
    .select('*')
    .eq('user_id', profileId)
    .order('created_at', { ascending })
    .order('id', { ascending })
    .limit(params.limit + 1);

  if (decoded) {
    query = query.or(buildCursorFilter(decoded, 'created_at', sortOrder));
  }

  const { data, error } = await query;
  if (error) throw mapDatabaseError(error, 'Failed to query test runs.');

  return finalizeCursorPage(data ?? [], params.limit, 'created_at', 'id', mapTestRunRow);
}

export async function createTestRun(
  profileId: string,
  clerkUserId: string,
  input: {
    title: string;
    code: string;
    cases: Array<{
      id: string;
      category: 'normal' | 'boundary' | 'edge' | 'invalid';
      label: string;
      input: string;
      expectedOutput: string;
      actualOutput?: string;
      status: 'pending' | 'pass' | 'fail';
      rationale: string;
    }>;
  }
): Promise<TestRunDto> {
  const supabase = getSupabaseClient();
  const passedCount = input.cases.filter((c) => c.status === 'pass').length;
  const failedCount = input.cases.filter((c) => c.status === 'fail').length;

  const { data, error } = await supabase
    .from('test_runs')
    .insert({
      user_id: profileId,
      clerk_user_id: clerkUserId,
      title: input.title,
      code: input.code,
      cases: input.cases as unknown as NonNullable<Json>,
      passed_count: passedCount,
      failed_count: failedCount,
    })
    .select('*')
    .single();

  if (error) throw mapDatabaseError(error, 'Failed to save test run.');
  return mapTestRunRow(data);
}

export async function deleteTestRun(profileId: string, testRunId: string): Promise<void> {
  const supabase = getSupabaseClient();
  const { data: existing, error: selErr } = await supabase
    .from('test_runs')
    .select('id, user_id')
    .eq('id', testRunId)
    .maybeSingle();

  if (selErr) throw mapDatabaseError(selErr, 'Failed to locate test run.');
  if (!existing) throw new AppError(404, 'not_found', 'Test run not found.');
  if (existing.user_id !== profileId) {
    throw new AppError(403, 'forbidden', 'You do not have permission to delete this test run.');
  }

  const { error: delErr } = await supabase
    .from('test_runs')
    .delete()
    .eq('id', testRunId)
    .eq('user_id', profileId);

  if (delErr) throw mapDatabaseError(delErr, 'Failed to delete test run.');
}
