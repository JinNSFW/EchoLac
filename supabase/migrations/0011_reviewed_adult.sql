-- Retire the automatic approval from 0007. Only an authorized server-side
-- administrator may set echolac_adult_reviewed after verifying a real adult.
-- Removing the old flag also closes access in Edge Functions still on 0007.
create or replace function private.mark_adult() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.raw_app_meta_data := new.raw_app_meta_data - 'echolac_verified_adult' - 'echolac_adult_reviewed';
  return new;
end $$;

update auth.users
set raw_app_meta_data = raw_app_meta_data - 'echolac_verified_adult'
where raw_app_meta_data ? 'echolac_verified_adult';
