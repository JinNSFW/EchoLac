-- Shared authoring workspace is private. The public table contains only the projected, published catalog.
create table if not exists private.landmark_authoring_workspace (
  id smallint primary key check (id = 1),
  revision bigint not null default 0 check (revision >= 0),
  state jsonb not null default '{"sources":{},"jobs":{},"drafts":{},"lessons":{}}'::jsonb
);
revoke all on private.landmark_authoring_workspace from public, anon, authenticated;
alter table private.landmark_authoring_workspace enable row level security;
insert into private.landmark_authoring_workspace (id) values (1) on conflict do nothing;

create table if not exists public.landmark_catalog_live (
  id smallint primary key check (id = 1),
  revision bigint not null,
  catalog jsonb not null,
  published_at timestamptz not null default now()
);
alter table public.landmark_catalog_live enable row level security;
revoke all on public.landmark_catalog_live from public, anon, authenticated;
grant select on public.landmark_catalog_live to anon, authenticated;
drop policy if exists landmark_catalog_published on public.landmark_catalog_live;
create policy landmark_catalog_published on public.landmark_catalog_live for select to anon, authenticated using (true);

create or replace function public.landmark_authoring_read()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'admin and MFA required' using errcode = '42501'; end if;
  return (select jsonb_build_object('revision', w.revision, 'state', w.state, 'catalog', c.catalog)
    from private.landmark_authoring_workspace w left join public.landmark_catalog_live c on c.id = w.id
    where w.id = 1);
end $$;

create or replace function public.landmark_authoring_save(p_expected bigint, p_state jsonb, p_catalog jsonb default null)
returns bigint language plpgsql security definer set search_path = '' as $$
declare v_revision bigint;
begin
  if not private.is_admin() then raise exception 'admin and MFA required' using errcode = '42501'; end if;
  if p_state is null or jsonb_typeof(p_state) <> 'object'
     or jsonb_typeof(p_state -> 'drafts') is distinct from 'object'
     or jsonb_typeof(p_state -> 'lessons') is distinct from 'object'
     or jsonb_typeof(p_state -> 'sources') is distinct from 'object'
     or jsonb_typeof(p_state -> 'jobs') is distinct from 'object'
     or octet_length(p_state::text) > 16777216 then
    raise exception 'invalid authoring workspace' using errcode = '22023';
  end if;
  if p_catalog is not null and (
    jsonb_typeof(p_catalog -> 'landmarks') is distinct from 'array'
    or jsonb_typeof(p_catalog -> 'lessons') is distinct from 'array'
    or p_catalog -> 'schemaVersion' is distinct from '1'::jsonb
    or p_catalog ? 'fixture'
    or octet_length(p_catalog::text) > 4194304
  ) then raise exception 'invalid learner catalog' using errcode = '22023'; end if;
  update private.landmark_authoring_workspace
     set revision = revision + 1, state = p_state
   where id = 1 and revision = p_expected
   returning revision into v_revision;
  if not found then raise exception 'authoring revision changed' using errcode = '40001'; end if;
  if p_catalog is not null then
    insert into public.landmark_catalog_live (id, revision, catalog)
    values (1, v_revision, jsonb_set(p_catalog, '{catalogVersion}', to_jsonb(v_revision)))
    on conflict (id) do update set revision = excluded.revision, catalog = excluded.catalog, published_at = now();
    insert into public.admin_audit_log (actor_id, action, target_table, target_id, details)
    values (auth.uid(), 'landmark_catalog_publish', 'landmark_catalog_live', '1',
      jsonb_build_object('revision', v_revision, 'lesson_count', jsonb_array_length(p_catalog -> 'lessons')));
  end if;
  return v_revision;
end $$;

revoke all on function public.landmark_authoring_read() from public, anon, authenticated;
revoke all on function public.landmark_authoring_save(bigint,jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.landmark_authoring_read() to authenticated;
grant execute on function public.landmark_authoring_save(bigint,jsonb,jsonb) to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime'
                     and schemaname = 'public' and tablename = 'landmark_catalog_live') then
    alter publication supabase_realtime add table public.landmark_catalog_live;
  end if;
end $$;
