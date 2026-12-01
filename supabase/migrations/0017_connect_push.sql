-- Connect notifications reuse the learner's browser subscription and cron dispatcher.
begin;
alter table private.connect_appointments add column if not exists push_claimed_at timestamptz;
create table if not exists private.connect_push_preferences (
  user_id uuid primary key references auth.users on delete cascade,
  enabled boolean not null,
  changed_at timestamptz not null default now()
);
alter table private.connect_push_preferences enable row level security;
revoke all on private.connect_push_preferences from public, anon, authenticated, service_role;

create or replace function public.connect_push(p_enabled boolean default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then return jsonb_build_object('enabled',false,'available',false); end if;
  if p_enabled is not null then
    perform pg_advisory_xact_lock(4015, 1);
    if not p_enabled or ((select enabled from private.connect_settings) and private.connect_eligible(uid,'student')
      and exists (select 1 from public.learning_reminders where user_id = uid)) then
      insert into private.connect_push_preferences (user_id,enabled) values (uid,p_enabled)
        on conflict (user_id) do update set enabled = excluded.enabled, changed_at = now();
    end if;
  end if;
  return jsonb_build_object('enabled', coalesce((select enabled from private.connect_push_preferences where user_id = uid),false),
    'available', exists (select 1 from public.learning_reminders where user_id = uid));
end;
$$;

create or replace function public.claim_connect_push() returns table (endpoint text,p256dh text,auth_secret text,locale text)
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(4015, 1);
  if not (select enabled from private.connect_settings) then return; end if;
  return query with candidates as (
    select a.request_id from private.connect_appointments a
    join public.connection_requests r on r.id = a.request_id
    join private.connect_push_preferences p on p.user_id = a.student_id and p.enabled and p.changed_at <= r.created_at
    where r.status = 'pending' and r.created_at > now() - interval '15 minutes' and a.starts_at > now()
      and a.push_claimed_at is null and private.connect_eligible(a.student_id,'student')
      and private.connect_eligible(a.tourist_id,'tourist') and not private.connect_blocked(a.student_id,a.tourist_id)
      and exists (select 1 from public.learning_reminders s where s.user_id = a.student_id)
    order by r.created_at limit 10
  ), claimed as (
    update private.connect_appointments a set push_claimed_at = now() from candidates c
    where a.request_id = c.request_id returning a.student_id
  )
  select distinct s.endpoint,s.p256dh,s.auth_secret,s.locale from claimed c
    join public.learning_reminders s on s.user_id = c.student_id;
end;
$$;
revoke execute on function public.connect_push(boolean), public.claim_connect_push() from public, anon, authenticated, service_role;
grant execute on function public.connect_push(boolean) to authenticated;
grant execute on function public.claim_connect_push() to service_role;

create or replace function public.scrub_connect_messages() returns integer
language plpgsql security definer set search_path = '' as $$
declare changed integer;
begin
  with expired as (
    select request_id from private.connect_appointments
    where starts_at <= now() - interval '30 days 1 hour' and message <> ''
    order by starts_at limit 500 for update skip locked
  )
  update private.connect_appointments a set message = '' from expired e where a.request_id = e.request_id;
  get diagnostics changed = row_count;
  return changed;
end;
$$;
revoke execute on function public.scrub_connect_messages() from public, anon, authenticated, service_role;
grant execute on function public.scrub_connect_messages() to service_role;
commit;
