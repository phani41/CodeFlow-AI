-- Widen language checks on user workspace tables to support all universal IDE languages

alter table public.coding_sessions
  drop constraint if exists coding_sessions_language_check;

alter table public.coding_sessions
  add constraint coding_sessions_language_check check (length(trim(language)) > 0);

alter table public.execution_traces
  drop constraint if exists execution_traces_language_check;

alter table public.execution_traces
  add constraint execution_traces_language_check check (length(trim(language)) > 0);

alter table public.saved_snippets
  drop constraint if exists saved_snippets_language_check;

alter table public.saved_snippets
  add constraint saved_snippets_language_check check (length(trim(language)) > 0);
