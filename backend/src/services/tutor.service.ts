import { env } from '../config/env.js';
import { getSupabaseClient } from '../config/supabase.js';
import { AppError, mapDatabaseError } from '../middleware/errorHandler.js';
import type { CursorPage } from '../types.js';
import type { Database, Json } from '../types/database.types.js';
import { buildCursorFilter, decodeCursor, finalizeCursorPage } from '../utils/pagination.js';

type ConversationRow = Database['public']['Tables']['tutor_conversations']['Row'];
type MessageRow = Database['public']['Tables']['tutor_messages']['Row'];
type AiInteractionRow = Database['public']['Tables']['ai_interactions']['Row'];

export interface TutorMessageDto {
  id: string;
  conversationId: string;
  role: 'student' | 'assistant';
  content: string;
  codeSnippet?: string;
  sources: unknown[];
  metadata: unknown;
  timestamp: string;
}

export interface TutorConversationDto {
  id: string;
  title: string;
  attachedCode: string;
  aiModel: string | null;
  status: 'active' | 'archived';
  createdAt: string;
  updatedAt: string;
  messages?: TutorMessageDto[];
}

export interface AiInteractionDto {
  id: string;
  task: string;
  conversationId: string | null;
  agentsInvoked: string[];
  aiMode: 'llm' | 'local_retrieval' | null;
  modelUsed: string | null;
  promptTokens: number | null;
  completionTokens: number | null;
  totalTokens: number | null;
  confidence: number | null;
  status: 'completed' | 'failed';
  errorMessage: string | null;
  requestPayload: unknown;
  responsePayload: unknown;
  createdAt: string;
}

function mapMessageRow(row: MessageRow): TutorMessageDto {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    role: row.role as TutorMessageDto['role'],
    content: row.content,
    ...(row.code_snippet ? { codeSnippet: row.code_snippet } : {}),
    sources: Array.isArray(row.sources) ? row.sources : [],
    metadata: row.metadata ?? {},
    timestamp: row.created_at,
  };
}

function mapConversationRow(row: ConversationRow): TutorConversationDto {
  return {
    id: row.id,
    title: row.title,
    attachedCode: row.attached_code,
    aiModel: row.ai_model,
    status: row.status as TutorConversationDto['status'],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapAiInteractionRow(row: AiInteractionRow): AiInteractionDto {
  return {
    id: row.id,
    task: row.task,
    conversationId: row.conversation_id,
    agentsInvoked: row.agents_invoked,
    aiMode: row.ai_mode as AiInteractionDto['aiMode'],
    modelUsed: row.model_used,
    promptTokens: row.prompt_tokens,
    completionTokens: row.completion_tokens,
    totalTokens: row.total_tokens,
    confidence: row.confidence,
    status: row.status as AiInteractionDto['status'],
    errorMessage: row.error_message,
    requestPayload: row.request_payload,
    responsePayload: row.response_payload,
    createdAt: row.created_at,
  };
}

async function assertConversationOwnership(profileId: string, conversationId: string): Promise<ConversationRow> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('tutor_conversations')
    .select('*')
    .eq('id', conversationId)
    .maybeSingle();

  if (error) throw mapDatabaseError(error, 'Failed to verify conversation access.');
  if (!data) throw new AppError(404, 'not_found', 'Tutor conversation not found.');
  if (data.user_id !== profileId) {
    throw new AppError(403, 'forbidden', 'You do not have permission to access this conversation.');
  }
  return data;
}

export async function listConversations(
  profileId: string,
  params: { limit: number; cursor?: string; sortOrder?: 'asc' | 'desc' }
): Promise<CursorPage<TutorConversationDto>> {
  const supabase = getSupabaseClient();
  const sortOrder = params.sortOrder ?? 'desc';
  const ascending = sortOrder === 'asc';
  const decoded = decodeCursor(params.cursor);
  if (params.cursor && !decoded) {
    throw new AppError(400, 'validation', 'Invalid pagination cursor.');
  }

  let query = supabase
    .from('tutor_conversations')
    .select('*')
    .eq('user_id', profileId)
    .order('updated_at', { ascending })
    .order('id', { ascending })
    .limit(params.limit + 1);

  if (decoded) {
    query = query.or(buildCursorFilter(decoded, 'updated_at', sortOrder));
  }

  const { data, error } = await query;
  if (error) throw mapDatabaseError(error, 'Failed to query conversations.');

  return finalizeCursorPage(data ?? [], params.limit, 'updated_at', 'id', mapConversationRow);
}

export async function getConversationWithMessages(
  profileId: string,
  conversationId: string
): Promise<TutorConversationDto> {
  const conversation = await assertConversationOwnership(profileId, conversationId);
  const supabase = getSupabaseClient();

  const { data: messages, error } = await supabase
    .from('tutor_messages')
    .select('*')
    .eq('conversation_id', conversationId)
    .eq('user_id', profileId)
    .order('created_at', { ascending: true })
    .order('id', { ascending: true });

  if (error) throw mapDatabaseError(error, 'Failed to load conversation messages.');

  return {
    ...mapConversationRow(conversation),
    messages: (messages ?? []).map(mapMessageRow),
  };
}

export async function createConversation(
  profileId: string,
  clerkUserId: string,
  input: { title: string; attachedCode: string }
): Promise<TutorConversationDto> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('tutor_conversations')
    .insert({
      user_id: profileId,
      clerk_user_id: clerkUserId,
      title: input.title,
      attached_code: input.attachedCode,
    })
    .select('*')
    .single();

  if (error) throw mapDatabaseError(error, 'Failed to create tutor conversation.');
  return { ...mapConversationRow(data), messages: [] };
}

