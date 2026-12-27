-- Incremental Migration 9: Covering Indexes for Composite Foreign Keys
-- Eliminates Postgres FK sequential-scan overhead when deleting profiles or conversations.

create index if not exists user_settings_user_clerk_identity_idx
  on public.user_settings (user_id, clerk_user_id);

create index if not exists user_exercise_progress_user_clerk_identity_idx
  on public.user_exercise_progress (user_id, clerk_user_id);

create index if not exists coding_sessions_user_clerk_identity_idx
  on public.coding_sessions (user_id, clerk_user_id);

create index if not exists execution_traces_user_clerk_identity_idx
  on public.execution_traces (user_id, clerk_user_id);

create index if not exists saved_snippets_user_clerk_identity_idx
  on public.saved_snippets (user_id, clerk_user_id);

create index if not exists prediction_records_user_clerk_identity_idx
  on public.prediction_records (user_id, clerk_user_id);

create index if not exists misconceptions_user_clerk_identity_idx
  on public.misconceptions (user_id, clerk_user_id);

create index if not exists test_runs_user_clerk_identity_idx
  on public.test_runs (user_id, clerk_user_id);

create index if not exists tutor_conversations_user_clerk_identity_idx
  on public.tutor_conversations (user_id, clerk_user_id);

create index if not exists tutor_messages_user_clerk_identity_idx
  on public.tutor_messages (user_id, clerk_user_id);

create index if not exists tutor_messages_conv_owner_idx
  on public.tutor_messages (conversation_id, user_id);

create index if not exists ai_interactions_user_clerk_identity_idx
  on public.ai_interactions (user_id, clerk_user_id);

create index if not exists notifications_user_clerk_identity_idx
  on public.notifications (user_id, clerk_user_id);
