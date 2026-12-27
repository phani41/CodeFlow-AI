-- CodeFlow AI Row Level Security policies and least-privilege grants
-- Clerk remains the primary identity provider. Express mediates access with service_role
-- after verifying Clerk JWTs; these policies protect exposed public tables defensively.

alter table public.profiles enable row level security;
alter table public.user_settings enable row level security;
alter table public.learning_topics enable row level security;
alter table public.learning_exercises enable row level security;
alter table public.user_exercise_progress enable row level security;
alter table public.coding_sessions enable row level security;
alter table public.execution_traces enable row level security;
alter table public.saved_snippets enable row level security;
alter table public.prediction_records enable row level security;
alter table public.misconceptions enable row level security;
alter table public.test_runs enable row level security;
alter table public.tutor_conversations enable row level security;
alter table public.tutor_messages enable row level security;
alter table public.ai_interactions enable row level security;
alter table public.notifications enable row level security;
alter table public.knowledge_resources enable row level security;
alter table public.clerk_webhook_events enable row level security;

-- Lock down direct public/anon access on user-private and webhook tables
revoke all on public.clerk_webhook_events from anon, authenticated;

-- User-owned tables: scope to authenticated JWT sub == clerk_user_id
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select to authenticated
  using ((select (auth.jwt() ->> 'sub')) = clerk_user_id);

drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles
  for insert to authenticated
  with check ((select (auth.jwt() ->> 'sub')) = clerk_user_id);

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using ((select (auth.jwt() ->> 'sub')) = clerk_user_id)
  with check ((select (auth.jwt() ->> 'sub')) = clerk_user_id);

drop policy if exists user_settings_all_own on public.user_settings;
create policy user_settings_all_own on public.user_settings
  for all to authenticated
  using ((select (auth.jwt() ->> 'sub')) = clerk_user_id)
  with check ((select (auth.jwt() ->> 'sub')) = clerk_user_id);

drop policy if exists user_exercise_progress_all_own on public.user_exercise_progress;
create policy user_exercise_progress_all_own on public.user_exercise_progress
  for all to authenticated
  using ((select (auth.jwt() ->> 'sub')) = clerk_user_id)
  with check ((select (auth.jwt() ->> 'sub')) = clerk_user_id);

drop policy if exists coding_sessions_all_own on public.coding_sessions;
create policy coding_sessions_all_own on public.coding_sessions
  for all to authenticated
  using ((select (auth.jwt() ->> 'sub')) = clerk_user_id)
  with check ((select (auth.jwt() ->> 'sub')) = clerk_user_id);

drop policy if exists execution_traces_all_own on public.execution_traces;
create policy execution_traces_all_own on public.execution_traces
  for all to authenticated
  using ((select (auth.jwt() ->> 'sub')) = clerk_user_id)
  with check ((select (auth.jwt() ->> 'sub')) = clerk_user_id);

drop policy if exists saved_snippets_all_own on public.saved_snippets;
create policy saved_snippets_all_own on public.saved_snippets
  for all to authenticated
  using ((select (auth.jwt() ->> 'sub')) = clerk_user_id)
  with check ((select (auth.jwt() ->> 'sub')) = clerk_user_id);

drop policy if exists prediction_records_all_own on public.prediction_records;
create policy prediction_records_all_own on public.prediction_records
  for all to authenticated
  using ((select (auth.jwt() ->> 'sub')) = clerk_user_id)
  with check ((select (auth.jwt() ->> 'sub')) = clerk_user_id);

drop policy if exists misconceptions_all_own on public.misconceptions;
create policy misconceptions_all_own on public.misconceptions
  for all to authenticated
  using ((select (auth.jwt() ->> 'sub')) = clerk_user_id)
  with check ((select (auth.jwt() ->> 'sub')) = clerk_user_id);

drop policy if exists test_runs_all_own on public.test_runs;
create policy test_runs_all_own on public.test_runs
  for all to authenticated
  using ((select (auth.jwt() ->> 'sub')) = clerk_user_id)
  with check ((select (auth.jwt() ->> 'sub')) = clerk_user_id);

drop policy if exists tutor_conversations_all_own on public.tutor_conversations;
create policy tutor_conversations_all_own on public.tutor_conversations
  for all to authenticated
  using ((select (auth.jwt() ->> 'sub')) = clerk_user_id)
  with check ((select (auth.jwt() ->> 'sub')) = clerk_user_id);

drop policy if exists tutor_messages_all_own on public.tutor_messages;
create policy tutor_messages_all_own on public.tutor_messages
  for all to authenticated
  using ((select (auth.jwt() ->> 'sub')) = clerk_user_id)
  with check ((select (auth.jwt() ->> 'sub')) = clerk_user_id);

drop policy if exists ai_interactions_all_own on public.ai_interactions;
create policy ai_interactions_all_own on public.ai_interactions
  for all to authenticated
  using ((select (auth.jwt() ->> 'sub')) = clerk_user_id)
  with check ((select (auth.jwt() ->> 'sub')) = clerk_user_id);

drop policy if exists notifications_all_own on public.notifications;
create policy notifications_all_own on public.notifications
  for all to authenticated
  using ((select (auth.jwt() ->> 'sub')) = clerk_user_id)
  with check ((select (auth.jwt() ->> 'sub')) = clerk_user_id);

-- Shared catalog tables: readable by signed-in authenticated role; writes restricted to service_role
drop policy if exists learning_topics_select_auth on public.learning_topics;
create policy learning_topics_select_auth on public.learning_topics
  for select to authenticated
  using (true);

drop policy if exists learning_exercises_select_auth on public.learning_exercises;
create policy learning_exercises_select_auth on public.learning_exercises
  for select to authenticated
  using (true);

drop policy if exists knowledge_resources_select_auth on public.knowledge_resources;
create policy knowledge_resources_select_auth on public.knowledge_resources
  for select to authenticated
  using (true);