export async function updateConversation(
  profileId: string,
  conversationId: string,
  input: { title?: string; attachedCode?: string; status?: 'active' | 'archived' }
): Promise<TutorConversationDto> {
  await assertConversationOwnership(profileId, conversationId);
  const supabase = getSupabaseClient();

  const patch: Database['public']['Tables']['tutor_conversations']['Update'] = {};
  if (input.title !== undefined) patch.title = input.title;
  if (input.attachedCode !== undefined) patch.attached_code = input.attachedCode;
  if (input.status !== undefined) patch.status = input.status;

  const { data, error } = await supabase
    .from('tutor_conversations')
    .update(patch)
    .eq('id', conversationId)
    .eq('user_id', profileId)
    .select('*')
    .single();

  if (error) throw mapDatabaseError(error, 'Failed to update tutor conversation.');
  return mapConversationRow(data);
}

export async function deleteConversation(profileId: string, conversationId: string): Promise<void> {
  await assertConversationOwnership(profileId, conversationId);
  const supabase = getSupabaseClient();

  const { error } = await supabase
    .from('tutor_conversations')
    .delete()
    .eq('id', conversationId)
    .eq('user_id', profileId);

  if (error) throw mapDatabaseError(error, 'Failed to delete tutor conversation.');
}

export async function addTutorMessage(
  profileId: string,
  clerkUserId: string,
  conversationId: string,
  input: {
    role: 'student' | 'assistant';
    content: string;
    codeSnippet?: string;
    sources: unknown[];
  }
): Promise<TutorMessageDto> {
  const conv = await assertConversationOwnership(profileId, conversationId);
  const supabase = getSupabaseClient();

  const { data: msg, error } = await supabase
    .from('tutor_messages')
    .insert({
      conversation_id: conversationId,
      user_id: profileId,
      clerk_user_id: clerkUserId,
      role: input.role,
      content: input.content,
      code_snippet: input.codeSnippet ?? null,
      sources: input.sources as unknown as NonNullable<Json>,
    })
    .select('*')
    .single();

  if (error) throw mapDatabaseError(error, 'Failed to append message.');

  await supabase
    .from('tutor_conversations')
    .update({
      title:
        conv.title === 'New tutoring thread' && input.role === 'student'
          ? input.content.slice(0, 48)
          : conv.title,
    })
    .eq('id', conversationId)
    .eq('user_id', profileId);

  return mapMessageRow(msg);
}

export async function listAiInteractions(
  profileId: string,
  params: { limit: number; cursor?: string; sortOrder?: 'asc' | 'desc'; task?: string }
): Promise<CursorPage<AiInteractionDto>> {
  const supabase = getSupabaseClient();
  const sortOrder = params.sortOrder ?? 'desc';
  const ascending = sortOrder === 'asc';
  const decoded = decodeCursor(params.cursor);
  if (params.cursor && !decoded) {
    throw new AppError(400, 'validation', 'Invalid pagination cursor.');
  }

  let query = supabase
    .from('ai_interactions')
    .select('*')
    .eq('user_id', profileId)
    .order('created_at', { ascending })
    .order('id', { ascending })
    .limit(params.limit + 1);

  if (params.task) query = query.eq('task', params.task);
  if (decoded) {
    query = query.or(buildCursorFilter(decoded, 'created_at', sortOrder));
  }

  const { data, error } = await query;
  if (error) throw mapDatabaseError(error, 'Failed to fetch AI interaction history.');

  return finalizeCursorPage(data ?? [], params.limit, 'created_at', 'id', mapAiInteractionRow);
}

