begin;

-- Phase 6: one multi-tenant publishing engine. This is a local draft migration;
-- it has not been applied to the connected project. Validate in a transaction
-- and reconcile remote migration IDs before any deliberate apply.

-- Verify that every media reference in a publish payload is an owned asset and
-- that the exact path/media type captured by the editor is the registered one.
create or replace function public.assert_published_media(p_project_id uuid, p_settings jsonb)
returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_image jsonb;
  v_audio jsonb;
begin
  if p_settings is null or coalesce(jsonb_typeof(p_settings), 'missing') <> 'object'
    or coalesce(jsonb_typeof(p_settings->'images'), 'missing') <> 'array' then
    raise exception 'Invalid published media settings';
  end if;

  for v_image in select value from jsonb_array_elements(p_settings->'images') loop
    if jsonb_typeof(v_image) <> 'object'
      or v_image->>'assetId' !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
      or v_image->>'storagePath' is null or v_image->>'mediaType' is null then
      raise exception 'Invalid published image reference';
    end if;
    if not exists (
      select 1 from public.project_assets a
      join public.user_projects p on p.id = a.project_id and p.owner_id = a.uploaded_by
      where a.project_id = p_project_id
        and a.id = (v_image->>'assetId')::uuid
        and a.bucket_id = 'project-assets'
        and a.storage_path = v_image->>'storagePath'
        and a.media_type = v_image->>'mediaType'
        and p.id = p_project_id
    ) then
      raise exception 'Published media must belong to this project';
    end if;
  end loop;

  v_audio := p_settings->'audio'->'asset';
  if v_audio is not null and jsonb_typeof(v_audio) <> 'null' then
    if jsonb_typeof(v_audio) <> 'object'
      or v_audio->>'assetId' !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
      or v_audio->>'storagePath' is null or v_audio->>'mediaType' is null then
      raise exception 'Invalid published audio reference';
    end if;
    if not exists (
      select 1 from public.project_assets a
      join public.user_projects p on p.id = a.project_id and p.owner_id = a.uploaded_by
      where a.project_id = p_project_id
        and a.id = (v_audio->>'assetId')::uuid
        and a.bucket_id = 'project-assets'
        and a.storage_path = v_audio->>'storagePath'
        and a.media_type = v_audio->>'mediaType'
        and p.id = p_project_id
    ) then
      raise exception 'Published media must belong to this project';
    end if;
  end if;
end;
$$;

-- A publication is an immutable approved snapshot, not a live view of the
-- current private draft. Re-publishing replaces that snapshot atomically.
create or replace function public.publish_project_snapshot(
  p_project_id uuid,
  p_user_id uuid,
  p_title text,
  p_content jsonb,
  p_settings jsonb,
  p_slug text
)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_project public.user_projects%rowtype;
  v_version_id uuid;
  v_version_number integer;
  v_site public.published_sites%rowtype;
  v_access_expiry timestamptz;
  v_slug text;
  v_template_slug text;
  v_template_version integer;
