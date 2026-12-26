begin;

-- Keep the database boundary as strict as the Next.js routes. In particular,
-- an active-looking row must not bypass project status or access_expires_at.
create or replace function public.register_project_asset(p_project_id uuid, p_storage_path text, p_media_type text, p_byte_size bigint)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_user_id uuid := auth.uid(); v_asset_id uuid;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if not exists (select 1 from public.user_projects p where p.id = p_project_id and p.owner_id = v_user_id) then raise exception 'Project not found'; end if;
  if not public.has_active_entitlement(p_project_id) then raise exception 'Active editing access required'; end if;
  if p_storage_path is null or char_length(p_storage_path) > 1024 or p_storage_path like '/%' or p_storage_path like '%..%'
    or array_length(storage.foldername(p_storage_path), 1) <> 2 or (storage.foldername(p_storage_path))[1] <> v_user_id::text
    or (storage.foldername(p_storage_path))[2] <> p_project_id::text or storage.filename(p_storage_path) = '' then raise exception 'Invalid asset path'; end if;
  if p_media_type not in ('image/jpeg', 'image/png', 'image/webp', 'image/avif', 'audio/mpeg', 'audio/wav', 'audio/ogg') then raise exception 'Unsupported media type'; end if;
  if p_byte_size is null or p_byte_size < 1 or p_byte_size > 10485760 then raise exception 'Invalid asset size'; end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'project-assets' and o.name = p_storage_path) then raise exception 'Uploaded object not found'; end if;
  insert into public.project_assets (project_id, uploaded_by, bucket_id, storage_path, media_type, byte_size)
  values (p_project_id, v_user_id, 'project-assets', p_storage_path, p_media_type, p_byte_size) returning id into v_asset_id;
  return v_asset_id;
end;
$$;

create or replace function public.save_editor_project(p_project_id uuid, p_title text, p_content jsonb, p_settings jsonb, p_create_version boolean)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_user_id uuid := auth.uid(); v_template_version_id uuid; v_next_version integer;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if not exists (select 1 from public.user_projects p where p.id = p_project_id and p.owner_id = v_user_id) then raise exception 'Project not found'; end if;
  if not public.has_active_entitlement(p_project_id) then raise exception 'Active editing access required'; end if;
  if p_title is null or char_length(btrim(p_title)) not between 1 and 120 then raise exception 'Invalid project title'; end if;
  if p_content is null or p_settings is null or jsonb_typeof(p_content) <> 'object' or jsonb_typeof(p_settings) <> 'object' then raise exception 'Invalid draft shape'; end if;
  perform pg_advisory_xact_lock(hashtext(p_project_id::text)::bigint);
  select template_version_id into v_template_version_id from public.user_projects where id = p_project_id;
  update public.user_projects set title = btrim(p_title), content = p_content, settings = p_settings, updated_at = now() where id = p_project_id and owner_id = v_user_id;
  if coalesce(p_create_version, false) then
    select coalesce(max(version_number), 0) + 1 into v_next_version from public.project_versions where project_id = p_project_id;
    insert into public.project_versions (project_id, version_number, template_version_id, title, content, settings, status, created_by)
    values (p_project_id, v_next_version, v_template_version_id, btrim(p_title), p_content, p_settings, 'draft', v_user_id);
  end if;
  return p_project_id;
end;
$$;

create or replace function public.restore_editor_version(p_project_id uuid, p_version_id uuid)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user_id uuid := auth.uid(); v_content jsonb; v_settings jsonb; v_template_version_id uuid; v_title text; v_next_version integer;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if not exists (select 1 from public.user_projects p where p.id = p_project_id and p.owner_id = v_user_id) then raise exception 'Project not found'; end if;
  if not public.has_active_entitlement(p_project_id) then raise exception 'Active editing access required'; end if;
  perform pg_advisory_xact_lock(hashtext(p_project_id::text)::bigint);
  select v.content, v.settings, v.template_version_id, v.title into v_content, v_settings, v_template_version_id, v_title
  from public.project_versions v where v.id = p_version_id and v.project_id = p_project_id;
  if v_template_version_id is null then raise exception 'Version not found'; end if;
  update public.user_projects set title = coalesce(v_title, title), content = v_content, settings = v_settings, updated_at = now() where id = p_project_id and owner_id = v_user_id;
  select coalesce(max(version_number), 0) + 1 into v_next_version from public.project_versions where project_id = p_project_id;
  insert into public.project_versions (project_id, version_number, template_version_id, title, content, settings, status, created_by)
  values (p_project_id, v_next_version, v_template_version_id, coalesce(v_title, (select p.title from public.user_projects p where p.id = p_project_id)), v_content, v_settings, 'draft', v_user_id);
  return p_project_id;
end;
$$;

create or replace function public.delete_project_asset(p_project_id uuid, p_asset_id uuid)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare v_user_id uuid := auth.uid(); v_storage_path text;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if not exists (select 1 from public.user_projects p where p.id = p_project_id and p.owner_id = v_user_id) then raise exception 'Project not found'; end if;
  if not public.has_active_entitlement(p_project_id) then raise exception 'Active editing access required'; end if;
  select a.storage_path into v_storage_path from public.project_assets a where a.id = p_asset_id and a.project_id = p_project_id and a.uploaded_by = v_user_id;
  if v_storage_path is null then raise exception 'Asset not found'; end if;
  delete from public.project_assets where id = p_asset_id and project_id = p_project_id and uploaded_by = v_user_id;
  return v_storage_path;
end;
$$;

revoke all on function public.register_project_asset(uuid, text, text, bigint) from public, anon, authenticated;
revoke all on function public.save_editor_project(uuid, text, jsonb, jsonb, boolean) from public, anon, authenticated;
revoke all on function public.restore_editor_version(uuid, uuid) from public, anon, authenticated;
revoke all on function public.delete_project_asset(uuid, uuid) from public, anon, authenticated;
grant execute on function public.register_project_asset(uuid, text, text, bigint) to authenticated, service_role;
grant execute on function public.save_editor_project(uuid, text, jsonb, jsonb, boolean) to authenticated, service_role;
grant execute on function public.restore_editor_version(uuid, uuid) to authenticated, service_role;
grant execute on function public.delete_project_asset(uuid, uuid) to authenticated, service_role;
commit;
