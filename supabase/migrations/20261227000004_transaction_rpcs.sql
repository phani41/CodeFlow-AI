-- Atomic multi-table transaction helpers for CodeFlow AI backend
-- Preserves all existing tables, columns, indexes, and RLS policies untouched.
-- Executed exclusively by service_role after Express Clerk JWT verification.

create or replace function public.rpc_sync_clerk_user(
  p_clerk_user_id text,
  p_email text,
  p_name text default 'Student',
  p_avatar_initials text default 'CF',
  p_avatar_url text default null,
  p_event_id text default null,
  p_event_type text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_profile public.profiles;
  v_settings public.user_settings;
begin
  if p_event_id is not null then
    insert into public.clerk_webhook_events (event_id, event_type, clerk_user_id)
    values (p_event_id, coalesce(p_event_type, 'user.sync'), p_clerk_user_id)
    on conflict (event_id) do nothing;

    if not found then
      return jsonb_build_object('duplicate', true, 'clerk_user_id', p_clerk_user_id);
    end if;
  end if;

  insert into public.profiles (
    clerk_user_id,
    email,
    name,
    avatar_initials,
    avatar_url,
    deleted_at
  )
  values (
    p_clerk_user_id,
    coalesce(nullif(trim(p_email), ''), p_clerk_user_id || '@clerk.local'),
    coalesce(nullif(trim(p_name), ''), 'Student'),
    coalesce(nullif(trim(p_avatar_initials), ''), 'CF'),
    p_avatar_url,
    null
  )
  on conflict (clerk_user_id) do update set
    email = case when nullif(trim(excluded.email), '') is not null then excluded.email else public.profiles.email end,
    name = case when nullif(trim(excluded.name), '') is not null and public.profiles.name = 'Student' then excluded.name else public.profiles.name end,
    avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url),
    deleted_at = null
  returning * into v_profile;

  insert into public.user_settings (user_id, clerk_user_id)
  values (v_profile.id, v_profile.clerk_user_id)
  on conflict (user_id) do nothing;

  select * into v_settings
  from public.user_settings
  where user_id = v_profile.id;

  return jsonb_build_object(
    'duplicate', false,
    'profile', to_jsonb(v_profile),
    'settings', to_jsonb(v_settings)
  );
end;
$$;

