-- Incremental Migration 6: Cross-Table Identity & Ownership Integrity
-- Enforces (user_id, clerk_user_id) consistency and same-owner optional parent links
-- without risking ON DELETE SET NULL on non-null user_id / clerk_user_id columns.

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_email_not_blank_check'
  ) then
    alter table public.profiles
      add constraint profiles_email_not_blank_check
      check (length(trim(email)) > 0);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_id_clerk_user_id_key'
  ) then
    alter table public.profiles
      add constraint profiles_id_clerk_user_id_key
      unique (id, clerk_user_id);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.tutor_conversations'::regclass
      and conname = 'tutor_conversations_id_user_id_key'
  ) then
    alter table public.tutor_conversations
      add constraint tutor_conversations_id_user_id_key
      unique (id, user_id);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.tutor_messages'::regclass
      and conname = 'tutor_messages_conversation_owner_fkey'
  ) then
    alter table public.tutor_messages
      add constraint tutor_messages_conversation_owner_fkey
      foreign key (conversation_id, user_id)
      references public.tutor_conversations(id, user_id)
      on delete cascade;
  end if;
end $$;

do $$
declare
  tbl text;
  cname text;
begin
  foreach tbl in array array[
    'user_settings',
    'user_exercise_progress',
    'coding_sessions',
    'execution_traces',
    'saved_snippets',
    'prediction_records',
    'misconceptions',
    'test_runs',
    'tutor_conversations',
    'tutor_messages',
    'ai_interactions',
    'notifications'
  ]
  loop
    cname := tbl || '_profile_identity_fkey';
    if not exists (
      select 1 from pg_constraint
      where conrelid = ('public.' || tbl)::regclass
        and conname = cname
    ) then
      execute format(
        'alter table public.%I add constraint %I foreign key (user_id, clerk_user_id) references public.profiles(id, clerk_user_id) on delete cascade',
        tbl,
        cname
      );
    end if;
  end loop;
end $$;

create or replace function public.enforce_same_owner_links()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_table_name = 'execution_traces' and new.session_id is not null then
    if not exists (
      select 1 from public.coding_sessions s
      where s.id = new.session_id and s.user_id = new.user_id
    ) then
      raise exception 'execution_traces.session_id must belong to the same user_id'
        using errcode = '23503';
    end if;
  elsif tg_table_name = 'prediction_records' then
    if new.session_id is not null and not exists (
      select 1 from public.coding_sessions s
      where s.id = new.session_id and s.user_id = new.user_id
    ) then
      raise exception 'prediction_records.session_id must belong to the same user_id'
        using errcode = '23503';
    end if;
    if new.trace_id is not null and not exists (
      select 1 from public.execution_traces t
      where t.id = new.trace_id and t.user_id = new.user_id
    ) then
      raise exception 'prediction_records.trace_id must belong to the same user_id'
        using errcode = '23503';
    end if;
  elsif tg_table_name = 'ai_interactions' and new.conversation_id is not null then
    if not exists (
      select 1 from public.tutor_conversations c
      where c.id = new.conversation_id and c.user_id = new.user_id
    ) then
      raise exception 'ai_interactions.conversation_id must belong to the same user_id'
        using errcode = '23503';
    end if;
  end if;

  return new;
end;
$$;

create or replace trigger trg_execution_traces_same_owner
  before insert or update on public.execution_traces
  for each row execute function public.enforce_same_owner_links();

create or replace trigger trg_prediction_records_same_owner
  before insert or update on public.prediction_records
  for each row execute function public.enforce_same_owner_links();

create or replace trigger trg_ai_interactions_same_owner
  before insert or update on public.ai_interactions
  for each row execute function public.enforce_same_owner_links();
