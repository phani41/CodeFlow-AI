-- CodeFlow AI initial normalized PostgreSQL schema
-- Compatible with Clerk external identity references + Supabase PostgreSQL 17

create or replace function public.handle_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Student profiles keyed by immutable Clerk user ID
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  clerk_user_id text not null unique,
  email text not null,
  name text not null default 'Student',
  avatar_initials text not null default 'CF',
  avatar_url text,
  bio text not null default '',
  experience text not null default 'Beginner'
    check (experience in ('Beginner', 'Intermediate', 'Advanced')),
  preferred_language text not null default 'JavaScript'
    check (preferred_language in ('JavaScript', 'Python', 'TypeScript')),
  learning_goals text[] not null default '{}',
  topics_of_interest text[] not null default '{}',
  onboarding_complete boolean not null default false,
  joined_at timestamptz not null default now(),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists profiles_email_idx on public.profiles (email);
create index if not exists profiles_active_idx on public.profiles (id) where deleted_at is null;

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
  before update on public.profiles
  for each row execute function public.handle_updated_at();

-- 2. User editor & notification preferences (1:1 with profiles)
create table if not exists public.user_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  clerk_user_id text not null unique,
  editor_theme text not null default 'dark'
    check (editor_theme in ('dark', 'midnight', 'light')),
  editor_font_size integer not null default 14
    check (editor_font_size between 10 and 28),
  default_replay_speed integer not null default 800
    check (default_replay_speed between 100 and 5000),
  show_inline_hints boolean not null default true,
  notify_streak_reminders boolean not null default true,
  notify_weekly_digest boolean not null default true,
  notify_misconception_alerts boolean not null default true,
  notify_new_exercises boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists set_user_settings_updated_at on public.user_settings;
create trigger set_user_settings_updated_at
  before update on public.user_settings
  for each row execute function public.handle_updated_at();

-- 3. Shared learning curriculum catalog
create table if not exists public.learning_topics (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text not null,
  difficulty text not null check (difficulty in ('Beginner', 'Intermediate', 'Advanced')),
  sort_order integer not null default 0,
  is_recommended_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists learning_topics_sort_order_idx on public.learning_topics (sort_order);

drop trigger if exists set_learning_topics_updated_at on public.learning_topics;
create trigger set_learning_topics_updated_at
  before update on public.learning_topics
  for each row execute function public.handle_updated_at();

-- 4. Curriculum exercises linked to topics
create table if not exists public.learning_exercises (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.learning_topics(id) on delete cascade,
  slug text not null unique,
  title text not null,
  estimated_minutes integer not null default 5 check (estimated_minutes > 0),
  sample_program_slug text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists learning_exercises_topic_id_idx
  on public.learning_exercises (topic_id, sort_order);

drop trigger if exists set_learning_exercises_updated_at on public.learning_exercises;
create trigger set_learning_exercises_updated_at
  before update on public.learning_exercises
  for each row execute function public.handle_updated_at();

-- 5. Student completion status per exercise
create table if not exists public.user_exercise_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  clerk_user_id text not null,
  exercise_id uuid not null references public.learning_exercises(id) on delete cascade,
  completed boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, exercise_id)
);

create index if not exists user_exercise_progress_user_id_idx
  on public.user_exercise_progress (user_id);
create index if not exists user_exercise_progress_exercise_id_idx
  on public.user_exercise_progress (exercise_id);
create index if not exists user_exercise_progress_clerk_id_idx
  on public.user_exercise_progress (clerk_user_id);

drop trigger if exists set_user_exercise_progress_updated_at on public.user_exercise_progress;
create trigger set_user_exercise_progress_updated_at
  before update on public.user_exercise_progress
  for each row execute function public.handle_updated_at();

