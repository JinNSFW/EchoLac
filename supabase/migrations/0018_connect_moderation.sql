begin;

-- A retained request reference lets either party report or block even when the pilot is closed.
-- The list contains no display name, user ID, message or contact details.
create or replace function public.connect_safety(p_action text, p_request uuid default null, p_reason text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  counterpart uuid;
begin
  if uid is null then return jsonb_build_object('reason','auth'); end if;
  if p_action = 'list' then
    return coalesce((select jsonb_agg(to_jsonb(entry)) from (
      select a.request_id as id, a.starts_at, r.location_id,
        r.status = 'accepted' and a.starts_at + interval '1 hour' <= now()
          and not exists (select 1 from private.connect_reviews v where v.request_id = r.id and v.author_id = uid)
          and not exists (select 1 from public.reports v where v.request_id = r.id and v.reporter_id = uid and v.reason = 'no-show') as can_report_no_show
      from private.connect_appointments a join public.connection_requests r on r.id = a.request_id
      where uid in (a.student_id,a.tourist_id) and not private.connect_blocked(a.student_id,a.tourist_id)
      order by a.starts_at desc limit 100
    ) entry), '[]'::jsonb);
  end if;
  perform pg_advisory_xact_lock(4015, 1);
  select case when uid = a.student_id then a.tourist_id else a.student_id end into counterpart
  from private.connect_appointments a where a.request_id = p_request and uid in (a.student_id,a.tourist_id);
  if counterpart is null then return jsonb_build_object('reason','not-found'); end if;
  if p_action = 'block' then
    insert into public.blocks (blocker_id,blocked_id) values (uid,counterpart) on conflict do nothing;
  elsif p_action = 'report' and p_reason in ('spam','inappropriate','unsafe','contact','no-show') then
    if p_reason = 'no-show' and not exists (select 1 from private.connect_appointments a
      join public.connection_requests r on r.id = a.request_id and r.status = 'accepted'
      where a.request_id = p_request and a.starts_at + interval '1 hour' <= now()
        and not exists (select 1 from private.connect_reviews where request_id = p_request and author_id = uid)) then
      return jsonb_build_object('reason','request');
    end if;
    if not exists (select 1 from public.reports where reporter_id = uid and request_id = p_request and reason = p_reason) then
      insert into public.reports (reporter_id,reported_id,request_id,reason) values (uid,counterpart,p_request,p_reason);
    end if;
  else
    return jsonb_build_object('reason','request');
  end if;
  return jsonb_build_object('ok',true);
end;
$$;

create or replace function public.connect_admin_bookings() returns table (id uuid, starts_at timestamptz, reported_message text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return query select a.request_id, a.starts_at,
    case when now() < a.starts_at + interval '30 days 1 hour'
      and exists (select 1 from public.reports r where r.request_id = a.request_id) then nullif(a.message,'') end
    from private.connect_appointments a order by a.starts_at desc limit 500;
end;
$$;

create or replace function private.connect_report_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.request_id is not null and not exists (
    select 1 from public.connection_requests r where r.id = new.request_id and
    ((r.tourist_id = new.reporter_id and r.student_id is not distinct from new.reported_id)
      or (r.student_id = new.reporter_id and r.tourist_id = new.reported_id))
  ) then raise exception 'Request is not reportable by this user' using errcode = '42501'; end if;
  return new;
end;
$$;
create or replace trigger connect_report_guard before insert on public.reports
for each row execute function private.connect_report_guard();

alter policy own_insert on public.reports with check (
  reporter_id = (select auth.uid()) and status = 'open' and reason <> 'no-show');

-- Keep the RLS read path while removing caller-supplied IDs from the policy helper exposed to authenticated.
create or replace function private.connect_visible_legacy_requests() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select r.id from public.connection_requests r
  where r.mode = 'supervised-group'
    and ((select auth.uid()) = r.tourist_id or (select auth.uid()) = r.student_id)
    and private.connect_legacy_visible(r.tourist_id, r.student_id);
$$;
revoke execute on function private.connect_visible_legacy_requests() from public, anon, authenticated, service_role;
grant execute on function private.connect_visible_legacy_requests() to authenticated;
alter policy party_select on public.connection_requests using (
  mode = 'supervised-group' and id in (select private.connect_visible_legacy_requests()));
revoke execute on function private.connect_legacy_visible(uuid,uuid) from authenticated;

revoke execute on function private.connect_report_guard() from public, anon, authenticated, service_role;
revoke execute on function public.connect_safety(text,uuid,text), public.connect_admin_bookings() from public, anon, authenticated, service_role;
grant execute on function public.connect_safety(text,uuid,text), public.connect_admin_bookings() to authenticated;
commit;
