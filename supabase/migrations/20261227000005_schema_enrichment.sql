-- Incremental Migration 5: Additive Schema Enrichment & New Indexes
-- Preserves all existing tables, rows, and legacy_client_id columns without data loss.

alter table public.user_settings
  add column if not exists ui_theme text not null default 'light';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.user_settings'::regclass
      and conname = 'user_settings_ui_theme_check'
  ) then
    alter table public.user_settings
      add constraint user_settings_ui_theme_check
      check (ui_theme in ('light', 'dark'));
  end if;
end $$;

alter table public.learning_topics
  add column if not exists category text not null default 'Fundamentals',
  add column if not exists language text not null default 'JavaScript';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.learning_topics'::regclass
      and conname = 'learning_topics_category_check'
  ) then
    alter table public.learning_topics
      add constraint learning_topics_category_check
      check (category in ('Fundamentals', 'Control Flow', 'Functions', 'Data Structures', 'Debugging'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.learning_topics'::regclass
      and conname = 'learning_topics_language_check'
  ) then
    alter table public.learning_topics
      add constraint learning_topics_language_check
      check (language in ('JavaScript', 'Python', 'TypeScript'));
  end if;
end $$;

update public.learning_topics
set category = case slug
  when 'variables' then 'Fundamentals'
  when 'operators' then 'Fundamentals'
  when 'conditions' then 'Control Flow'
  when 'loops' then 'Control Flow'
  when 'functions' then 'Functions'
  when 'arrays' then 'Data Structures'
  when 'objects' then 'Data Structures'
  when 'recursion' then 'Functions'
  when 'debugging' then 'Debugging'
  else category
end
where slug in ('variables', 'operators', 'conditions', 'loops', 'functions', 'arrays', 'objects', 'recursion', 'debugging');

create index if not exists learning_topics_category_sort_idx
  on public.learning_topics (category, sort_order);

alter table public.user_exercise_progress
  add column if not exists last_accessed_at timestamptz not null default now();

alter table public.coding_sessions
  add column if not exists topic_id uuid references public.learning_topics(id) on delete set null,
  add column if not exists started_at timestamptz not null default now(),
  add column if not exists completed_at timestamptz,
  add column if not exists duration_ms integer;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.coding_sessions'::regclass
      and conname = 'coding_sessions_duration_ms_check'
  ) then
    alter table public.coding_sessions
      add constraint coding_sessions_duration_ms_check
      check (duration_ms is null or duration_ms >= 0);
  end if;
end $$;

create index if not exists coding_sessions_topic_id_idx
  on public.coding_sessions (topic_id)
  where topic_id is not null;

create index if not exists execution_traces_user_cursor_idx
  on public.execution_traces (user_id, created_at desc, id desc);

alter table public.saved_snippets
  add column if not exists description text not null default '',
  add column if not exists visibility text not null default 'private';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.saved_snippets'::regclass
      and conname = 'saved_snippets_visibility_check'
  ) then
    alter table public.saved_snippets
      add constraint saved_snippets_visibility_check
      check (visibility in ('private', 'unlisted', 'public'));
  end if;
end $$;

alter table public.tutor_conversations
  add column if not exists ai_model text,
  add column if not exists status text not null default 'active';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.tutor_conversations'::regclass
      and conname = 'tutor_conversations_status_check'
  ) then
    alter table public.tutor_conversations
      add constraint tutor_conversations_status_check
      check (status in ('active', 'archived'));
  end if;
end $$;

create index if not exists tutor_conversations_user_status_idx
  on public.tutor_conversations (user_id, status, updated_at desc, id desc);

alter table public.tutor_messages
  add column if not exists metadata jsonb not null default '{}'::jsonb;

alter table public.ai_interactions
  add column if not exists ai_mode text,
  add column if not exists model_used text,
  add column if not exists prompt_tokens integer,
  add column if not exists completion_tokens integer,
  add column if not exists total_tokens integer;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.ai_interactions'::regclass
      and conname = 'ai_interactions_ai_mode_check'
  ) then
    alter table public.ai_interactions
      add constraint ai_interactions_ai_mode_check
      check (ai_mode is null or ai_mode in ('llm', 'local_retrieval'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.ai_interactions'::regclass
      and conname = 'ai_interactions_tokens_nonnegative_check'
  ) then
    alter table public.ai_interactions
      add constraint ai_interactions_tokens_nonnegative_check
      check (
        (prompt_tokens is null or prompt_tokens >= 0) and
        (completion_tokens is null or completion_tokens >= 0) and
        (total_tokens is null or total_tokens >= 0)
      );
  end if;
end $$;