-- 6. Coding workspace sessions & history across Playground, Predict, Simulator, Bug Replay
create table if not exists public.coding_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  clerk_user_id text not null,
  legacy_client_id text,
  title text not null,
  kind text not null
    check (kind in ('Playground', 'Prediction', 'Bug Replay', 'Simulator', 'Visualizer')),
  language text not null default 'JavaScript'
    check (language in ('JavaScript', 'Python', 'TypeScript')),
  code text not null,
  input jsonb not null default '[]'::jsonb,
  output text,
  error_message text,
  execution_status text not null default 'Completed'
    check (execution_status in ('Completed', 'Runtime Error', 'Simulated')),
  prediction_result text
    check (prediction_result is null or prediction_result in ('Correct', 'Incorrect', 'Not Predicted')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists coding_sessions_legacy_unique_idx
  on public.coding_sessions (user_id, legacy_client_id)
  where legacy_client_id is not null;
create index if not exists coding_sessions_user_cursor_idx
  on public.coding_sessions (user_id, created_at desc, id desc);
create index if not exists coding_sessions_clerk_id_idx
  on public.coding_sessions (clerk_user_id);

drop trigger if exists set_coding_sessions_updated_at on public.coding_sessions;
create trigger set_coding_sessions_updated_at
  before update on public.coding_sessions
  for each row execute function public.handle_updated_at();

-- 7. Execution traces linked to coding sessions
create table if not exists public.execution_traces (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  clerk_user_id text not null,
  session_id uuid references public.coding_sessions(id) on delete cascade,
  title text not null,
  language text not null default 'JavaScript'
    check (language in ('JavaScript', 'Python', 'TypeScript')),
  code text not null,
  steps jsonb not null default '[]'::jsonb,
  truncated boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists execution_traces_user_id_idx
  on public.execution_traces (user_id, created_at desc);
create index if not exists execution_traces_session_id_idx
  on public.execution_traces (session_id);
create index if not exists execution_traces_clerk_id_idx
  on public.execution_traces (clerk_user_id);

drop trigger if exists set_execution_traces_updated_at on public.execution_traces;
create trigger set_execution_traces_updated_at
  before update on public.execution_traces
  for each row execute function public.handle_updated_at();

-- 8. Saved code snippets & persisted active Playground draft
create table if not exists public.saved_snippets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  clerk_user_id text not null,
  title text not null,
  filename text not null default 'scratchpad.js',
  language text not null default 'JavaScript'
    check (language in ('JavaScript', 'Python', 'TypeScript')),
  code text not null,
  default_input text not null default '[]',
  is_draft boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists saved_snippets_user_draft_idx
  on public.saved_snippets (user_id)
  where is_draft = true;
create index if not exists saved_snippets_user_updated_idx
  on public.saved_snippets (user_id, updated_at desc);
create index if not exists saved_snippets_clerk_id_idx
  on public.saved_snippets (clerk_user_id);

drop trigger if exists set_saved_snippets_updated_at on public.saved_snippets;
create trigger set_saved_snippets_updated_at
  before update on public.saved_snippets
  for each row execute function public.handle_updated_at();

-- 9. Student predict-first attempts and accuracy records
create table if not exists public.prediction_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  clerk_user_id text not null,
  legacy_client_id text,
  session_id uuid references public.coding_sessions(id) on delete set null,
  trace_id uuid references public.execution_traces(id) on delete set null,
  challenge_slug text not null,
  title text not null,
  code text not null,
  user_prediction text not null,
  actual_output text not null,
  correct boolean not null,
  concept text not null,
  explanation text not null default '',
  created_at timestamptz not null default now()
);

create unique index if not exists prediction_records_legacy_unique_idx
  on public.prediction_records (user_id, legacy_client_id)
  where legacy_client_id is not null;
create index if not exists prediction_records_user_cursor_idx
  on public.prediction_records (user_id, created_at desc, id desc);
create index if not exists prediction_records_session_id_idx
  on public.prediction_records (session_id);
create index if not exists prediction_records_trace_id_idx
  on public.prediction_records (trace_id);
create index if not exists prediction_records_clerk_id_idx
  on public.prediction_records (clerk_user_id);

-- 10. Detected programming misconceptions and learning evidence
create table if not exists public.misconceptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  clerk_user_id text not null,
  slug text not null,
  title text not null,
  category text not null
    check (category in ('loops', 'variables', 'conditions', 'functions', 'arrays')),
  description text not null,
  severity text not null check (severity in ('High', 'Moderate', 'Low')),
  frequency integer not null default 1 check (frequency >= 0),
  status text not null default 'Needs Review'
    check (status in ('Needs Review', 'Improving', 'Resolved')),
  evidence jsonb not null default '[]'::jsonb,
  recommended_exercises jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, slug)
);

create index if not exists misconceptions_user_filter_idx
  on public.misconceptions (user_id, category, status);
create index if not exists misconceptions_clerk_id_idx
  on public.misconceptions (clerk_user_id);

drop trigger if exists set_misconceptions_updated_at on public.misconceptions;
create trigger set_misconceptions_updated_at
  before update on public.misconceptions
  for each row execute function public.handle_updated_at();

