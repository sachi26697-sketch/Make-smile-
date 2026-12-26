begin;

create function public.has_active_entitlement(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select auth.uid() is not null and exists (
    select 1
    from public.user_projects p
    join public.access_entitlements e
      on e.project_id = p.id and e.user_id = p.owner_id
    where p.id = p_project_id
      and p.owner_id = (select auth.uid())
      and e.status = 'active'
      and e.expires_at > now()
  );
$$;

create function public.register_project_asset(
  p_project_id uuid,
  p_storage_path text,
  p_media_type text,
  p_byte_size bigint
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_asset_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;
  if not exists (
    select 1 from public.user_projects p
    where p.id = p_project_id and p.owner_id = v_user_id
  ) then
    raise exception 'Project not found';
  end if;
  if not exists (
    select 1 from public.access_entitlements e
    where e.project_id = p_project_id
      and e.user_id = v_user_id
      and e.status = 'active'
      and e.expires_at > now()
  ) then
    raise exception 'Active editing access required';
  end if;
  if p_storage_path is null
    or char_length(p_storage_path) > 1024
    or p_storage_path like '/%'
    or p_storage_path like '%..%'
    or array_length(storage.foldername(p_storage_path), 1) <> 2
    or (storage.foldername(p_storage_path))[1] <> v_user_id::text
    or (storage.foldername(p_storage_path))[2] <> p_project_id::text
    or storage.filename(p_storage_path) = ''
  then
    raise exception 'Invalid asset path';
  end if;
  if p_media_type not in ('image/jpeg', 'image/png', 'image/webp', 'image/avif') then
    raise exception 'Unsupported media type';
  end if;
  if p_byte_size is null or p_byte_size < 1 or p_byte_size > 10485760 then
    raise exception 'Invalid asset size';
  end if;

  insert into public.project_assets (
    project_id, uploaded_by, bucket_id, storage_path, media_type, byte_size
  ) values (
    p_project_id, v_user_id, 'project-assets', p_storage_path, p_media_type, p_byte_size
  ) returning id into v_asset_id;
  return v_asset_id;
end;
$$;

revoke all on function public.has_active_entitlement(uuid) from public, anon, authenticated;
revoke all on function public.register_project_asset(uuid, text, text, bigint) from public, anon, authenticated;
grant execute on function public.has_active_entitlement(uuid) to authenticated, service_role;
grant execute on function public.register_project_asset(uuid, text, text, bigint) to authenticated, service_role;

commit;