begin
  if p_slug is null or p_slug !~ '^[A-Za-z0-9_-]{16,128}$' then
    raise exception 'Invalid public slug';
  end if;
  if p_title is null or char_length(btrim(p_title)) not between 1 and 120 then
    raise exception 'Invalid project title';
  end if;
  if p_content is null or p_settings is null
    or jsonb_typeof(p_content) <> 'object' or jsonb_typeof(p_settings) <> 'object' then
    raise exception 'Invalid published configuration';
  end if;

  select * into v_project from public.user_projects
  where id = p_project_id and owner_id = p_user_id for update;
  if not found then raise exception 'Project not found'; end if;
  if v_project.status in ('expired', 'deletion_pending') then
    raise exception 'Project is not available for publishing';
  end if;

  -- starts_at is part of access, not just expires_at. A future window must not
  -- unlock editing or publishing before its scheduled start.
  select max(expires_at) into v_access_expiry from public.access_entitlements
  where project_id = p_project_id and user_id = p_user_id
    and status = 'active' and starts_at <= now() and expires_at > now();
  if v_access_expiry is null then raise exception 'Active editing access required'; end if;

  select t.slug, tv.version_number into v_template_slug, v_template_version
  from public.templates t
  join public.template_versions tv on tv.template_id = t.id and tv.id = v_project.template_version_id
  where t.id = v_project.template_id and t.status = 'published' and tv.status = 'published';
  if v_template_slug is null or v_template_version is null then
    raise exception 'Template is not approved for publishing';
  end if;

  perform public.assert_editor_payload(v_project.template_version_id, p_content, p_settings);
  perform public.assert_published_media(p_project_id, p_settings);

  -- Match the editor version allocator and serialize concurrent publishes.
  perform pg_advisory_xact_lock(hashtext(p_project_id::text)::bigint);
  select coalesce(max(version_number), 0) + 1 into v_version_number
  from public.project_versions where project_id = p_project_id;
  update public.user_projects set
    title = btrim(p_title), content = p_content, settings = p_settings,
    status = 'published', access_expires_at = v_access_expiry,
    published_at = now(), disabled_at = null, updated_at = now()
  where id = p_project_id;
  insert into public.project_versions (
    project_id, version_number, template_version_id, title, content, settings, status, created_by
  ) values (
    p_project_id, v_version_number, v_project.template_version_id,
    btrim(p_title), p_content, p_settings, 'published', p_user_id
  ) returning id into v_version_id;

  -- The latest row is authoritative. In particular, never resurrect a deleted
  -- publication by republishing an older disabled row.
  select * into v_site from public.published_sites
  where project_id = p_project_id
  order by published_at desc, created_at desc, id desc limit 1 for update;
  if found and v_site.status = 'deleted' then
    raise exception 'Project not found';
  end if;

  if found then
    v_slug := v_site.slug;
    -- The schema also has one_active_site_per_project_idx; this keeps legacy
    -- duplicate rows from producing ambiguous public availability.
    update public.published_sites set status = 'disabled', disabled_at = coalesce(disabled_at, now()), updated_at = now()
    where project_id = p_project_id and status = 'active' and id <> v_site.id;
    update public.published_sites set
      project_version_id = v_version_id,
      snapshot = jsonb_build_object(
        'projectId', p_project_id, 'templateSlug', v_template_slug,
        'templateVersion', v_template_version, 'title', btrim(p_title),
        'content', p_content, 'settings', p_settings
      ),
      status = 'active', access_expires_at = v_access_expiry,
      published_at = now(), disabled_at = null, updated_at = now()
    where id = v_site.id;
  else
    v_slug := p_slug;
    if exists (select 1 from public.published_sites where slug = p_slug) then
      raise exception 'Public slug already in use' using errcode = '23505';
    end if;
    insert into public.published_sites (
      project_id, project_version_id, slug, snapshot, status, access_expires_at
    ) values (
      p_project_id, v_version_id, p_slug,
      jsonb_build_object(
        'projectId', p_project_id, 'templateSlug', v_template_slug,
        'templateVersion', v_template_version, 'title', btrim(p_title),
        'content', p_content, 'settings', p_settings
      ),
      'active', v_access_expiry
    );
  end if;

  return jsonb_build_object(
    'slug', v_slug, 'projectVersionId', v_version_id, 'accessExpiresAt', v_access_expiry
  );
end;
$$;

-- Service-role-only public snapshot reader. It returns the approved snapshot,
-- never the current private draft. The Next.js boundary removes Storage paths
-- before anything reaches browser HTML. Join the published version as well as
-- the project so a tampered or stale snapshot cannot be served.
create or replace function public.get_public_site_snapshot(p_slug text)
returns jsonb
language sql stable security definer set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'slug', s.slug,
    'projectId', s.project_id,
    'snapshot', s.snapshot,
    'accessExpiresAt', (
      select max(e.expires_at) from public.access_entitlements e
      where e.project_id = s.project_id and e.user_id = p.owner_id
        and e.status = 'active' and e.starts_at <= now() and e.expires_at > now()
    )
  )
  from public.published_sites s
  join public.user_projects p on p.id = s.project_id
  join public.project_versions v on v.id = s.project_version_id and v.project_id = s.project_id
  join public.templates t on t.slug = s.snapshot->>'templateSlug'
  join public.template_versions tv on tv.template_id = t.id
    and tv.version_number::text = s.snapshot->>'templateVersion'
    and tv.id = v.template_version_id
  where s.slug = p_slug
    and s.status = 'active'
    and s.access_expires_at > now()
    and p.status not in ('expired', 'deletion_pending')
    and t.status = 'published' and tv.status = 'published'
    and s.snapshot->>'projectId' = s.project_id::text
    and s.snapshot->>'title' = v.title
    and s.snapshot->'content' = v.content
    and s.snapshot->'settings' = v.settings
    and exists (
      select 1 from public.access_entitlements e
      where e.project_id = s.project_id and e.user_id = p.owner_id
        and e.status = 'active' and e.starts_at <= now() and e.expires_at > now()
    );
$$;