-- 11. Test generator runs and pass/fail summaries
create table if not exists public.test_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  clerk_user_id text not null,
  title text not null,
  code text not null,
  cases jsonb not null default '[]'::jsonb,
  passed_count integer not null default 0 check (passed_count >= 0),
  failed_count integer not null default 0 check (failed_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists test_runs_user_cursor_idx
  on public.test_runs (user_id, created_at desc, id desc);
create index if not exists test_runs_clerk_id_idx
  on public.test_runs (clerk_user_id);

drop trigger if exists set_test_runs_updated_at on public.test_runs;
create trigger set_test_runs_updated_at
  before update on public.test_runs
  for each row execute function public.handle_updated_at();

-- 12. AI Tutor conversation threads
create table if not exists public.tutor_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  clerk_user_id text not null,
  legacy_client_id text,
  title text not null,
  attached_code text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists tutor_conversations_legacy_unique_idx
  on public.tutor_conversations (user_id, legacy_client_id)
  where legacy_client_id is not null;
create index if not exists tutor_conversations_user_cursor_idx
  on public.tutor_conversations (user_id, updated_at desc, id desc);
create index if not exists tutor_conversations_clerk_id_idx
  on public.tutor_conversations (clerk_user_id);

drop trigger if exists set_tutor_conversations_updated_at on public.tutor_conversations;
create trigger set_tutor_conversations_updated_at
  before update on public.tutor_conversations
  for each row execute function public.handle_updated_at();

-- 13. AI Tutor messages within a conversation
create table if not exists public.tutor_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.tutor_conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  clerk_user_id text not null,
  legacy_client_id text,
  role text not null check (role in ('student', 'assistant')),
  content text not null,
  code_snippet text,
  sources jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create unique index if not exists tutor_messages_legacy_unique_idx
  on public.tutor_messages (conversation_id, legacy_client_id)
  where legacy_client_id is not null;
create index if not exists tutor_messages_conversation_order_idx
  on public.tutor_messages (conversation_id, created_at asc, id asc);
create index if not exists tutor_messages_user_id_idx
  on public.tutor_messages (user_id);
create index if not exists tutor_messages_clerk_id_idx
  on public.tutor_messages (clerk_user_id);

-- 14. Audit log of LangGraph / FastAPI AI orchestration executions
create table if not exists public.ai_interactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  clerk_user_id text not null,
  task text not null,
  conversation_id uuid references public.tutor_conversations(id) on delete set null,
  request_payload jsonb not null default '{}'::jsonb,
  response_payload jsonb not null default '{}'::jsonb,
  agents_invoked text[] not null default '{}',
  confidence numeric(4,3),
  status text not null default 'completed'
    check (status in ('completed', 'failed')),
  error_message text,
  created_at timestamptz not null default now()
);

create index if not exists ai_interactions_user_task_idx
  on public.ai_interactions (user_id, task, created_at desc);
create index if not exists ai_interactions_conversation_id_idx
  on public.ai_interactions (conversation_id);
create index if not exists ai_interactions_clerk_id_idx
  on public.ai_interactions (clerk_user_id);

-- 15. Student workspace notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  clerk_user_id text not null,
  legacy_client_id text,
  title text not null,
  description text not null,
  kind text not null check (kind in ('insight', 'achievement', 'reminder')),
  link text not null default '/dashboard',
  read boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists notifications_legacy_unique_idx
  on public.notifications (user_id, legacy_client_id)
  where legacy_client_id is not null;
create index if not exists notifications_user_read_idx
  on public.notifications (user_id, read, created_at desc, id desc);
create index if not exists notifications_clerk_id_idx
  on public.notifications (clerk_user_id);

drop trigger if exists set_notifications_updated_at on public.notifications;
create trigger set_notifications_updated_at
  before update on public.notifications
  for each row execute function public.handle_updated_at();

-- 16. Shared curated programming knowledge base catalog
create table if not exists public.knowledge_resources (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  topic text not null,
  category text not null
    check (category in ('Fundamentals', 'Control Flow', 'Functions', 'Data Structures', 'Debugging')),
  summary text not null,
  explanation text not null,
  example text not null,
  common_mistake text not null,
  related_slugs text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists knowledge_resources_category_idx
  on public.knowledge_resources (category);

drop trigger if exists set_knowledge_resources_updated_at on public.knowledge_resources;
create trigger set_knowledge_resources_updated_at
  before update on public.knowledge_resources
  for each row execute function public.handle_updated_at();

-- 17. Clerk webhook delivery log for strict idempotency
create table if not exists public.clerk_webhook_events (
  event_id text primary key,
  event_type text not null,
  clerk_user_id text,
  processed_at timestamptz not null default now()
);
