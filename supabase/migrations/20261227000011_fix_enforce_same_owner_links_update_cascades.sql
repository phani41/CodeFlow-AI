create or replace function public.enforce_same_owner_links()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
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
