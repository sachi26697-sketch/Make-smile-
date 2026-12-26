begin;

-- Version history is a complete draft snapshot, including its title. The column
-- remains nullable for compatibility with pre-Phase-4 rows; existing rows are
-- backfilled and new editor RPCs always write a title.
alter table public.project_versions add column if not exists title text;
update public.project_versions v
set title = p.title
from public.user_projects p
where p.id = v.project_id and v.title is null;

-- This also covers service-side inserts that predate the explicit RPC title
-- columns. It never overwrites an existing snapshot title.
create or replace function public.project_versions_snapshot_title()
returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_title text;
begin
  if new.title is null then
    select p.title into v_title from public.user_projects p where p.id = new.project_id;
    new.title := v_title;
  end if;
  return new;
end;
$$;

drop trigger if exists project_versions_snapshot_title on public.project_versions;
create trigger project_versions_snapshot_title before insert or update on public.project_versions
for each row execute function public.project_versions_snapshot_title();
revoke all on function public.project_versions_snapshot_title() from public, anon, authenticated;

create or replace function public.create_editor_project(p_template_slug text, p_title text, p_content jsonb, p_settings jsonb)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_user_id uuid := auth.uid(); v_template_id uuid; v_version_id uuid; v_project_id uuid;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if p_title is null or char_length(btrim(p_title)) not between 1 and 120 then raise exception 'Invalid project title'; end if;
  if p_content is null or p_settings is null or jsonb_typeof(p_content) <> 'object' or jsonb_typeof(p_settings) <> 'object' then raise exception 'Invalid draft shape'; end if;
  select t.id, tv.id into v_template_id, v_version_id from public.templates t join public.template_versions tv on tv.template_id = t.id
  where t.slug = p_template_slug and t.status = 'published' and tv.status = 'published' and t.current_version_id = tv.id;
  if v_template_id is null or v_version_id is null then raise exception 'Template not found'; end if;
  insert into public.user_projects (owner_id, template_id, template_version_id, title, content, settings)
  values (v_user_id, v_template_id, v_version_id, btrim(p_title), p_content, p_settings) returning id into v_project_id;
  insert into public.project_versions (project_id, version_number, template_version_id, title, content, settings, status, created_by)
  values (v_project_id, 1, v_version_id, btrim(p_title), p_content, p_settings, 'draft', v_user_id);
  return v_project_id;
end;
$$;

create or replace function public.save_editor_project(p_project_id uuid, p_title text, p_content jsonb, p_settings jsonb, p_create_version boolean)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_user_id uuid := auth.uid(); v_template_version_id uuid; v_next_version integer;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if not exists (select 1 from public.user_projects p where p.id = p_project_id and p.owner_id = v_user_id) then raise exception 'Project not found'; end if;
  if not exists (select 1 from public.access_entitlements e where e.project_id = p_project_id and e.user_id = v_user_id and e.status = 'active' and e.expires_at > now()) then raise exception 'Active editing access required'; end if;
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
  v_user_id uuid := auth.uid();
  v_content jsonb;
  v_settings jsonb;
  v_template_version_id uuid;
  v_title text;
  v_next_version integer;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if not exists (select 1 from public.user_projects p where p.id = p_project_id and p.owner_id = v_user_id) then raise exception 'Project not found'; end if;
  if not exists (select 1 from public.access_entitlements e where e.project_id = p_project_id and e.user_id = v_user_id and e.status = 'active' and e.expires_at > now()) then raise exception 'Active editing access required'; end if;
  perform pg_advisory_xact_lock(hashtext(p_project_id::text)::bigint);
  select v.content, v.settings, v.template_version_id, v.title into v_content, v_settings, v_template_version_id, v_title
  from public.project_versions v where v.id = p_version_id and v.project_id = p_project_id;
  if v_template_version_id is null then raise exception 'Version not found'; end if;
  update public.user_projects
  set title = coalesce(v_title, title), content = v_content, settings = v_settings, updated_at = now()
  where id = p_project_id and owner_id = v_user_id;
  select coalesce(max(version_number), 0) + 1 into v_next_version from public.project_versions where project_id = p_project_id;
  insert into public.project_versions (project_id, version_number, template_version_id, title, content, settings, status, created_by)
  values (
    p_project_id,
    v_next_version,
    v_template_version_id,
    coalesce(v_title, (select p.title from public.user_projects p where p.id = p_project_id)),
    v_content,
    v_settings,
    'draft',
    v_user_id
  );
  return p_project_id;
end;
$$;

revoke all on function public.create_editor_project(text, text, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.save_editor_project(uuid, text, jsonb, jsonb, boolean) from public, anon, authenticated;
revoke all on function public.restore_editor_version(uuid, uuid) from public, anon, authenticated;
grant execute on function public.create_editor_project(text, text, jsonb, jsonb) to authenticated, service_role;
grant execute on function public.save_editor_project(uuid, text, jsonb, jsonb, boolean) to authenticated, service_role;
grant execute on function public.restore_editor_version(uuid, uuid) to authenticated, service_role;

commit;