create or replace function public.rpc_handle_clerk_user_deleted(
  p_clerk_user_id text,
  p_event_id text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_updated integer;
begin
  if p_event_id is not null then
    insert into public.clerk_webhook_events (event_id, event_type, clerk_user_id)
    values (p_event_id, 'user.deleted', p_clerk_user_id)
    on conflict (event_id) do nothing;

    if not found then
      return jsonb_build_object('duplicate', true, 'deleted', false);
    end if;
  end if;

  update public.profiles
  set deleted_at = now()
  where clerk_user_id = p_clerk_user_id
    and deleted_at is null;

  get diagnostics v_updated = row_count;

  return jsonb_build_object('duplicate', false, 'deleted', v_updated > 0);
end;
$$;

create or replace function public.rpc_record_execution_bundle(
  p_user_id uuid,
  p_clerk_user_id text,
  p_title text,
  p_kind text,
  p_language text,
  p_code text,
  p_input jsonb,
  p_output text,
  p_error_message text,
  p_execution_status text,
  p_prediction_result text,
  p_steps jsonb,
  p_truncated boolean
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_session public.coding_sessions;
  v_trace public.execution_traces;
begin
  insert into public.coding_sessions (
    user_id, clerk_user_id, title, kind, language, code, input, output,
    error_message, execution_status, prediction_result
  )
  values (
    p_user_id, p_clerk_user_id, p_title, p_kind, p_language, p_code,
    coalesce(p_input, '[]'::jsonb), p_output, p_error_message,
    p_execution_status, p_prediction_result
  )
  returning * into v_session;

  insert into public.execution_traces (
    user_id, clerk_user_id, session_id, title, language, code, steps, truncated
  )
  values (
    p_user_id, p_clerk_user_id, v_session.id, p_title, p_language, p_code,
    coalesce(p_steps, '[]'::jsonb), coalesce(p_truncated, false)
  )
  returning * into v_trace;

  update public.coding_sessions
  set metadata = metadata || jsonb_build_object('traceId', v_trace.id)
  where id = v_session.id
  returning * into v_session;

  return jsonb_build_object(
    'session', to_jsonb(v_session),
    'trace', to_jsonb(v_trace)
  );
end;
$$;

create or replace function public.rpc_record_prediction_bundle(
  p_user_id uuid,
  p_clerk_user_id text,
  p_challenge_slug text,
  p_title text,
  p_code text,
  p_user_prediction text,
  p_actual_output text,
  p_correct boolean,
  p_concept text,
  p_explanation text,
  p_language text,
  p_steps jsonb,
  p_truncated boolean,
  p_error_message text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_session public.coding_sessions;
  v_trace public.execution_traces;
  v_prediction public.prediction_records;
begin
  insert into public.coding_sessions (
    user_id, clerk_user_id, title, kind, language, code, input, output,
    error_message, execution_status, prediction_result
  )
  values (
    p_user_id,
    p_clerk_user_id,
    p_title,
    'Prediction',
    coalesce(p_language, 'JavaScript'),
    p_code,
    '[]'::jsonb,
    p_actual_output,
    p_error_message,
    case when p_error_message is not null then 'Runtime Error' else 'Completed' end,
    case when p_correct then 'Correct' else 'Incorrect' end
  )
  returning * into v_session;

  insert into public.execution_traces (
    user_id, clerk_user_id, session_id, title, language, code, steps, truncated
  )
  values (
    p_user_id,
    p_clerk_user_id,
    v_session.id,
    p_title,
    coalesce(p_language, 'JavaScript'),
    p_code,
    coalesce(p_steps, '[]'::jsonb),
    coalesce(p_truncated, false)
  )
  returning * into v_trace;

  insert into public.prediction_records (
    user_id, clerk_user_id, session_id, trace_id, challenge_slug, title, code,
    user_prediction, actual_output, correct, concept, explanation
  )
  values (
    p_user_id, p_clerk_user_id, v_session.id, v_trace.id, p_challenge_slug, p_title, p_code,
    p_user_prediction, p_actual_output, p_correct, p_concept, coalesce(p_explanation, '')
  )
  returning * into v_prediction;

  return jsonb_build_object(
    'session', to_jsonb(v_session),
    'trace', to_jsonb(v_trace),
    'prediction', to_jsonb(v_prediction)
  );
end;
$$;

create or replace function public.rpc_record_tutor_exchange(
  p_user_id uuid,
  p_clerk_user_id text,
  p_conversation_id uuid,
  p_student_content text,
  p_assistant_content text,
  p_code_snippet text,
  p_sources jsonb,
  p_request_payload jsonb,
  p_response_payload jsonb,
  p_agents_invoked text[],
  p_confidence numeric
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_conv public.tutor_conversations;
  v_student_msg public.tutor_messages;
  v_assistant_msg public.tutor_messages;
  v_interaction public.ai_interactions;
begin
  select * into v_conv
  from public.tutor_conversations
  where id = p_conversation_id and user_id = p_user_id
  for update;

  if not found then
    raise exception 'Tutor conversation not found for user' using errcode = 'P0002';
  end if;

  insert into public.tutor_messages (
    conversation_id, user_id, clerk_user_id, role, content, sources
  )
  values (
    p_conversation_id, p_user_id, p_clerk_user_id, 'student', p_student_content, '[]'::jsonb
  )
  returning * into v_student_msg;

  insert into public.tutor_messages (
    conversation_id, user_id, clerk_user_id, role, content, code_snippet, sources
  )
  values (
    p_conversation_id, p_user_id, p_clerk_user_id, 'assistant', p_assistant_content,
    p_code_snippet, coalesce(p_sources, '[]'::jsonb)
  )
  returning * into v_assistant_msg;

  insert into public.ai_interactions (
    user_id, clerk_user_id, task, conversation_id, request_payload, response_payload,
    agents_invoked, confidence, status
  )
  values (
    p_user_id, p_clerk_user_id, 'tutor', p_conversation_id,
    coalesce(p_request_payload, '{}'::jsonb), coalesce(p_response_payload, '{}'::jsonb),
    coalesce(p_agents_invoked, '{}'::text[]), p_confidence, 'completed'
  )
  returning * into v_interaction;

  update public.tutor_conversations
  set updated_at = now()
  where id = p_conversation_id;

  return jsonb_build_object(
    'studentMessage', to_jsonb(v_student_msg),
    'assistantMessage', to_jsonb(v_assistant_msg),
    'interaction', to_jsonb(v_interaction)
  );
end;
$$;

revoke all on function public.rpc_sync_clerk_user(text, text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.rpc_sync_clerk_user(text, text, text, text, text, text, text) to service_role;

revoke all on function public.rpc_handle_clerk_user_deleted(text, text) from public, anon, authenticated;
grant execute on function public.rpc_handle_clerk_user_deleted(text, text) to service_role;

revoke all on function public.rpc_record_execution_bundle(uuid, text, text, text, text, text, jsonb, text, text, text, text, jsonb, boolean) from public, anon, authenticated;
grant execute on function public.rpc_record_execution_bundle(uuid, text, text, text, text, text, jsonb, text, text, text, text, jsonb, boolean) to service_role;

revoke all on function public.rpc_record_prediction_bundle(uuid, text, text, text, text, text, text, boolean, text, text, text, jsonb, boolean, text) from public, anon, authenticated;
grant execute on function public.rpc_record_prediction_bundle(uuid, text, text, text, text, text, text, boolean, text, text, text, jsonb, boolean, text) to service_role;

revoke all on function public.rpc_record_tutor_exchange(uuid, text, uuid, text, text, text, jsonb, jsonb, jsonb, text[], numeric) from public, anon, authenticated;
grant execute on function public.rpc_record_tutor_exchange(uuid, text, uuid, text, text, text, jsonb, jsonb, jsonb, text[], numeric) to service_role;
