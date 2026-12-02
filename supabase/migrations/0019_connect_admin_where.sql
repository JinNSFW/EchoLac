-- Fix 0015: PostgREST runs pg_safeupdate, which rejects an UPDATE without WHERE ("Mở thí điểm" failed on 02/12/2026).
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
    update private.connect_settings set enabled = p_value where id;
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
revoke execute on function public.connect_admin(text,uuid,boolean) from public, anon, authenticated, service_role;
grant execute on function public.connect_admin(text,uuid,boolean) to authenticated;
