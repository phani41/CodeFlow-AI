-- Incremental Migration 7: Least-Privilege Role Grants & Hardened RLS Policies
-- Keeps Clerk + Express service_role architecture working while enforcing strict defense-in-depth.

revoke all on public.profiles from anon;
revoke all on public.user_settings from anon;
revoke all on public.learning_topics from anon;
revoke all on public.learning_exercises from anon;
revoke all on public.user_exercise_progress from anon;
revoke all on public.coding_sessions from anon;
revoke all on public.execution_traces from anon;
revoke all on public.saved_snippets from anon;
revoke all on public.prediction_records from anon;
revoke all on public.misconceptions from anon;
revoke all on public.test_runs from anon;
revoke all on public.tutor_conversations from anon;
revoke all on public.tutor_messages from anon;
revoke all on public.ai_interactions from anon;
revoke all on public.notifications from anon;
revoke all on public.knowledge_resources from anon;
revoke all on public.clerk_webhook_events from anon, authenticated;

revoke all on public.learning_topics from authenticated;
grant select on public.learning_topics to authenticated;

revoke all on public.learning_exercises from authenticated;
grant select on public.learning_exercises to authenticated;

revoke all on public.knowledge_resources from authenticated;
grant select on public.knowledge_resources to authenticated;

revoke truncate, trigger, references on public.profiles from authenticated;
revoke delete on public.profiles from authenticated;
revoke truncate, trigger, references on public.user_settings from authenticated;
revoke truncate, trigger, references on public.user_exercise_progress from authenticated;
revoke truncate, trigger, references on public.coding_sessions from authenticated;
revoke truncate, trigger, references on public.execution_traces from authenticated;
revoke truncate, trigger, references on public.saved_snippets from authenticated;
revoke truncate, trigger, references on public.prediction_records from authenticated;
revoke truncate, trigger, references on public.misconceptions from authenticated;
revoke truncate, trigger, references on public.test_runs from authenticated;
revoke truncate, trigger, references on public.tutor_conversations from authenticated;
revoke truncate, trigger, references on public.tutor_messages from authenticated;
revoke truncate, trigger, references on public.ai_interactions from authenticated;
revoke truncate, trigger, references on public.notifications from authenticated;

alter policy profiles_select_own on public.profiles
  using ((((select auth.jwt()) ->> 'sub') = clerk_user_id) and deleted_at is null);

alter policy profiles_insert_own on public.profiles
  with check ((((select auth.jwt()) ->> 'sub') = clerk_user_id) and deleted_at is null);

alter policy profiles_update_own on public.profiles
  using ((((select auth.jwt()) ->> 'sub') = clerk_user_id) and deleted_at is null)
  with check ((((select auth.jwt()) ->> 'sub') = clerk_user_id) and deleted_at is null);

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'clerk_webhook_events'
      and policyname = 'clerk_webhook_events_deny_all'
  ) then
    create policy clerk_webhook_events_deny_all on public.clerk_webhook_events
      for all to anon, authenticated
      using (false)
      with check (false);
  end if;
end $$;
