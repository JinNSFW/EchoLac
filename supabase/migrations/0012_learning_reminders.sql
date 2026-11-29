create table if not exists public.learning_reminders (
  endpoint text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  p256dh text not null,
  auth_secret text not null,
  local_time time not null,
  time_zone text not null,
  locale text not null check (locale in ('vi', 'en')),
  due_at timestamptz not null,
  last_claimed_at timestamptz
);
alter table public.learning_reminders enable row level security;
revoke all on public.learning_reminders from public, anon, authenticated;
grant select, insert, update, delete on public.learning_reminders to service_role;
create index if not exists learning_reminders_due on public.learning_reminders(due_at);
create index if not exists learning_reminders_owner on public.learning_reminders(user_id);

create table if not exists private.reminder_dispatch (
  singleton boolean primary key default true check (singleton),
  checked_at timestamptz not null
);
grant select, insert, update on private.reminder_dispatch to service_role;

create or replace function private.next_learning_reminder(p_time time, p_zone text, p_after timestamptz)
returns timestamptz language sql stable set search_path = '' as $$
  select case when ((p_after at time zone p_zone)::date + p_time) at time zone p_zone > p_after
    then ((p_after at time zone p_zone)::date + p_time) at time zone p_zone
    else (((p_after at time zone p_zone)::date + 1) + p_time) at time zone p_zone
  end
$$;
revoke all on function private.next_learning_reminder(time, text, timestamptz) from public;
grant execute on function private.next_learning_reminder(time, text, timestamptz) to service_role;

create or replace function public.save_learning_reminder(
  p_user uuid, p_endpoint text, p_p256dh text, p_auth text, p_time time, p_zone text, p_locale text
) returns boolean language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = p_zone) then return false; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text, 0));
  if (select count(*) from public.learning_reminders where user_id = p_user) >= 5
    and not exists (select 1 from public.learning_reminders where user_id = p_user and endpoint = p_endpoint)
    then return false; end if;
  insert into public.learning_reminders as existing
    (endpoint, user_id, p256dh, auth_secret, local_time, time_zone, locale, due_at)
  values (p_endpoint, p_user, p_p256dh, p_auth, p_time, p_zone, p_locale,
    private.next_learning_reminder(p_time, p_zone, now()))
  on conflict (endpoint) do update set
    p256dh = excluded.p256dh, auth_secret = excluded.auth_secret, local_time = excluded.local_time,
    time_zone = excluded.time_zone, locale = excluded.locale,
    due_at = case when (existing.last_claimed_at at time zone p_zone)::date = (now() at time zone p_zone)::date
      then (((now() at time zone p_zone)::date + 1) + p_time) at time zone p_zone
      else excluded.due_at end
  where existing.user_id = p_user;
  return found;
end;
$$;

create or replace function public.claim_learning_reminders()
returns table(endpoint text, p256dh text, auth_secret text, locale text) language plpgsql set search_path = '' as $$
begin
  insert into private.reminder_dispatch (singleton, checked_at) values (true, now())
    on conflict (singleton) do update set checked_at = excluded.checked_at;
  return query
    with due as (
      select r.endpoint, r.due_at from public.learning_reminders r where r.due_at <= now()
      order by r.due_at limit 25 for update skip locked
    ), claimed as (
      update public.learning_reminders r
      set due_at = case when due.due_at > now() - interval '30 minutes'
          then private.next_learning_reminder(r.local_time, r.time_zone, due.due_at)
          else private.next_learning_reminder(r.local_time, r.time_zone, now()) end,
          last_claimed_at = case when due.due_at > now() - interval '30 minutes' then now() else r.last_claimed_at end
      from due where r.endpoint = due.endpoint
      returning r.endpoint, r.p256dh, r.auth_secret, r.locale, due.due_at as scheduled_for
    )
    select c.endpoint, c.p256dh, c.auth_secret, c.locale from claimed c
    where c.scheduled_for > now() - interval '30 minutes';
end;
$$;

create or replace function public.learning_reminder_ready()
returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from private.reminder_dispatch where checked_at > now() - interval '20 minutes')
$$;
revoke all on function public.save_learning_reminder(uuid,text,text,text,time,text,text),
  public.claim_learning_reminders(), public.learning_reminder_ready() from public, anon, authenticated;
grant execute on function public.save_learning_reminder(uuid,text,text,text,time,text,text),
  public.claim_learning_reminders(), public.learning_reminder_ready() to service_role;
