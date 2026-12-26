begin;

create or replace function public.expire_project_if_due(p_project_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_project public.user_projects%rowtype;
  v_expires timestamptz;
begin
  select * into v_project from public.user_projects where id = p_project_id for update;
  if not found then return false; end if;

  select min(e.expires_at) into v_expires from public.access_entitlements e
  where e.project_id = p_project_id and e.status = 'active' and e.expires_at <= now();
  if v_expires is null and (v_project.access_expires_at is null or v_project.access_expires_at > now()) then
    return false;
  end if;
  if v_expires is null then v_expires := v_project.access_expires_at; end if;

  update public.access_entitlements set status = 'expired', updated_at = now()
  where project_id = p_project_id and status = 'active';
  update public.user_projects set
    status = 'expired', access_expires_at = v_expires,
    disabled_at = coalesce(disabled_at, now()),
    deletion_requested_at = coalesce(deletion_requested_at, now()), updated_at = now()
  where id = p_project_id;
  update public.published_sites set status = 'disabled', disabled_at = coalesce(disabled_at, now()), updated_at = now()
  where project_id = p_project_id and status = 'active';

  insert into public.notifications (user_id, project_id, type, title, body)
  select v_project.owner_id, p_project_id, 'access_expired', 'Editing time has ended',
    'Your editing access and public site are disabled. The project has been queued for deletion.'
  where not exists (
    select 1 from public.notifications n where n.project_id = p_project_id and n.type = 'access_expired'
  );

  insert into public.deletion_jobs (project_id, user_id, reason, status, execute_after)
  select p_project_id, v_project.owner_id, 'expiry', 'pending', now()
  where not exists (
    select 1 from public.deletion_jobs j where j.project_id = p_project_id
      and j.status in ('pending', 'claimed', 'deleting_media', 'deleting_rows')
  );
  return true;
end;
$$;

create or replace function public.queue_project_deletion(p_project_id uuid, p_reason text, p_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_project public.user_projects%rowtype;
  v_job_id uuid;
begin
  if p_reason not in ('expiry', 'manual', 'expired', 'account_deletion') then raise exception 'Invalid deletion reason'; end if;
  select * into v_project from public.user_projects where id = p_project_id for update;
  if not found then
    select id into v_job_id from public.deletion_jobs where project_id = p_project_id order by requested_at desc limit 1;
    return v_job_id;
  end if;
  if p_user_id is not null and v_project.owner_id <> p_user_id then raise exception 'Project not found'; end if;

  update public.access_entitlements set status = 'revoked', updated_at = now()
  where project_id = p_project_id and status = 'active';
  update public.user_projects set
    status = case when p_reason = 'expiry' then 'expired' else 'deletion_pending' end,
    access_expires_at = case when p_reason = 'expiry' then coalesce(access_expires_at, now()) else now() end,
    disabled_at = coalesce(disabled_at, now()), deletion_requested_at = coalesce(deletion_requested_at, now()), updated_at = now()
  where id = p_project_id;
  update public.published_sites set status = 'disabled', disabled_at = coalesce(disabled_at, now()), updated_at = now()
  where project_id = p_project_id and status = 'active';

  insert into public.notifications (user_id, project_id, type, title, body)
  select v_project.owner_id, p_project_id, 'deletion_queued', 'Project deletion queued',
    'Access is revoked and the public site is disabled. Cleanup will retry until it succeeds.'
  where not exists (select 1 from public.notifications n where n.project_id = p_project_id and n.type = 'deletion_queued');

  insert into public.deletion_jobs (project_id, user_id, reason, status, execute_after)
  values (p_project_id, v_project.owner_id, p_reason, 'pending', now())
  on conflict do nothing;
  select id into v_job_id from public.deletion_jobs
  where project_id = p_project_id and status in ('pending', 'claimed', 'deleting_media', 'deleting_rows')
  order by requested_at desc limit 1;
  if v_job_id is null then
    select id into v_job_id from public.deletion_jobs where project_id = p_project_id order by requested_at desc limit 1;
  end if;
  return v_job_id;
end;
$$;

create or replace function public.queue_account_deletion(p_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_request_id uuid;
  v_project_id uuid;
begin
  insert into public.account_deletion_requests (user_id, status)
  values (p_user_id, 'requested')
  on conflict (user_id) do update set status = 'requested', last_error = null, updated_at = now()
  returning id into v_request_id;
  for v_project_id in select id from public.user_projects where owner_id = p_user_id loop
    perform public.queue_project_deletion(v_project_id, 'account_deletion', p_user_id);
  end loop;
  return v_request_id;
end;
$$;

create or replace function public.finalize_project_deletion(p_job_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_job public.deletion_jobs%rowtype;
  v_user_id uuid;
begin
  select * into v_job from public.deletion_jobs where id = p_job_id for update;
  if not found then return false; end if;
  if v_job.status = 'completed' then return true; end if;
  v_user_id := v_job.user_id;

  update public.deletion_jobs set status = 'deleting_rows', claimed_at = coalesce(claimed_at, now()), updated_at = now() where id = p_job_id;
  -- published_sites references project_versions, so remove it first.
  delete from public.published_sites where project_id = v_job.project_id;
  delete from public.project_versions where project_id = v_job.project_id;
  delete from public.project_assets where project_id = v_job.project_id;
  delete from public.user_projects where id = v_job.project_id;

  update public.deletion_jobs set status = 'completed', completed_at = now(), updated_at = now() where id = p_job_id;
  insert into public.deletion_logs (deletion_job_id, project_id, user_id, action, status, details)
  select p_job_id, v_job.project_id, v_user_id, 'project_deleted', 'completed',
    jsonb_build_object('reason', v_job.reason)
  where not exists (select 1 from public.deletion_logs l where l.deletion_job_id = p_job_id and l.action = 'project_deleted');
  insert into public.notifications (user_id, project_id, type, title, body)
  select v_user_id, v_job.project_id, 'deletion_completed', 'Project deleted',
    'The project records and uploaded media have been removed. Payment audit records are retained.'
  where v_user_id is not null and exists (select 1 from auth.users u where u.id = v_user_id)
    and not exists (select 1 from public.notifications n where n.project_id = v_job.project_id and n.type = 'deletion_completed');
  return true;
end;
$$;

create or replace function public.retry_deletion_job(p_job_id uuid, p_admin_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not exists (select 1 from public.user_roles where user_id = p_admin_id and role = 'admin') then
    raise exception 'Administrator access required';
  end if;
  update public.deletion_jobs set
    status = 'pending', claimed_at = null, last_error = null, execute_after = now(), completed_at = null, updated_at = now()
  where id = p_job_id and status = 'failed';
  if not found then return false; end if;
  insert into public.admin_audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (p_admin_id, 'deletion_retry_queued', 'deletion_job', p_job_id::text, '{}'::jsonb);
  return true;
end;
$$;

create or replace function public.publish_project_snapshot(
  p_project_id uuid,
  p_user_id uuid,
  p_title text,
  p_content jsonb,
  p_settings jsonb,
  p_slug text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_project public.user_projects%rowtype;
  v_entitlement public.access_entitlements%rowtype;
  v_version_id uuid;
  v_version_number integer;
  v_site public.published_sites%rowtype;
begin
  if p_slug is null or p_slug !~ '^[A-Za-z0-9_-]{16,128}$' then raise exception 'Invalid public slug'; end if;
  if p_title is null or char_length(btrim(p_title)) not between 1 and 120 then raise exception 'Invalid project title'; end if;
  select * into v_project from public.user_projects where id = p_project_id and owner_id = p_user_id for update;
  if not found then raise exception 'Project not found'; end if;
  if v_project.status in ('expired', 'deletion_pending') then raise exception 'Project is not available for publishing'; end if;
  select * into v_entitlement from public.access_entitlements
  where project_id = p_project_id and user_id = p_user_id and status = 'active' and expires_at > now()
  order by expires_at desc limit 1;
  if not found then raise exception 'Active editing access required'; end if;

  select coalesce(max(version_number), 0) + 1 into v_version_number from public.project_versions where project_id = p_project_id;
  update public.user_projects set title = btrim(p_title), content = p_content, settings = p_settings,
    access_expires_at = v_entitlement.expires_at, published_at = now(), updated_at = now() where id = p_project_id;
  insert into public.project_versions (project_id, version_number, template_version_id, title, content, settings, status, created_by)
  values (p_project_id, v_version_number, v_project.template_version_id, btrim(p_title), p_content, p_settings, 'published', p_user_id)
  returning id into v_version_id;

  select * into v_site from public.published_sites where project_id = p_project_id
  order by (status = 'active') desc, published_at desc limit 1 for update;
  if found then
    update public.published_sites set project_version_id = v_version_id,
      snapshot = jsonb_build_object('projectId', p_project_id, 'templateSlug', (select slug from public.templates where id = v_project.template_id),
        'templateVersion', (select version_number from public.template_versions where id = v_project.template_version_id),
        'title', btrim(p_title), 'content', p_content, 'settings', p_settings),
      status = 'active', access_expires_at = v_entitlement.expires_at, published_at = now(), disabled_at = null, updated_at = now()
    where id = v_site.id;
  else
    insert into public.published_sites (project_id, project_version_id, slug, snapshot, status, access_expires_at)
    values (p_project_id, v_version_id, p_slug,
      jsonb_build_object('projectId', p_project_id, 'templateSlug', (select slug from public.templates where id = v_project.template_id),
        'templateVersion', (select version_number from public.template_versions where id = v_project.template_version_id),
        'title', btrim(p_title), 'content', p_content, 'settings', p_settings),
      'active', v_entitlement.expires_at);
  end if;
  return jsonb_build_object('slug', p_slug, 'projectVersionId', v_version_id, 'accessExpiresAt', v_entitlement.expires_at);
end;
$$;

create or replace function public.has_active_entitlement(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select auth.uid() is not null and exists (
    select 1 from public.user_projects p
    join public.access_entitlements e on e.project_id = p.id and e.user_id = p.owner_id
    where p.id = p_project_id
      and p.owner_id = (select auth.uid())
      and p.status not in ('expired', 'deletion_pending')
      and (p.access_expires_at is null or p.access_expires_at > now())
      and e.status = 'active' and e.expires_at > now()
  );
$$;
revoke all on function public.has_active_entitlement(uuid) from public, anon, authenticated;
grant execute on function public.has_active_entitlement(uuid) to authenticated, service_role;

revoke all on function public.expire_project_if_due(uuid) from public, anon, authenticated;
revoke all on function public.queue_project_deletion(uuid, text, uuid) from public, anon, authenticated;
revoke all on function public.queue_account_deletion(uuid) from public, anon, authenticated;
revoke all on function public.finalize_project_deletion(uuid) from public, anon, authenticated;
revoke all on function public.retry_deletion_job(uuid, uuid) from public, anon, authenticated;
revoke all on function public.publish_project_snapshot(uuid, uuid, text, jsonb, jsonb, text) from public, anon, authenticated;
grant execute on function public.expire_project_if_due(uuid) to service_role;
grant execute on function public.queue_project_deletion(uuid, text, uuid) to service_role;
grant execute on function public.queue_account_deletion(uuid) to service_role;
grant execute on function public.finalize_project_deletion(uuid) to service_role;
grant execute on function public.retry_deletion_job(uuid, uuid) to service_role;
grant execute on function public.publish_project_snapshot(uuid, uuid, text, jsonb, jsonb, text) to service_role;

commit;
