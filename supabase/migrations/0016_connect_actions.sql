-- R-16. Admission, availability, quota and appointment transitions use one transaction.
begin;

create or replace function public.connect_write(p_action text, p_data jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  now_at timestamptz;
  local_day date;
  role_name text;
  slot private.connect_slots;
  appt private.connect_appointments;
  request public.connection_requests;
  id_arg uuid;
  retry uuid;
  slot_time timestamptz;
  local_time time;
  loc text;
  msg text;
  decision text;
  rating int;
begin
  if uid is null then return jsonb_build_object('reason','auth'); end if;
  perform pg_advisory_xact_lock(4015, 1);
  now_at := clock_timestamp();
  local_day := (now_at at time zone 'Asia/Ho_Chi_Minh')::date;
  if not coalesce((select enabled from private.connect_settings), false) then
    return jsonb_build_object('reason','pilot-closed');
  end if;
  if not private.connect_email_ok(uid) then return jsonb_build_object('reason','email-required'); end if;
  select p.role into role_name from public.profiles p where p.id = uid;
  if private.connect_age_conflict(uid) then
    return jsonb_build_object('reason','age-ineligible');
  end if;

  if p_action = 'declare' and role_name in ('student','tourist') and p_data -> 'adult' = 'true'::jsonb then
    insert into private.connect_adults (user_id) values (uid) on conflict do nothing;
    return jsonb_build_object('ok', true);
  end if;
  if not private.connect_eligible(uid,role_name) then return jsonb_build_object('reason','awaiting-review'); end if;

  if p_action = 'interests' and role_name = 'student' and jsonb_typeof(p_data -> 'items') = 'array' then
    if jsonb_array_length(p_data -> 'items') > 6 or exists (
      select 1 from jsonb_array_elements_text(p_data -> 'items') k(value)
      where k.value is null or k.value not in ('history','food','architecture','crafts','nature','festivals')) then
      return jsonb_build_object('reason','request');
    end if;
    update private.connect_adults set interests = array(select distinct k.value from jsonb_array_elements_text(p_data -> 'items') k(value) order by k.value)
      where user_id = uid;
    return jsonb_build_object('ok',true);
  end if;

  if p_action = 'slot-add' and role_name = 'student' then
    loc := p_data ->> 'location_id';
    slot_time := (p_data ->> 'starts_at')::timestamptz;
    local_time := (slot_time at time zone 'Asia/Ho_Chi_Minh')::time;
    if local_time < time '07:00' or local_time > time '18:00' then
      return jsonb_build_object('reason','outside-hours');
    end if;
    if slot_time is null or slot_time <= now_at or slot_time > now_at + interval '30 days'
      or not exists (select 1 from public.locations where id = loc and approved) then
      return jsonb_build_object('reason','session-invalid');
    end if;
    if (select count(*) from private.connect_slots where student_id = uid and active and starts_at > now_at) >= 30 then
      return jsonb_build_object('reason','slot-limit');
    end if;
    insert into private.connect_slots (student_id,location_id,starts_at) values (uid,loc,slot_time)
      on conflict (student_id,location_id,starts_at) do update set active = true;
    return jsonb_build_object('ok',true);
  end if;

  id_arg := (p_data ->> 'id')::uuid;
  if p_action = 'slot-remove' and role_name = 'student' then
    update private.connect_slots set active = false where id = id_arg and student_id = uid;
    update public.connection_requests set status = 'cancelled' where status = 'pending' and id in (
      select request_id from private.connect_appointments where slot_id = id_arg and student_id = uid);
    return jsonb_build_object('ok',true);
  end if;

  if p_action = 'request' and role_name = 'tourist' then
    retry := (p_data ->> 'retry_id')::uuid;
    msg := btrim(coalesce(p_data ->> 'message',''));
    if retry is null or char_length(msg) > 300 then return jsonb_build_object('reason','request'); end if;
    if private.connect_has_contact(msg) then
      return jsonb_build_object('reason','contact-in-message');
    end if;
    select * into slot from private.connect_slots where id = id_arg;
    if slot.id is null or not private.connect_eligible(slot.student_id,'student') or private.connect_blocked(uid,slot.student_id) then
      return jsonb_build_object('reason','session-invalid');
    end if;
    select * into appt from private.connect_appointments where tourist_id = uid and retry_id = retry;
    if found then
      if appt.slot_id is distinct from slot.id then return jsonb_build_object('reason','request'); end if;
      return jsonb_build_object('ok',true,'id',appt.request_id);
    end if;
    if not slot.active or slot.starts_at <= now_at or not exists (select 1 from public.locations where id = slot.location_id and approved) then
      return jsonb_build_object('reason','session-invalid');
    end if;
    if exists (select 1 from private.connect_appointments a join public.connection_requests r on r.id = a.request_id
      where r.status = 'accepted' and (a.student_id = slot.student_id or a.tourist_id = uid)
      and abs(extract(epoch from a.starts_at - slot.starts_at)) < 3600) then return jsonb_build_object('reason','session-invalid'); end if;
    if exists (select 1 from private.connect_appointments a join public.connection_requests r on r.id = a.request_id
      where a.tourist_id = uid and a.slot_id = slot.id and r.status = 'pending') then return jsonb_build_object('reason','duplicate-request'); end if;
    if (select count(*) from private.connect_appointments a join public.connection_requests r on r.id = a.request_id
      where a.tourist_id = uid and a.starts_at > now_at and r.status = 'pending') >= 5 then
      return jsonb_build_object('reason','pending-limit');
    end if;
    insert into private.connect_daily as quota (tourist_id,day,sent) values (uid,local_day,1)
      on conflict (tourist_id,day) do update set sent = quota.sent + 1 where quota.sent < 10;
    if not found then return jsonb_build_object('reason','daily-limit'); end if;
    insert into public.connection_requests (tourist_id,student_id,location_id,mode)
      values (uid,slot.student_id,slot.location_id,'one-to-one') returning id into id_arg;
    insert into private.connect_appointments (request_id,slot_id,tourist_id,student_id,starts_at,message,retry_id)
      values (id_arg,slot.id,uid,slot.student_id,slot.starts_at,msg,retry);
    return jsonb_build_object('ok',true,'id',id_arg);
  end if;

  select * into appt from private.connect_appointments where request_id = id_arg and uid in (tourist_id,student_id);
  if not found or private.connect_blocked(appt.tourist_id,appt.student_id) then return jsonb_build_object('reason','not-found'); end if;
  select * into request from public.connection_requests where id = id_arg for update;
  if p_action = 'review' then
    if request.status <> 'accepted'
      or now_at < appt.starts_at + interval '1 hour'
      or not private.connect_eligible(appt.tourist_id,'tourist') or not private.connect_eligible(appt.student_id,'student') then
      return jsonb_build_object('reason','request');
    end if;
    if p_data ->> 'outcome' = 'no-show' then
      if exists (select 1 from private.connect_reviews where request_id = id_arg and author_id = uid) then
        return jsonb_build_object('reason','already-reviewed');
      end if;
      if not exists (select 1 from public.reports where reporter_id = uid and request_id = id_arg and reason = 'no-show') then
        insert into public.reports (reporter_id,reported_id,request_id,reason)
          values (uid,case when uid = appt.tourist_id then appt.student_id else appt.tourist_id end,id_arg,'no-show');
      end if;
      return jsonb_build_object('ok',true);
    end if;
    rating := (p_data ->> 'rating')::int;
    if rating is null or rating not between 1 and 5 then return jsonb_build_object('reason','request'); end if;
    if exists (select 1 from public.reports where reporter_id = uid and request_id = id_arg and reason = 'no-show') then
      return jsonb_build_object('reason','already-reviewed');
    end if;
    insert into private.connect_reviews (request_id,author_id,rating) values (id_arg,uid,rating) on conflict do nothing;
    return jsonb_build_object('ok',true);
  end if;
  decision := p_data ->> 'decision';
  if p_action <> 'respond' or decision is null or decision not in ('accepted','declined','cancelled')
    or (decision in ('accepted','declined') and uid <> appt.student_id)
    or (decision = 'cancelled' and request.status = 'pending' and uid <> appt.tourist_id) then
    return jsonb_build_object('reason','wrong-party');
  end if;
  if request.status = decision then return jsonb_build_object('ok',true); end if;
  if now_at >= appt.starts_at or not (request.status = 'pending' or (request.status = 'accepted' and decision = 'cancelled')) then
    return jsonb_build_object('reason','not-pending');
  end if;
  if decision = 'accepted' then
    if not private.connect_eligible(appt.tourist_id,'tourist') or not private.connect_eligible(appt.student_id,'student')
      or not exists (select 1 from private.connect_slots where id = appt.slot_id and active)
      or not exists (select 1 from public.locations where id = request.location_id and approved) then
      return jsonb_build_object('reason','session-invalid');
    end if;
    if (select count(*) from private.connect_appointments a join public.connection_requests r on r.id = a.request_id
      where a.student_id = uid and r.status = 'accepted' and a.starts_at + interval '1 hour' > now_at) >= 3 then
      return jsonb_build_object('reason','appointment-limit');
    end if;
    if exists (select 1 from private.connect_appointments a join public.connection_requests r on r.id = a.request_id
      where r.status = 'accepted' and (a.student_id = uid or a.tourist_id = appt.tourist_id)
      and abs(extract(epoch from a.starts_at - appt.starts_at)) < 3600) then return jsonb_build_object('reason','session-invalid'); end if;
  end if;
  update public.connection_requests set status = decision where id = id_arg;
  return jsonb_build_object('ok',true);
exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
  return jsonb_build_object('reason','request');
end;
$$;

revoke execute on function public.connect_write(text,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.connect_write(text,jsonb) to authenticated;

-- Participant reads of old group rows still exclude both directions of a block.
create or replace function private.connect_legacy_visible(p_tourist uuid, p_student uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) in (p_tourist,p_student)
    and (select enabled from private.connect_settings)
    and (p_student is null or not private.connect_blocked(p_tourist,p_student));
$$;
revoke execute on function private.connect_legacy_visible(uuid,uuid) from public, anon, authenticated, service_role;
grant execute on function private.connect_legacy_visible(uuid,uuid) to authenticated;

-- The new participant-side read goes through connect_read. Moderation keeps its admin policy.
alter policy party_select on public.connection_requests using (
  mode <> 'one-to-one' and private.connect_legacy_visible(tourist_id,student_id));

-- Older deployed Edge Functions can finish legacy records, but cannot start or accept a meeting.
create or replace function private.connect_legacy_writer_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user = 'service_role' and (new.mode = 'one-to-one' or tg_op = 'INSERT' or new.status = 'accepted') then
    raise exception 'Use the appointment RPC' using errcode = '42501';
  end if;
  return new;
end;
$$;
create or replace trigger connect_legacy_writer_guard before insert or update on public.connection_requests
for each row execute function private.connect_legacy_writer_guard();
revoke execute on function private.connect_legacy_writer_guard() from public, anon, authenticated, service_role;

create or replace function public.safe_profiles(p_ids uuid[])
returns table (id uuid, display_name text, level text, role text)
language sql stable security definer set search_path = '' as $$
  select p.id, case when p.role = 'tourist' then null else p.display_name end, p.level, p.role
  from public.profiles p
  where (select auth.uid()) is not null and cardinality(p_ids) <= 100 and p.id = any (p_ids)
    and p.age_group = 'adult' and p.verification_status = 'verified'
    and exists (select 1 from public.connection_requests r where r.mode = 'supervised-group'
      and (r.tourist_id,r.student_id) in ((auth.uid(),p.id),(p.id,auth.uid()))
      and private.connect_legacy_visible(r.tourist_id,r.student_id));
$$;
commit;
