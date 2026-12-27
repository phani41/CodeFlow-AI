-- Universal Multi-Language Workspaces & Project Files

create table if not exists public.workspace_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  clerk_user_id text not null,
  name text not null,
  description text not null default '',
  language text not null default 'javascript',
  runtime_version text not null default '22',
  framework text null,
  entry_file text not null default 'main.js',
  dependencies jsonb not null default '[]'::jsonb,
  env_vars jsonb not null default '[]'::jsonb,
  project_config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint workspace_projects_name_not_blank_check check (length(trim(name)) > 0),
  constraint workspace_projects_language_not_blank_check check (length(trim(language)) > 0),
  constraint workspace_projects_deps_array_check check (jsonb_typeof(dependencies) = 'array'),
  constraint workspace_projects_env_array_check check (jsonb_typeof(env_vars) = 'array'),
  constraint workspace_projects_config_object_check check (jsonb_typeof(project_config) = 'object'),
  constraint workspace_projects_id_user_id_key unique (id, user_id),
  constraint workspace_projects_profile_identity_fkey foreign key (user_id, clerk_user_id)
    references public.profiles(id, clerk_user_id) on delete cascade
);

create index if not exists workspace_projects_user_clerk_identity_idx
  on public.workspace_projects (user_id, clerk_user_id);

create index if not exists workspace_projects_user_cursor_idx
  on public.workspace_projects (user_id, updated_at desc, id desc);

create trigger set_workspace_projects_updated_at
  before update on public.workspace_projects
  for each row execute function public.handle_updated_at();

alter table public.workspace_projects enable row level security;

create policy workspace_projects_all_own on public.workspace_projects
  for all to authenticated
  using (((select auth.jwt()) ->> 'sub') = clerk_user_id)
  with check (((select auth.jwt()) ->> 'sub') = clerk_user_id);

revoke all on public.workspace_projects from anon;
revoke truncate, trigger, references on public.workspace_projects from authenticated;

create table if not exists public.workspace_files (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.workspace_projects(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  clerk_user_id text not null,
  path text not null,
  is_folder boolean not null default false,
  language text null,
  content text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint workspace_files_path_safe_check check (
    length(trim(path)) > 0
    and left(path, 1) <> '/'
    and position('..' in path) = 0
  ),
  constraint workspace_files_project_path_key unique (project_id, path),
  constraint workspace_files_profile_identity_fkey foreign key (user_id, clerk_user_id)
    references public.profiles(id, clerk_user_id) on delete cascade,
  constraint workspace_files_project_owner_fkey foreign key (project_id, user_id)
    references public.workspace_projects(id, user_id) on delete cascade
);

create index if not exists workspace_files_user_clerk_identity_idx
  on public.workspace_files (user_id, clerk_user_id);

create index if not exists workspace_files_project_owner_idx
  on public.workspace_files (project_id, user_id);

create index if not exists workspace_files_project_tree_idx
  on public.workspace_files (project_id, is_folder, path);

create trigger set_workspace_files_updated_at
  before update on public.workspace_files
  for each row execute function public.handle_updated_at();

alter table public.workspace_files enable row level security;

create policy workspace_files_all_own on public.workspace_files
  for all to authenticated
  using (((select auth.jwt()) ->> 'sub') = clerk_user_id)
  with check (((select auth.jwt()) ->> 'sub') = clerk_user_id);

revoke all on public.workspace_files from anon;
revoke truncate, trigger, references on public.workspace_files from authenticated;

alter table public.coding_sessions
  add column if not exists project_id uuid null references public.workspace_projects(id) on delete set null,
  add column if not exists runtime_version text null,
  add column if not exists framework text null,
  add column if not exists exit_code integer null;

create index if not exists coding_sessions_project_id_idx
  on public.coding_sessions (project_id)
  where project_id is not null;

create or replace function public.enforce_same_owner_links()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_table_name = 'coding_sessions' then
    if new.project_id is not null
      and (
        tg_op = 'INSERT'
        or new.project_id is distinct from old.project_id
        or new.user_id is distinct from old.user_id
      )
      and not exists (
        select 1 from public.workspace_projects p
        where p.id = new.project_id and p.user_id = new.user_id
      )
    then
      raise exception 'coding_sessions.project_id must belong to the same user_id'
        using errcode = '23503';
    end if;
    return new;
  end if;

  if tg_table_name = 'execution_traces' then
    if new.session_id is not null
      and (
        tg_op = 'INSERT'
        or new.session_id is distinct from old.session_id
        or new.user_id is distinct from old.user_id
      )
      and not exists (
        select 1 from public.coding_sessions s
        where s.id = new.session_id and s.user_id = new.user_id
      )
    then
      raise exception 'execution_traces.session_id must belong to the same user_id'
        using errcode = '23503';
    end if;
    return new;
  end if;

  if tg_table_name = 'prediction_records' then
    if new.session_id is not null
      and (
        tg_op = 'INSERT'
        or new.session_id is distinct from old.session_id
        or new.user_id is distinct from old.user_id
      )
      and not exists (
        select 1 from public.coding_sessions s
        where s.id = new.session_id and s.user_id = new.user_id
      )
    then
      raise exception 'prediction_records.session_id must belong to the same user_id'
        using errcode = '23503';
    end if;

    if new.trace_id is not null
      and (
        tg_op = 'INSERT'
        or new.trace_id is distinct from old.trace_id
        or new.user_id is distinct from old.user_id
      )
      and not exists (
        select 1 from public.execution_traces t
        where t.id = new.trace_id and t.user_id = new.user_id
      )
    then
      raise exception 'prediction_records.trace_id must belong to the same user_id'
        using errcode = '23503';
    end if;
    return new;
  end if;

  if tg_table_name = 'ai_interactions' then
    if new.conversation_id is not null
      and (
        tg_op = 'INSERT'
        or new.conversation_id is distinct from old.conversation_id
        or new.user_id is distinct from old.user_id
      )
      and not exists (
        select 1 from public.tutor_conversations c
        where c.id = new.conversation_id and c.user_id = new.user_id
      )
    then
      raise exception 'ai_interactions.conversation_id must belong to the same user_id'
        using errcode = '23503';
    end if;
    return new;
  end if;

  return new;
end;
$$;

create trigger trg_coding_sessions_same_owner
  before insert or update on public.coding_sessions
  for each row execute function public.enforce_same_owner_links();
