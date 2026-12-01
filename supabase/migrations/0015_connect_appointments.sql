-- R-14 to R-18. The pilot starts closed. Existing AI age metadata is independent.
begin;

create table if not exists private.connect_settings (
  id boolean primary key default true check (id),
  enabled boolean not null default false
);
insert into private.connect_settings (id) values (true) on conflict do nothing;

create table if not exists private.connect_adults (
  user_id uuid primary key references auth.users on delete cascade,
  declared_at timestamptz not null default now(),
  approved_at timestamptz,
  approved_by uuid references auth.users on delete set null
);
alter table private.connect_adults add column if not exists interests text[] not null default '{}';
create table if not exists private.connect_slots (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references auth.users on delete cascade,
  location_id text not null references public.locations,
  starts_at timestamptz not null,
  active boolean not null default true,
  unique (student_id, location_id, starts_at)
);
create table if not exists private.connect_appointments (
  request_id uuid primary key references public.connection_requests on delete cascade,
  slot_id uuid references private.connect_slots on delete set null,
  tourist_id uuid not null references auth.users on delete cascade,
  student_id uuid not null references auth.users on delete cascade,
  starts_at timestamptz not null,
  message text not null check (char_length(message) <= 300),
  retry_id uuid not null,
  unique (tourist_id, retry_id)
);
create index if not exists connect_appointments_student on private.connect_appointments (student_id, starts_at);
create table if not exists private.connect_daily (
  tourist_id uuid not null references auth.users on delete cascade,
  day date not null,
  sent integer not null check (sent between 1 and 10),
  primary key (tourist_id, day)
);
create table if not exists private.connect_reviews (
  request_id uuid references private.connect_appointments on delete cascade,
  author_id uuid references auth.users on delete cascade,
  rating integer not null check (rating between 1 and 5),
  primary key (request_id, author_id)
);
alter table private.connect_settings enable row level security;
alter table private.connect_adults enable row level security;
alter table private.connect_slots enable row level security;
alter table private.connect_appointments enable row level security;
alter table private.connect_daily enable row level security;
alter table private.connect_reviews enable row level security;
revoke all on private.connect_settings, private.connect_adults, private.connect_slots,
  private.connect_appointments, private.connect_daily, private.connect_reviews from public, anon, authenticated, service_role;

create or replace function private.connect_email_ok(p_user uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from auth.users where id = p_user and not is_anonymous and email is not null and email_confirmed_at is not null);
$$;
create or replace function private.connect_age_conflict(p_user uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from public.profiles where id = p_user
    and (age_group = 'minor' or birth_year > extract(year from now() at time zone 'Asia/Ho_Chi_Minh') - 18));
$$;
create or replace function private.connect_eligible(p_user uuid, p_role text) returns boolean
language sql stable set search_path = '' as $$
  select private.connect_email_ok(p_user) and not private.connect_age_conflict(p_user) and exists (
    select 1 from private.connect_adults a join public.profiles p on p.id = a.user_id
    where p.id = p_user and p.role = p_role and a.approved_at is not null
    and p.age_group = 'adult' and p.verification_status = 'verified'
    and (p_role = 'tourist' or p.level in ('A2', 'B1', 'B2', 'C1', 'C2'))
  );
$$;
create or replace function private.connect_blocked(a uuid, b uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from public.blocks where (blocker_id, blocked_id) in ((a,b),(b,a)));
$$;
create or replace function private.connect_has_contact(value text) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(normalize(value, NFKC) ~* '[@]|https?:|www[.]|[[:alnum:]-]+[.][[:alpha:]]{2,24}([^[:alnum:]]|$)|([0-9][[:space:]().+-]*){7}', false);
$$;

-- Serialize pilot mutations, including the existing direct block writer. Pilot volume is deliberately bounded.
create or replace function private.connect_lock_block() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(4015, 1);
  return new;
end;
$$;
create or replace trigger connect_lock_block before insert on public.blocks
for each row execute function private.connect_lock_block();

