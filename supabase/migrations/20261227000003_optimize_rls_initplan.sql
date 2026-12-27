-- Optimize auth.jwt() RLS evaluation to use single-query InitPlan caching ((select auth.jwt()) ->> 'sub')

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select to authenticated
  using (((select auth.jwt()) ->> 'sub') = clerk_user_id);

drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles
  for insert to authenticated
  with check (((select auth.jwt()) ->> 'sub') = clerk_user_id);

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (((select auth.jwt()) ->> 'sub') = clerk_user_id)
  with check (((select auth.jwt()) ->> 'sub') = clerk_user_id);

drop policy if exists user_settings_all_own on public.user_settings;
create policy user_settings_all_own on public.user_settings
  for all to authenticated
  using (((select auth.jwt()) ->> 'sub') = clerk_user_id)
  with check (((select auth.jwt()) ->> 'sub') = clerk_user_id);

drop policy if exists user_exercise_progress_all_own on public.user_exercise_progress;
create policy user_exercise_progress_all_own on public.user_exercise_progress
  for all to authenticated
  using (((select auth.jwt()) ->> 'sub') = clerk_user_id)
  with check (((select auth.jwt()) ->> 'sub') = clerk_user_id);

drop policy if exists coding_sessions_all_own on public.coding_sessions;
create policy coding_sessions_all_own on public.coding_sessions
  for all to authenticated
  using (((select auth.jwt()) ->> 'sub') = clerk_user_id)
  with check (((select auth.jwt()) ->> 'sub') = clerk_user_id);

drop policy if exists execution_traces_all_own on public.execution_traces;
create policy execution_traces_all_own on public.execution_traces
  for all to authenticated
  using (((select auth.jwt()) ->> 'sub') = clerk_user_id)
  with check (((select auth.jwt()) ->> 'sub') = clerk_user_id);

drop policy if exists saved_snippets_all_own on public.saved_snippets;
create policy saved_snippets_all_own on public.saved_snippets
  for all to authenticated
  using (((select auth.jwt()) ->> 'sub') = clerk_user_id)
  with check (((select auth.jwt()) ->> 'sub') = clerk_user_id);

drop policy if exists prediction_records_all_own on public.prediction_records;
create policy prediction_records_all_own on public.prediction_records
  for all to authenticated
  using (((select auth.jwt()) ->> 'sub') = clerk_user_id)
  with check (((select auth.jwt()) ->> 'sub') = clerk_user_id);

drop policy if exists misconceptions_all_own on public.misconceptions;
create policy misconceptions_all_own on public.misconceptions
  for all to authenticated
  using (((select auth.jwt()) ->> 'sub') = clerk_user_id)
  with check (((select auth.jwt()) ->> 'sub') = clerk_user_id);

drop policy if exists test_runs_all_own on public.test_runs;
create policy test_runs_all_own on public.test_runs
  for all to authenticated
  using (((select auth.jwt()) ->> 'sub') = clerk_user_id)
  with check (((select auth.jwt()) ->> 'sub') = clerk_user_id);

drop policy if exists tutor_conversations_all_own on public.tutor_conversations;
create policy tutor_conversations_all_own on public.tutor_conversations
  for all to authenticated
  using (((select auth.jwt()) ->> 'sub') = clerk_user_id)
  with check (((select auth.jwt()) ->> 'sub') = clerk_user_id);

drop policy if exists tutor_messages_all_own on public.tutor_messages;
create policy tutor_messages_all_own on public.tutor_messages
  for all to authenticated
  using (((select auth.jwt()) ->> 'sub') = clerk_user_id)
  with check (((select auth.jwt()) ->> 'sub') = clerk_user_id);

drop policy if exists ai_interactions_all_own on public.ai_interactions;
create policy ai_interactions_all_own on public.ai_interactions
  for all to authenticated
  using (((select auth.jwt()) ->> 'sub') = clerk_user_id)
  with check (((select auth.jwt()) ->> 'sub') = clerk_user_id);

drop policy if exists notifications_all_own on public.notifications;
create policy notifications_all_own on public.notifications
  for all to authenticated
  using (((select auth.jwt()) ->> 'sub') = clerk_user_id)
  with check (((select auth.jwt()) ->> 'sub') = clerk_user_id);
