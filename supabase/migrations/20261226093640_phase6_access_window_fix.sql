begin;

-- Phase 6 access-window reconciliation.
--
-- access_expires_at on user_projects/published_sites is denormalized lifecycle
-- metadata, not the authorization source of truth. A delayed worker or stale
-- metadata must never override a current entitlement row. Conversely, the
-- current-entitlement predicate below still denies access as soon as every
-- window expires, even if the lifecycle worker has not disabled the site yet.
--
-- Keep one current-window calculation for both authorization and the expiry
-- returned to callers so the two cannot disagree within a SQL statement.
create or replace function public.get_public_site_snapshot(p_slug text)
returns jsonb
language sql stable security definer set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'slug', s.slug,
    'projectId', s.project_id,
    'snapshot', s.snapshot,
    'accessExpiresAt', access.access_expires_at
  )
  from public.published_sites s
  join public.user_projects p on p.id = s.project_id
  join public.project_versions v on v.id = s.project_version_id and v.project_id = s.project_id
  join public.templates t on t.id = p.template_id and t.slug = s.snapshot->>'templateSlug'
  join public.template_versions tv on tv.template_id = p.template_id
    and tv.id = v.template_version_id
    and tv.version_number::text = s.snapshot->>'templateVersion'
  cross join lateral (
    select max(e.expires_at) as access_expires_at
    from public.access_entitlements e
    where e.project_id = s.project_id and e.user_id = p.owner_id
      and e.status = 'active' and e.starts_at <= now() and e.expires_at > now()
  ) access
  where s.slug = p_slug
    and s.status = 'active'
    and access.access_expires_at is not null
    and p.status not in ('expired', 'deletion_pending')
    and v.status = 'published'
    and t.status = 'published' and tv.status = 'published'
    and jsonb_typeof(s.snapshot->'templateVersion') = 'number'
    and s.snapshot->>'projectId' = s.project_id::text
    and s.snapshot->>'title' = v.title
    and s.snapshot->'content' = v.content
    and s.snapshot->'settings' = v.settings;
$$;

-- Owner metadata uses the same current-window value as canEdit. The old
-- denormalized timestamps remain only as display fallbacks when no current
-- entitlement exists (for example, a legacy row or a scheduled future window).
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
    'accessExpiresAt', coalesce(access.access_expires_at, p.access_expires_at),
    'canEdit', case when p.status not in ('expired', 'deletion_pending') and access.access_expires_at is not null then true else false end,
    'slug', s.slug,
    'publicationStatus', s.status,
    'publicationExpiresAt', coalesce(access.access_expires_at, s.access_expires_at),
    'publishedAt', s.published_at
  ) order by p.created_at desc), '[]'::jsonb)
  into v_result
  from public.user_projects p
  join public.templates t on t.id = p.template_id
  cross join lateral (
    select max(e.expires_at) as access_expires_at
    from public.access_entitlements e
    where e.project_id = p.id and e.user_id = p.owner_id
      and e.status = 'active' and e.starts_at <= now() and e.expires_at > now()
  ) access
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

revoke all on function public.get_public_site_snapshot(text) from public, anon, authenticated;
revoke all on function public.list_my_websites(uuid) from public, anon, authenticated;
grant execute on function public.get_public_site_snapshot(text) to service_role;
grant execute on function public.list_my_websites(uuid) to service_role;

commit;
