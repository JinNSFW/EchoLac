-- 0014: quota for the grammar-check Edge Function (LanguageTool public API; owner request 01/12/2026, PRD §8.4).
-- Per account 20 checks/day and 200/day for the whole project (approved spec docs/feature-prompt-sources.md) (UTC days like 0006/0010), plus a project-wide
-- ceiling of 20 checks per minute because every Edge Function call reaches LanguageTool's free tier, which
-- allows 20 requests/minute per IP. 0013 (reminder cron) was applied in production without a file; this is 0014.
-- Only counters are stored, never the checked text. Re-runnable and contains no DROP. Requires 0003 (schema private).

create table if not exists private.grammar_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  requests integer not null check (requests >= 0),
  primary key (user_id, day)
);
create table if not exists private.grammar_project_usage (
  day date primary key,
  requests integer not null check (requests >= 0)
);
-- 60 reusable slots (minute of the hour): a new minute resets its slot, so the table never needs a cleanup DELETE.
create table if not exists private.grammar_minute_usage (
  slot smallint primary key check (slot between 0 and 59),
  minute timestamptz not null,
  requests integer not null check (requests >= 0)
);
alter table private.grammar_usage enable row level security;
alter table private.grammar_project_usage enable row level security;
alter table private.grammar_minute_usage enable row level security;
revoke all privileges on table private.grammar_usage, private.grammar_project_usage, private.grammar_minute_usage
  from public, anon, authenticated, service_role;
grant select, insert, update on table private.grammar_usage, private.grammar_project_usage to service_role;
grant select, insert, update on table private.grammar_minute_usage to service_role;

-- Returns the account's new count; 0 when this minute's project ceiling is reached; null when the account or
-- project daily limit is reached. Any refusal undoes the counters taken earlier in the same call.
create or replace function public.grammar_quota_take(p_user uuid) returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  quota_day date := (now() at time zone 'utc')::date;
  quota_minute timestamptz := date_trunc('minute', now());
  account_count integer;
  account_limit constant integer := 20;    -- keep equal to LIMITS.userDaily in supabase/functions/_shared/grammar-check.ts
  project_ceiling constant integer := 200;
  minute_ceiling constant integer := 20;
begin
  if p_user is null then return null; end if;

  begin
    insert into private.grammar_usage as u (user_id, day, requests)
    values (p_user, quota_day, 1)
    on conflict (user_id, day) do update set requests = u.requests + 1
      where u.requests < account_limit
    returning u.requests into account_count;
    if not found then return null; end if;

    insert into private.grammar_project_usage as p (day, requests)
    values (quota_day, 1)
    on conflict (day) do update set requests = p.requests + 1
      where p.requests < project_ceiling;
    if not found then raise sqlstate 'PT429'; end if;

    insert into private.grammar_minute_usage as m (slot, minute, requests)
    values (extract(minute from quota_minute)::smallint, quota_minute, 1)
    on conflict (slot) do update
      set requests = case when m.minute = excluded.minute then m.requests + 1 else 1 end, minute = excluded.minute
      where m.minute <> excluded.minute or m.requests < minute_ceiling;
    if not found then raise sqlstate 'PT420'; end if;
  exception
    when sqlstate 'PT429' then return null;
    when sqlstate 'PT420' then return 0;
  end;
  return account_count;
end;
$$;
revoke execute on function public.grammar_quota_take(uuid) from public, anon, authenticated;
grant execute on function public.grammar_quota_take(uuid) to service_role;

-- Spec feature 3: learner-added words sync through srs_cards with source 'user'; lesson cards stay 'lesson'.
-- Re-runnable: column and check only added when missing. Existing own_* RLS policies (0001, user_id = auth.uid())
-- already cover every row; they are re-asserted below so the table is never without RLS.
alter table public.srs_cards add column if not exists source text not null default 'lesson';
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'srs_cards_source_check' and conrelid = 'public.srs_cards'::regclass) then
    alter table public.srs_cards add constraint srs_cards_source_check check (source in ('lesson', 'user'));
  end if;
end
$$;
alter table public.srs_cards enable row level security;