create or replace function public.connect_admin(p_action text, p_user uuid default null, p_value boolean default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if p_action = 'status' then
    return jsonb_build_object('enabled', (select enabled from private.connect_settings), 'reviews',
      coalesce((select jsonb_agg(jsonb_build_object('id', user_id, 'approved', approved_at is not null)) from private.connect_adults), '[]'::jsonb));
  end if;
  perform pg_advisory_xact_lock(4015, 1);
  if p_action = 'enable' and p_value is not null then
    update private.connect_settings set enabled = p_value;
  elsif p_action = 'review' and p_value is not null and p_user is not null then
    update private.connect_adults a set approved_at = case when p_value then now() end,
      approved_by = case when p_value then auth.uid() end where a.user_id = p_user
      and (not p_value or (private.connect_email_ok(p_user) and not private.connect_age_conflict(p_user) and exists (
        select 1 from public.profiles p where p.id = p_user and p.role in ('student','tourist')
        and p.age_group = 'adult' and p.verification_status = 'verified')));
    if not found then raise exception 'No eligible age declaration' using errcode = '22023'; end if;
  else
    raise exception 'Invalid action' using errcode = '22023';
  end if;
  insert into public.admin_audit_log (actor_id, action, target_table, target_id, details)
  values (auth.uid(), 'connect_' || p_action, 'connect', coalesce(p_user::text, 'pilot'), jsonb_build_object('value', p_value));
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.connect_read(p_location text default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  role_name text;
  gate text;
  is_open boolean := (select enabled from private.connect_settings);
  bookings jsonb := '[]'::jsonb;
  slots jsonb := '[]'::jsonb;
begin
  if uid is null then return jsonb_build_object('gate', 'auth'); end if;
  select p.role into role_name from public.profiles p where p.id = uid;
  gate := case when not is_open then 'pilot-closed'
    when not private.connect_email_ok(uid) then 'email-required'
    when private.connect_age_conflict(uid) then 'age-ineligible'
    when not exists (select 1 from private.connect_adults where user_id = uid) then 'declare-adult'
    when role_name = 'student' and exists (
      select 1 from private.connect_adults a join public.profiles p on p.id = a.user_id
      where a.user_id = uid and a.approved_at is not null and p.verification_status = 'verified'
        and coalesce(p.level,'') not in ('A2','B1','B2','C1','C2')) then 'level-below-minimum'
    when not private.connect_eligible(uid, role_name) then 'awaiting-review'
    else 'ready' end;
  if gate = 'ready' then
    select coalesce(jsonb_agg(to_jsonb(result)), '[]'::jsonb) into bookings from (
      select r.id, r.tourist_id, r.student_id, r.location_id, r.mode, r.created_at, a.starts_at,
        case when r.status = 'pending' and a.starts_at <= now() then 'expired' else r.status end as status,
        case when not private.connect_has_contact(p.display_name) then p.display_name end as display_name,
        case when (r.status = 'accepted' or (r.status = 'pending' and a.starts_at > now()))
          and now() < a.starts_at + interval '30 days 1 hour' then a.message end as message,
        r.status = 'accepted' and now() >= a.starts_at + interval '1 hour'
          and not exists (select 1 from private.connect_reviews v where v.request_id = r.id and v.author_id = uid)
          and not exists (select 1 from public.reports v where v.request_id = r.id and v.reporter_id = uid and v.reason = 'no-show') as can_review
      from private.connect_appointments a join public.connection_requests r on r.id = a.request_id
      join public.profiles p on p.id = case when uid = a.tourist_id then a.student_id else a.tourist_id end
      join public.locations l on l.id = r.location_id and l.approved
      where uid in (a.tourist_id,a.student_id) and not private.connect_blocked(a.tourist_id,a.student_id)
        and private.connect_eligible(a.tourist_id,'tourist') and private.connect_eligible(a.student_id,'student')
      order by case when (r.status = 'pending' and a.starts_at > now())
        or (r.status = 'accepted' and a.starts_at + interval '1 hour' > now()) then a.starts_at end asc nulls last,
        a.starts_at desc, r.id limit 100
    ) result;
    select coalesce(jsonb_agg(to_jsonb(result)), '[]'::jsonb) into slots from (
      select s.id, s.student_id, s.location_id, s.starts_at,
        case when not private.connect_has_contact(p.display_name) then p.display_name end as display_name, p.level, adult.interests
      from private.connect_slots s join public.locations l on l.id = s.location_id and l.approved
      join public.profiles p on p.id = s.student_id
      join private.connect_adults adult on adult.user_id = s.student_id
      where s.active and s.starts_at > now() and (
        (role_name = 'student' and s.student_id = uid) or (role_name = 'tourist' and s.location_id = p_location
          and private.connect_eligible(s.student_id,'student') and not private.connect_blocked(uid,s.student_id)
          and not exists (select 1 from private.connect_appointments a join public.connection_requests r on r.id = a.request_id
            where r.status = 'accepted' and (a.student_id = s.student_id or a.tourist_id = uid)
              and abs(extract(epoch from a.starts_at - s.starts_at)) < 3600)))
      order by s.starts_at limit 100
    ) result;
  end if;
  return jsonb_build_object('gate', gate, 'bookings', bookings, 'slots', slots,
    'interests', coalesce((select interests from private.connect_adults where user_id = uid and gate = 'ready'), '{}'));
end;
$$;

revoke execute on function private.connect_email_ok(uuid), private.connect_age_conflict(uuid), private.connect_eligible(uuid,text),
  private.connect_blocked(uuid,uuid), private.connect_lock_block(), private.connect_has_contact(text) from public, anon, authenticated, service_role;
revoke execute on function public.connect_admin(text,uuid,boolean), public.connect_read(text) from public, anon, authenticated, service_role;
grant execute on function public.connect_admin(text,uuid,boolean), public.connect_read(text) to authenticated;
commit;