-- Metadata-only owner overview for the server dashboard. No draft content,
-- settings, payment rows, owner IDs, or private Storage paths are returned.
create or replace function public.list_my_websites(p_user_id uuid)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_result jsonb;
begin
  if p_user_id is null then raise exception 'User required'; end if;
  if auth.uid() is not null and auth.uid() <> p_user_id then raise exception 'Project not found'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id,
    'title', p.title,
    'templateSlug', t.slug,
    'templateName', t.name,
    'createdAt', p.created_at,
    'updatedAt', p.updated_at,
    'projectStatus', p.status,
    'accessExpiresAt', p.access_expires_at,
    'canEdit', case when p.status not in ('expired', 'deletion_pending') and exists (
      select 1 from public.access_entitlements e
      where e.project_id = p.id and e.user_id = p.owner_id
        and e.status = 'active' and e.starts_at <= now() and e.expires_at > now()
    ) then true else false end,
    'slug', s.slug,
    'publicationStatus', s.status,
    'publicationExpiresAt', coalesce((
      select max(e.expires_at) from public.access_entitlements e
      where e.project_id = p.id and e.user_id = p.owner_id
        and e.status = 'active' and e.starts_at <= now() and e.expires_at > now()
    ), s.access_expires_at),
    'publishedAt', s.published_at
  ) order by p.created_at desc), '[]'::jsonb)
  into v_result
  from public.user_projects p
  join public.templates t on t.id = p.template_id
  left join lateral (
    select s.slug, s.status, s.access_expires_at, s.published_at, s.created_at, s.id
    from public.published_sites s
    where s.project_id = p.id
    order by s.published_at desc, s.created_at desc, s.id desc limit 1
  ) s on true
  where p.owner_id = p_user_id;
  return v_result;
end;
$$;

-- Prevent an active public snapshot from losing its media bytes. The Next.js
-- deletion route calls this before Storage removal; delete_project_asset also
-- calls it for direct RPC callers.
create or replace function public.assert_asset_not_published(p_project_id uuid, p_asset_id uuid)
returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_referenced boolean;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if not exists (select 1 from public.user_projects p where p.id = p_project_id and p.owner_id = v_user_id) then
    raise exception 'Project not found';
  end if;
  select exists (
    select 1 from public.published_sites s
    where s.project_id = p_project_id and s.status = 'active'
      and (
        exists (
          select 1 from jsonb_array_elements(s.snapshot->'settings'->'images') image
          where image.value->>'assetId' = p_asset_id::text
        )
        or s.snapshot->'settings'->'audio'->'asset'->>'assetId' = p_asset_id::text
      )
  ) into v_referenced;
  if v_referenced then
    raise exception 'Asset is used by the published website; publish a revision without it first';
  end if;
end;
$$;

create or replace function public.delete_project_asset(p_project_id uuid, p_asset_id uuid)
returns text
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_storage_path text;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if not exists (select 1 from public.user_projects p where p.id = p_project_id and p.owner_id = v_user_id) then
    raise exception 'Project not found';
  end if;
  if not public.has_active_entitlement(p_project_id) then
    raise exception 'Active editing access required';
  end if;
  perform public.assert_asset_not_published(p_project_id, p_asset_id);
  select a.storage_path into v_storage_path from public.project_assets a
  where a.id = p_asset_id and a.project_id = p_project_id and a.uploaded_by = v_user_id;
  if v_storage_path is null then raise exception 'Asset not found'; end if;
  delete from public.project_assets where id = p_asset_id and project_id = p_project_id and uploaded_by = v_user_id;
  return v_storage_path;
end;
$$;

revoke all on function public.has_active_entitlement(uuid) from public, anon, authenticated;
revoke all on function public.assert_published_media(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.publish_project_snapshot(uuid, uuid, text, jsonb, jsonb, text) from public, anon, authenticated;
revoke all on function public.get_public_site_snapshot(text) from public, anon, authenticated;
revoke all on function public.list_my_websites(uuid) from public, anon, authenticated;
revoke all on function public.assert_asset_not_published(uuid, uuid) from public, anon, authenticated;
revoke all on function public.delete_project_asset(uuid, uuid) from public, anon, authenticated;

grant execute on function public.has_active_entitlement(uuid) to authenticated, service_role;
grant execute on function public.assert_editor_payload(uuid, jsonb, jsonb) to service_role;
grant execute on function public.assert_published_media(uuid, jsonb) to service_role;
grant execute on function public.publish_project_snapshot(uuid, uuid, text, jsonb, jsonb, text) to service_role;
grant execute on function public.get_public_site_snapshot(text) to service_role;
grant execute on function public.list_my_websites(uuid) to service_role;
grant execute on function public.assert_asset_not_published(uuid, uuid) to authenticated, service_role;
grant execute on function public.delete_project_asset(uuid, uuid) to authenticated, service_role;

commit;
