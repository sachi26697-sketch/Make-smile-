begin;

-- Keep direct Storage access consistent with the editor API. The path still
-- identifies an owned project, but ownership alone is not editing permission.
create or replace function public.can_access_project_asset(path text)
returns boolean
language sql
stable
set search_path = public, pg_temp
as $$
  select (storage.foldername(path))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.user_projects p
      where p.id = case
        when (storage.foldername(path))[2] ~ '^[0-9a-fA-F-]{36}$'
        then (storage.foldername(path))[2]::uuid
        else null
      end
      and p.owner_id = (select auth.uid())
      and public.has_active_entitlement(p.id)
    );
$$;

-- Do not create metadata for a path that was never uploaded. The route uploads
-- first and then registers the object; direct RPC callers get the same guard.
create or replace function public.register_project_asset(p_project_id uuid, p_storage_path text, p_media_type text, p_byte_size bigint)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_user_id uuid := auth.uid(); v_asset_id uuid;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if not exists (select 1 from public.user_projects p where p.id = p_project_id and p.owner_id = v_user_id) then raise exception 'Project not found'; end if;
  if not exists (select 1 from public.access_entitlements e where e.project_id = p_project_id and e.user_id = v_user_id and e.status = 'active' and e.expires_at > now()) then raise exception 'Active editing access required'; end if;
  if p_storage_path is null or char_length(p_storage_path) > 1024 or p_storage_path like '/%' or p_storage_path like '%..%'
    or array_length(storage.foldername(p_storage_path), 1) <> 2 or (storage.foldername(p_storage_path))[1] <> v_user_id::text
    or (storage.foldername(p_storage_path))[2] <> p_project_id::text or storage.filename(p_storage_path) = '' then raise exception 'Invalid asset path'; end if;
  if p_media_type not in ('image/jpeg', 'image/png', 'image/webp', 'image/avif', 'audio/mpeg', 'audio/wav', 'audio/ogg') then raise exception 'Unsupported media type'; end if;
  if p_byte_size is null or p_byte_size < 1 or p_byte_size > 10485760 then raise exception 'Invalid asset size'; end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'project-assets' and o.name = p_storage_path) then
    raise exception 'Uploaded object not found';
  end if;
  insert into public.project_assets (project_id, uploaded_by, bucket_id, storage_path, media_type, byte_size)
  values (p_project_id, v_user_id, 'project-assets', p_storage_path, p_media_type, p_byte_size) returning id into v_asset_id;
  return v_asset_id;
end;
$$;

revoke all on function public.can_access_project_asset(text) from public, anon, authenticated;
grant execute on function public.can_access_project_asset(text) to authenticated, service_role;
revoke all on function public.register_project_asset(uuid, text, text, bigint) from public, anon, authenticated;
grant execute on function public.register_project_asset(uuid, text, text, bigint) to authenticated, service_role;

commit;
