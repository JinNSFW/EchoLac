-- 0010: daily quota for the Groq Whisper pronunciation check (PRD §8.4; owner decision 28/11/2026).
-- Per account 30 checks/day and 150/day for the whole project, UTC days like 0006. Groq bills at least 10 s per
-- request, so 150 requests are at most 2,250 audio seconds a day, under Groq's published 7,200 s/hour and 28,800 s/day.
-- Re-runnable and contains no DROP. Requires 0003 (schema private).

create table if not exists private.pron_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  requests integer not null check (requests >= 0),
  primary key (user_id, day)
);
create table if not exists private.pron_project_usage (
  day date primary key,
  requests integer not null check (requests >= 0)
);
alter table private.pron_usage enable row level security;
alter table private.pron_project_usage enable row level security;
revoke all privileges on table private.pron_usage, private.pron_project_usage from public, anon, authenticated, service_role;
grant select, insert, update on table private.pron_usage, private.pron_project_usage to service_role;

-- Returns the account's new count, or null when the account or project limit is reached.
create or replace function public.pron_quota_take(p_user uuid) returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  quota_day date := (now() at time zone 'utc')::date;
  account_count integer;
  account_limit constant integer := 30;    -- keep equal to LIMITS.userDaily in supabase/functions/_shared/pronounce.ts
  project_ceiling constant integer := 150;
begin
  if p_user is null then return null; end if;

  -- Acquire the account row first. A refused project reservation undoes the account write.
  begin
    insert into private.pron_usage as u (user_id, day, requests)
    values (p_user, quota_day, 1)
    on conflict (user_id, day) do update set requests = u.requests + 1
      where u.requests < account_limit
    returning u.requests into account_count;
    if not found then return null; end if;

    insert into private.pron_project_usage as p (day, requests)
    values (quota_day, 1)
    on conflict (day) do update set requests = p.requests + 1
      where p.requests < project_ceiling;
    if not found then raise sqlstate 'PT429'; end if;
  exception when sqlstate 'PT429' then
    return null;
  end;

  return account_count;
end;
$$;
revoke execute on function public.pron_quota_take(uuid) from public, anon, authenticated;
grant execute on function public.pron_quota_take(uuid) to service_role;
