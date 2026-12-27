-- Incremental Migration 8: Read-Only Topic Progress View & Atomic Prediction Trace Linkage Fix

create or replace view public.user_topic_progress
with (security_invoker = true)
as
select
  p.id as user_id,
  p.clerk_user_id,
  t.id as topic_id,
  t.slug as topic_slug,
  t.title as topic_title,
  t.category,
  t.difficulty,
  t.language,
  count(e.id) filter (where coalesce(uep.completed, false))::integer as completed_lessons,
  count(e.id)::integer as total_lessons,
  case
    when count(e.id) = 0 then 0
    else round((count(e.id) filter (where coalesce(uep.completed, false))::numeric / count(e.id)::numeric) * 100)::integer
  end as progress_percentage,
  case
    when count(e.id) > 0 and count(e.id) filter (where coalesce(uep.completed, false)) = count(e.id) then 'Completed'
    when count(e.id) filter (where coalesce(uep.completed, false)) > 0 then 'In Progress'
    else 'Up Next'
  end as completion_status,
  max(uep.last_accessed_at) as last_accessed_at,
  coalesce(max(uep.updated_at), t.updated_at) as updated_at
from public.profiles p
cross join public.learning_topics t
left join public.learning_exercises e on e.topic_id = t.id
left join public.user_exercise_progress uep on uep.user_id = p.id and uep.exercise_id = e.id
where p.deleted_at is null
group by p.id, p.clerk_user_id, t.id, t.slug, t.title, t.category, t.difficulty, t.language, t.updated_at;

revoke all on public.user_topic_progress from anon;
revoke all on public.user_topic_progress from authenticated;
grant select on public.user_topic_progress to authenticated;
grant select on public.user_topic_progress to service_role;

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
  v_now timestamptz := now();
begin
  insert into public.coding_sessions (
    user_id, clerk_user_id, title, kind, language, code, input, output,
    error_message, execution_status, prediction_result, started_at, completed_at
  )
  values (
    p_user_id, p_clerk_user_id, p_title, p_kind, p_language, p_code,
    coalesce(p_input, '[]'::jsonb), p_output, p_error_message,
    p_execution_status, p_prediction_result, v_now, v_now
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
  v_now timestamptz := now();
begin
  insert into public.coding_sessions (
    user_id, clerk_user_id, title, kind, language, code, input, output,
    error_message, execution_status, prediction_result, started_at, completed_at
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
    case when p_correct then 'Correct' else 'Incorrect' end,
    v_now,
    v_now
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

  update public.coding_sessions
  set metadata = metadata || jsonb_build_object('traceId', v_trace.id)
  where id = v_session.id
  returning * into v_session;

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
  v_ai_mode text;
  v_model_used text;
begin
  select * into v_conv
  from public.tutor_conversations
  where id = p_conversation_id and user_id = p_user_id
  for update;

  if not found then
    raise exception 'Tutor conversation not found for user' using errcode = 'P0002';
  end if;

  v_ai_mode := case
    when (p_response_payload ->> 'mode') in ('llm', 'local_retrieval') then (p_response_payload ->> 'mode')
    else null
  end;
  v_model_used := nullif(trim(coalesce(p_response_payload ->> 'model_used', p_response_payload ->> 'model', '')), '');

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
    agents_invoked, confidence, status, ai_mode, model_used
  )
  values (
    p_user_id, p_clerk_user_id, 'tutor', p_conversation_id,
    coalesce(p_request_payload, '{}'::jsonb), coalesce(p_response_payload, '{}'::jsonb),
    coalesce(p_agents_invoked, '{}'::text[]), p_confidence, 'completed', v_ai_mode, v_model_used
  )
  returning * into v_interaction;

  update public.tutor_conversations
  set updated_at = now(),
      ai_model = coalesce(v_model_used, ai_model)
  where id = p_conversation_id;

  return jsonb_build_object(
    'studentMessage', to_jsonb(v_student_msg),
    'assistantMessage', to_jsonb(v_assistant_msg),
    'interaction', to_jsonb(v_interaction)
  );
end;
$$;