export async function invokeAiAndPersist(
  profileId: string,
  clerkUserId: string,
  task: string,
  payload: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const conversationId = typeof payload.conversationId === 'string' ? payload.conversationId : undefined;
  let historyForAi: Array<Record<string, unknown>> = [];

  if (conversationId) {
    const conv = await getConversationWithMessages(profileId, conversationId);
    historyForAi = (conv.messages ?? []).slice(-12).map((m) => ({
      role: m.role,
      content: m.content,
      codeSnippet: m.codeSnippet,
    }));
  }

  const supabase = getSupabaseClient();
  const endpoint = `${env.AI_SERVICE_URL}/invoke`;

  const aiTimeoutMs =
    typeof env.AI_REQUEST_TIMEOUT_MS === 'number' && Number.isFinite(env.AI_REQUEST_TIMEOUT_MS) && env.AI_REQUEST_TIMEOUT_MS > 0
      ? env.AI_REQUEST_TIMEOUT_MS
      : 150_000;

  let aiResponse: Response;
  try {
    aiResponse = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-service-key': env.AI_SERVICE_SECRET,
      },
      body: JSON.stringify({
        task,
        user_id: clerkUserId,
        payload,
        conversation: historyForAi,
      }),
      signal: AbortSignal.timeout(aiTimeoutMs),
    });
  } catch (err) {
    const isTimeout =
      err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError' || /timed?\s*out/i.test(err.message));
    const msg = err instanceof Error ? err.message : 'AI service unreachable';
    await supabase.from('ai_interactions').insert({
      user_id: profileId,
      clerk_user_id: clerkUserId,
      task,
      conversation_id: conversationId ?? null,
      request_payload: payload as unknown as NonNullable<Json>,
      response_payload: {} as NonNullable<Json>,
      status: 'failed',
      error_message: msg.slice(0, 300),
    });
    if (isTimeout) {
      throw new AppError(504, 'ai_timeout', `AI request timed out after ${Math.round(aiTimeoutMs / 1000)}s.`);
    }
    throw new AppError(502, 'ai_service', 'AI service request failed. Check that the AI service is running.');
  }

  if (!aiResponse.ok) {
    const errBody = (await aiResponse.json().catch(() => null)) as { detail?: unknown; message?: string } | null;
    const upstreamDetail =
      typeof errBody?.detail === 'string'
        ? errBody.detail
        : typeof errBody?.message === 'string'
        ? errBody.message
        : `AI service returned HTTP ${aiResponse.status}`;
    await supabase.from('ai_interactions').insert({
      user_id: profileId,
      clerk_user_id: clerkUserId,
      task,
      conversation_id: conversationId ?? null,
      request_payload: payload as unknown as NonNullable<Json>,
      response_payload: {} as NonNullable<Json>,
      status: 'failed',
      error_message: upstreamDetail.slice(0, 300),
    });
    if (aiResponse.status === 400) {
      throw new AppError(400, 'invalid_ai_task', upstreamDetail);
    }
    if (aiResponse.status === 401 || aiResponse.status === 403) {
      throw new AppError(502, 'ai_auth_failed', 'AI service rejected credentials. Verify AI_SERVICE_SECRET matches.');
    }
    if (aiResponse.status === 504) {
      throw new AppError(504, 'ai_timeout', upstreamDetail);
    }
    if (aiResponse.status === 503) {
      throw new AppError(503, 'ai_model_unavailable', upstreamDetail);
    }
    throw new AppError(502, 'ai_service', upstreamDetail || 'AI service request failed. Check that the AI service is running.');
  }

  const result = (await aiResponse.json()) as Record<string, unknown>;
  const agentsInvoked = Array.isArray(result.agents_invoked)
    ? result.agents_invoked.map(String)
    : [];
  const confidence = typeof result.confidence === 'number' ? result.confidence : null;
  const aiMode =
    result.mode === 'llm' || result.mode === 'local_retrieval' ? result.mode : null;
  const modelUsed =
    typeof result.model_used === 'string' && result.model_used.trim()
      ? result.model_used.trim()
      : typeof result.model === 'string' && result.model.trim()
      ? result.model.trim()
      : null;

  if ((task === 'tutor' || task === 'chat') && conversationId) {
    const question = typeof payload.question === 'string' ? payload.question : '';
    const explanation = typeof result.explanation === 'string' ? result.explanation : '';
    const sources = Array.isArray(result.sources) ? result.sources : [];
    const { data: rpcData, error: rpcErr } = await supabase.rpc('rpc_record_tutor_exchange', {
      p_user_id: profileId,
      p_clerk_user_id: clerkUserId,
      p_conversation_id: conversationId,
      p_student_content: question || 'Requested code explanation',
      p_assistant_content: explanation || 'No explanation returned.',
      p_code_snippet: (typeof payload.code === 'string' ? payload.code : null) as unknown as string,
      p_sources: sources as Json,
      p_request_payload: payload as Json,
      p_response_payload: result as Json,
      p_agents_invoked: agentsInvoked,
      p_confidence: (confidence ?? 0.5),
    });

    if (rpcErr) throw mapDatabaseError(rpcErr, 'Failed to save tutor exchange.');
    return { ...result, persisted: rpcData };
  }

  const { error: logErr } = await supabase.from('ai_interactions').insert({
    user_id: profileId,
    clerk_user_id: clerkUserId,
    task,
    conversation_id: conversationId ?? null,
    request_payload: payload as unknown as NonNullable<Json>,
    response_payload: result as unknown as NonNullable<Json>,
    agents_invoked: agentsInvoked,
    ai_mode: aiMode,
    model_used: modelUsed,
    confidence,
    status: 'completed',
  });

  if (logErr) throw mapDatabaseError(logErr, 'Failed to save AI interaction record.');
  return result;
}
