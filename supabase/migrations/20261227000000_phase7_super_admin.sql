begin;

-- Phase 7: Super Admin panel. All administrative mutations are service-role
-- RPCs. The Next.js route also verifies the Auth user and user_roles before
-- calling these functions.

alter table public.profiles
  add column if not exists suspended_at timestamptz,
  add column if not exists suspension_reason text;

alter table public.templates
  add column if not exists short_description text not null default '',
  add column if not exists preview_image_alt text not null default '',
  add column if not exists featured boolean not null default false,
  add column if not exists added_order integer not null default 0,
  add column if not exists popularity_rank integer not null default 0,
  add column if not exists interaction text not null default '',
  add column if not exists metadata_source text not null default 'legacy';

alter table public.template_versions
  add column if not exists demo_content jsonb not null default '{}'::jsonb,
  add column if not exists renderer_key text;

alter table public.support_requests
  add column if not exists admin_note text,
  add column if not exists assigned_admin_id uuid references auth.users(id) on delete set null;

-- A service-only directory avoids exposing auth.users through PostgREST. The
-- view owner can read Auth metadata; anon and authenticated roles have no grant.
create or replace view public.admin_user_directory as
select
  u.id,
  u.email,
  u.created_at,
  u.last_sign_in_at,
  u.banned_until,
  p.display_name,
  p.suspended_at,
  p.suspension_reason,
  coalesce((select jsonb_agg(r.role order by r.role) from public.user_roles r where r.user_id = u.id), '[]'::jsonb) as roles,
  exists (select 1 from public.user_roles r where r.user_id = u.id and r.role = 'admin') as is_admin
from auth.users u
left join public.profiles p on p.id = u.id;

revoke all on public.admin_user_directory from public, anon, authenticated;
grant select on public.admin_user_directory to service_role;

create or replace function public.assert_phase7_admin(p_actor_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_actor_id is null or not exists (
    select 1 from public.user_roles where user_id = p_actor_id and role = 'admin'
  ) then
    raise exception 'Administrator access required';
  end if;
end;
$$;

-- Column grants already limit profile updates to display_name. This trigger is
-- defense in depth for future grants and prevents self-unsuspension through a
-- future policy mistake. Service-role RPCs remain the only suspension writer.
create or replace function public.phase7_protect_profile_suspension()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_claims jsonb;
begin
  if new.suspended_at is distinct from old.suspended_at
    or new.suspension_reason is distinct from old.suspension_reason then
    begin
      v_claims := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
    exception when others then
      v_claims := null;
    end;
    if coalesce(current_setting('phase7.admin_mutation', true), '') <> 'on'
      and coalesce(v_claims->>'role', '') <> 'service_role' then
      raise exception 'Suspension fields are administrator only';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_phase7_suspension on public.profiles;
create trigger profiles_protect_phase7_suspension
before update on public.profiles
for each row execute function public.phase7_protect_profile_suspension();

-- Validate the small, explicit schema contract used by the editor. No JSON
-- Schema is executed as code and no HTML/script field is accepted.
create or replace function public.validate_phase7_template_schema()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_field jsonb;
  v_keys text[];
begin
  if jsonb_typeof(new.content_schema) <> 'object'
    or jsonb_typeof(new.editable_fields) <> 'array'
    or jsonb_array_length(new.editable_fields) not between 1 and 12
    or jsonb_typeof(new.customization_schema) <> 'object' then
    raise exception 'Invalid template schema';
  end if;

  select coalesce(array_agg(value->>'key'), '{}') into v_keys
  from jsonb_array_elements(new.editable_fields);
  if (select count(distinct (value->>'key')) from jsonb_array_elements(new.editable_fields)) <> jsonb_array_length(new.editable_fields) then
    raise exception 'Duplicate editable field';
  end if;

  for v_field in select value from jsonb_array_elements(new.editable_fields) loop
    if jsonb_typeof(v_field) <> 'object'
      or not (v_field ?& array['key', 'label', 'type', 'required', 'maxLength'])
      or (v_field->>'key') !~ '^[a-zA-Z][a-zA-Z0-9]*$'
      or char_length(coalesce(v_field->>'label', '')) not between 1 and 80
      or v_field->>'type' not in ('text', 'textarea')
      or jsonb_typeof(v_field->'required') <> 'boolean'
      or coalesce(v_field->>'maxLength', '') !~ '^[0-9]+$'
      or (v_field->>'maxLength')::integer not between 1 and 5000 then
      raise exception 'Invalid editable field';
    end if;
  end loop;

  if not (new.customization_schema ?& array['allowedFonts', 'allowedColors', 'allowedMedia', 'allowedLayouts'])
    or jsonb_typeof(new.customization_schema->'allowedFonts') <> 'array'
    or jsonb_typeof(new.customization_schema->'allowedColors') <> 'array'
    or jsonb_typeof(new.customization_schema->'allowedMedia') <> 'array'
    or jsonb_typeof(new.customization_schema->'allowedLayouts') <> 'array' then
    raise exception 'Invalid customization schema';
  end if;
  return new;
end;
$$;

drop trigger if exists template_schemas_validate_phase7 on public.template_schemas;
create trigger template_schemas_validate_phase7
before insert or update on public.template_schemas
for each row execute function public.validate_phase7_template_schema();

create or replace function public.phase7_validate_configuration(p_configuration jsonb)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if coalesce(jsonb_typeof(p_configuration), 'missing') <> 'object'
    or char_length(coalesce(p_configuration->>'theme', '')) not between 1 and 60
    or coalesce(p_configuration->>'layout', '') not in ('card', 'letter', 'invitation', 'story', 'game', 'surprise')
    or coalesce(p_configuration->>'accent', '') !~ '^#[0-9a-fA-F]{6}$' then
    raise exception 'Invalid template configuration';
  end if;
end;
$$;

create or replace function public.phase7_validate_renderer_key(p_renderer_key text)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_renderer_key is null then return; end if;
  if p_renderer_key !~ '^[a-zA-Z0-9_-]{1,80}$'
    or p_renderer_key not in (
      'generic', 'tpl_birthday_bloom', 'tpl_proposal_letter', 'tpl_valentines_heartbeat',
      'tpl_marriage_promise', 'tpl_anniversary_letter', 'tpl_forgiveness_note',
      'tpl_love_letter_pages', 'tpl_friendship_note', 'tpl_festival_lights',
      'tpl_congratulations_confetti', 'tpl_celebration_invite', 'tpl_memory_game', 'tpl_surprise_ribbons'
    ) then
    raise exception 'Unknown renderer key';
  end if;
end;
$$;

create or replace function public.admin_create_category(
  p_actor_id uuid, p_slug text, p_name text, p_description text, p_sort_order integer, p_is_active boolean
) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id uuid;
begin
  perform public.assert_phase7_admin(p_actor_id);
  if p_slug is null or p_name is null or p_sort_order is null
    or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or char_length(btrim(p_name)) not between 1 and 80
    or char_length(coalesce(p_description, '')) > 500 or p_sort_order < 0 then
    raise exception 'Invalid category';
  end if;
  insert into public.categories (slug, name, description, sort_order, is_active)
  values (p_slug, btrim(p_name), nullif(btrim(coalesce(p_description, '')), ''), p_sort_order, coalesce(p_is_active, true))
  returning id into v_id;
  insert into public.admin_audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (p_actor_id, 'category_created', 'category', v_id::text, jsonb_build_object('slug', p_slug));
  return v_id;
end;
$$;

create or replace function public.admin_update_category(
  p_actor_id uuid, p_category_id uuid, p_slug text, p_name text, p_description text, p_sort_order integer, p_is_active boolean
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_old_slug text;
begin
  perform public.assert_phase7_admin(p_actor_id);
  select slug into v_old_slug from public.categories where id = p_category_id for update;
  if not found then raise exception 'Category not found'; end if;
  if p_slug is null or p_slug <> v_old_slug then raise exception 'Category slug is immutable'; end if;
  if p_name is null or p_sort_order is null
    or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or char_length(btrim(p_name)) not between 1 and 80
    or char_length(coalesce(p_description, '')) > 500 or p_sort_order < 0 then
    raise exception 'Invalid category';
  end if;
  update public.categories set slug = p_slug, name = btrim(p_name),
    description = nullif(btrim(coalesce(p_description, '')), ''), sort_order = p_sort_order,
    is_active = coalesce(p_is_active, true), updated_at = now()
  where id = p_category_id;
  if not found then raise exception 'Category not found'; end if;
  insert into public.admin_audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (p_actor_id, 'category_updated', 'category', p_category_id::text, jsonb_build_object('slug', p_slug));
end;
$$;

create or replace function public.admin_reorder_category(
  p_actor_id uuid, p_category_id uuid, p_direction text
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_category public.categories%rowtype;
  v_neighbor public.categories%rowtype;
begin
  perform public.assert_phase7_admin(p_actor_id);
  if coalesce(p_direction, '') not in ('up', 'down') then raise exception 'Invalid reorder direction'; end if;
  select * into v_category from public.categories where id = p_category_id for update;
  if not found then raise exception 'Category not found'; end if;
  if p_direction = 'up' then
    select * into v_neighbor from public.categories
    where sort_order < v_category.sort_order
    order by sort_order desc, id desc limit 1;
  else
    select * into v_neighbor from public.categories
    where sort_order > v_category.sort_order
    order by sort_order asc, id asc limit 1;
  end if;
  if not found then raise exception 'Category is already at the requested boundary'; end if;
  update public.categories set sort_order = v_neighbor.sort_order, updated_at = now() where id = v_category.id;
  update public.categories set sort_order = v_category.sort_order, updated_at = now() where id = v_neighbor.id;
  insert into public.admin_audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (p_actor_id, 'category_reordered', 'category', p_category_id::text, jsonb_build_object('direction', p_direction));
end;
$$;

create or replace function public.admin_delete_category(p_actor_id uuid, p_category_id uuid)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.assert_phase7_admin(p_actor_id);
  if exists (select 1 from public.templates where category_id = p_category_id) then
    raise exception 'Category has templates; reassign them first (archived templates retain the category)';
  end if;
  delete from public.categories where id = p_category_id;
  if not found then raise exception 'Category not found'; end if;
  insert into public.admin_audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (p_actor_id, 'category_deleted', 'category', p_category_id::text, '{}'::jsonb);
end;
$$;

create or replace function public.admin_create_template(
  p_actor_id uuid, p_category_id uuid, p_slug text, p_name text, p_description text,
  p_short_description text, p_thumbnail_path text, p_preview_image_alt text, p_featured boolean,
  p_added_order integer, p_popularity_rank integer, p_interaction text
) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id uuid;
begin
  perform public.assert_phase7_admin(p_actor_id);
  if p_slug is null or p_name is null or p_description is null or p_thumbnail_path is null
    or p_added_order is null or p_popularity_rank is null
    or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or char_length(btrim(p_name)) not between 1 and 120
    or char_length(btrim(p_description)) not between 1 and 1000
    or char_length(coalesce(p_short_description, '')) > 300
    or char_length(coalesce(p_preview_image_alt, '')) > 240
    or char_length(coalesce(p_interaction, '')) > 500 or p_added_order < 0 or p_popularity_rank < 0 then
    raise exception 'Invalid template';
  end if;
  if p_thumbnail_path !~ '^(/images/[A-Za-z0-9][A-Za-z0-9_.-]*|template-previews/templates/[A-Za-z0-9-]+/[A-Za-z0-9-]+[.](jpg|png|webp))$' then
    raise exception 'Invalid template preview path';
  end if;
  if not exists (select 1 from public.categories where id = p_category_id and is_active = true) then
    raise exception 'Active category not found';
  end if;
  insert into public.templates (
    category_id, slug, name, description, short_description, thumbnail_path, preview_image_alt,
    preview_route, demo_route, status, featured, added_order, popularity_rank, interaction, metadata_source
  ) values (
    p_category_id, p_slug, btrim(p_name), btrim(p_description), btrim(coalesce(p_short_description, '')),
    p_thumbnail_path, btrim(coalesce(p_preview_image_alt, '')), '/templates/' || p_slug,
    '/templates/' || p_slug || '/demo', 'draft', coalesce(p_featured, false), p_added_order,
    p_popularity_rank, btrim(coalesce(p_interaction, '')), 'database'
  ) returning id into v_id;
  insert into public.admin_audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (p_actor_id, 'template_created', 'template', v_id::text, jsonb_build_object('slug', p_slug));
  return v_id;
end;
$$;

create or replace function public.admin_update_template(
  p_actor_id uuid, p_template_id uuid, p_category_id uuid, p_slug text, p_name text, p_description text,
  p_short_description text, p_thumbnail_path text, p_preview_image_alt text, p_featured boolean,
  p_added_order integer, p_popularity_rank integer, p_interaction text
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_old_slug text;
begin
  perform public.assert_phase7_admin(p_actor_id);
  select slug into v_old_slug from public.templates where id = p_template_id for update;
  if not found then raise exception 'Template not found'; end if;
  if p_slug is null or p_slug <> v_old_slug then raise exception 'Template slug is immutable'; end if;
  if p_name is null or p_description is null or p_thumbnail_path is null
    or p_added_order is null or p_popularity_rank is null
    or char_length(btrim(p_name)) not between 1 and 120 or char_length(btrim(p_description)) not between 1 and 1000
    or char_length(coalesce(p_short_description, '')) > 300 or char_length(coalesce(p_preview_image_alt, '')) > 240
    or char_length(coalesce(p_interaction, '')) > 500 or p_added_order < 0 or p_popularity_rank < 0 then
    raise exception 'Invalid template';
  end if;
  if p_thumbnail_path !~ '^(/images/[A-Za-z0-9][A-Za-z0-9_.-]*|template-previews/templates/[A-Za-z0-9-]+/[A-Za-z0-9-]+[.](jpg|png|webp))$' then
    raise exception 'Invalid template preview path';
  end if;
  if not exists (select 1 from public.categories where id = p_category_id and is_active = true) then
    raise exception 'Active category not found';
  end if;
  update public.templates set category_id = p_category_id, name = btrim(p_name), description = btrim(p_description),
    short_description = btrim(coalesce(p_short_description, '')), thumbnail_path = p_thumbnail_path,
    preview_image_alt = btrim(coalesce(p_preview_image_alt, '')), featured = coalesce(p_featured, false),
    added_order = p_added_order, popularity_rank = p_popularity_rank, interaction = btrim(coalesce(p_interaction, '')),
    metadata_source = 'database', updated_at = now()
  where id = p_template_id;
  insert into public.admin_audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (p_actor_id, 'template_updated', 'template', p_template_id::text, jsonb_build_object('slug', p_slug));
end;
$$;

create or replace function public.admin_create_template_version(
  p_actor_id uuid, p_template_id uuid, p_version_number integer, p_configuration jsonb,
  p_content_schema jsonb, p_editable_fields jsonb, p_customization_schema jsonb,
  p_demo_content jsonb, p_renderer_key text
) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id uuid;
begin
  perform public.assert_phase7_admin(p_actor_id);
  perform public.phase7_validate_configuration(p_configuration);
  if p_version_number is null or p_version_number < 1 or p_demo_content is null
    or coalesce(jsonb_typeof(p_demo_content), 'missing') <> 'object' then
    raise exception 'Invalid template version';
  end if;
  perform public.phase7_validate_renderer_key(p_renderer_key);
  if not exists (select 1 from public.templates where id = p_template_id) then raise exception 'Template not found'; end if;
  if exists (select 1 from public.template_versions where template_id = p_template_id and version_number = p_version_number) then
    raise exception 'Template version already exists';
  end if;
  insert into public.template_versions (template_id, version_number, configuration, status, demo_content, renderer_key)
  values (p_template_id, p_version_number, p_configuration, 'draft', p_demo_content, p_renderer_key)
  returning id into v_id;
  insert into public.template_schemas (template_version_id, content_schema, editable_fields, customization_schema)
  values (v_id, p_content_schema, p_editable_fields, p_customization_schema);
  insert into public.admin_audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (p_actor_id, 'template_version_created', 'template_version', v_id::text, jsonb_build_object('templateId', p_template_id, 'version', p_version_number));
  return v_id;
end;
$$;

create or replace function public.admin_update_template_version(
  p_actor_id uuid, p_version_id uuid, p_configuration jsonb, p_status text, p_demo_content jsonb, p_renderer_key text
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.assert_phase7_admin(p_actor_id);
  perform public.phase7_validate_configuration(p_configuration);
  if coalesce(p_status, '') not in ('draft', 'archived') or p_demo_content is null
    or coalesce(jsonb_typeof(p_demo_content), 'missing') <> 'object' then
    raise exception 'Invalid template version';
  end if;
  perform public.phase7_validate_renderer_key(p_renderer_key);
  update public.template_versions set configuration = p_configuration, status = p_status,
    demo_content = p_demo_content, renderer_key = p_renderer_key, updated_at = now()
  where id = p_version_id and status <> 'published';
  if not found then raise exception 'Draft template version not found'; end if;
  insert into public.admin_audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (p_actor_id, 'template_version_updated', 'template_version', p_version_id::text, '{}'::jsonb);
end;
$$;

create or replace function public.admin_save_template_schema(
  p_actor_id uuid, p_version_id uuid, p_content_schema jsonb, p_editable_fields jsonb, p_customization_schema jsonb
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.assert_phase7_admin(p_actor_id);
  if not exists (select 1 from public.template_versions where id = p_version_id and status = 'draft') then
    raise exception 'Draft template version not found';
  end if;
  insert into public.template_schemas (template_version_id, content_schema, editable_fields, customization_schema)
  values (p_version_id, p_content_schema, p_editable_fields, p_customization_schema)
  on conflict (template_version_id) do update set content_schema = excluded.content_schema,
    editable_fields = excluded.editable_fields, customization_schema = excluded.customization_schema, updated_at = now();
  insert into public.admin_audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (p_actor_id, 'template_schema_updated', 'template_version', p_version_id::text, '{}'::jsonb);
end;
$$;

create or replace function public.admin_publish_template_version(p_actor_id uuid, p_version_id uuid)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_version public.template_versions%rowtype;
  v_template_id uuid;
  v_fields jsonb;
  v_field jsonb;
begin
  perform public.assert_phase7_admin(p_actor_id);
  select * into v_version from public.template_versions where id = p_version_id for update;
  if not found then raise exception 'Template version not found'; end if;
  if v_version.status <> 'draft' then raise exception 'Only draft template versions can be published'; end if;
  select id into v_template_id from public.templates where id = v_version.template_id for update;
  select editable_fields into v_fields from public.template_schemas where template_version_id = p_version_id;
  if v_fields is null then raise exception 'Template schema is required before publication'; end if;
  perform public.phase7_validate_configuration(v_version.configuration);
  if jsonb_typeof(v_version.demo_content) <> 'object'
    or (select count(*) from jsonb_object_keys(v_version.demo_content)) <> jsonb_array_length(v_fields) then
    raise exception 'Demo content must match the editable fields';
  end if;
  for v_field in select value from jsonb_array_elements(v_fields) loop
    if not (v_version.demo_content ? (v_field->>'key'))
      or jsonb_typeof(v_version.demo_content->(v_field->>'key')) <> 'string'
      or char_length(v_version.demo_content->>(v_field->>'key')) > (v_field->>'maxLength')::integer
      or (coalesce((v_field->>'required')::boolean, false) and btrim(v_version.demo_content->>(v_field->>'key')) = '') then
      raise exception 'Demo content does not satisfy the schema';
    end if;
  end loop;
  update public.template_versions set status = 'published', updated_at = now() where id = p_version_id;
  update public.templates set current_version_id = p_version_id, status = 'published', updated_at = now() where id = v_template_id;
  insert into public.admin_audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (p_actor_id, 'template_version_published', 'template_version', p_version_id::text, jsonb_build_object('templateId', v_template_id));
end;
$$;

create or replace function public.admin_archive_template(p_actor_id uuid, p_template_id uuid)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.assert_phase7_admin(p_actor_id);
  if not exists (select 1 from public.templates where id = p_template_id) then
    raise exception 'Template not found';
  end if;
  if exists (
    select 1 from public.published_sites s
    join public.user_projects p on p.id = s.project_id
    where p.template_id = p_template_id and s.status = 'active'
  ) then
    raise exception 'Disable active websites before archiving this template';
  end if;
  if exists (
    select 1 from public.user_projects p
    where p.template_id = p_template_id and p.status not in ('expired', 'deletion_pending')
  ) then
    raise exception 'Active projects must be expired or deleted before archiving this template';
  end if;
  update public.templates set status = 'archived', updated_at = now() where id = p_template_id;
  insert into public.admin_audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (p_actor_id, 'template_archived', 'template', p_template_id::text, '{}'::jsonb);
end;
$$;

create or replace function public.admin_set_user_suspended(
  p_actor_id uuid, p_user_id uuid, p_suspended boolean, p_reason text
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_target auth.users%rowtype;
begin
  perform public.assert_phase7_admin(p_actor_id);
  if p_suspended is null then raise exception 'Invalid suspension status'; end if;
  if p_suspended and (p_user_id = p_actor_id or char_length(btrim(coalesce(p_reason, ''))) < 3) then
    raise exception 'A reason is required and administrators cannot suspend themselves';
  end if;
  if p_suspended and exists (select 1 from public.user_roles where user_id = p_user_id and role = 'admin') then
    raise exception 'Remove the administrator role before suspending this account';
  end if;
  select * into v_target from auth.users where id = p_user_id for update;
  if not found then raise exception 'User not found'; end if;
  update auth.users set banned_until = case when p_suspended then now() + interval '100 years' else null end where id = p_user_id;
  perform set_config('phase7.admin_mutation', 'on', true);
  insert into public.profiles (id, suspended_at, suspension_reason) values (
    p_user_id, case when p_suspended then now() else null end, case when p_suspended then btrim(p_reason) else null end
  ) on conflict (id) do update set suspended_at = excluded.suspended_at, suspension_reason = excluded.suspension_reason, updated_at = now();
  insert into public.admin_audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (p_actor_id, case when p_suspended then 'user_suspended' else 'user_unsuspended' end, 'user', p_user_id::text,
    case when p_suspended then jsonb_build_object('reason', btrim(p_reason)) else '{}'::jsonb end);
end;
$$;

create or replace function public.admin_set_user_role(p_actor_id uuid, p_user_id uuid, p_role text)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_had_admin boolean;
begin
  perform public.assert_phase7_admin(p_actor_id);
  -- Serialize role changes so two concurrent demotions cannot remove the last admin.
  perform pg_advisory_xact_lock(hashtext('phase7_admin_roles')::bigint);
  if coalesce(p_role, '') not in ('user', 'admin') then raise exception 'Invalid role'; end if;
  if not exists (select 1 from auth.users where id = p_user_id) then raise exception 'User not found'; end if;
  select exists (select 1 from public.user_roles where user_id = p_user_id and role = 'admin') into v_had_admin;
  if v_had_admin and p_role = 'user' and not exists (
    select 1 from public.user_roles where user_id <> p_user_id and role = 'admin'
  ) then raise exception 'The last administrator cannot be demoted'; end if;
  delete from public.user_roles where user_id = p_user_id and role = 'user';
  delete from public.user_roles where user_id = p_user_id and role = 'admin';
  insert into public.user_roles (user_id, role) values (p_user_id, p_role);
  insert into public.admin_audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (p_actor_id, case when p_role = 'admin' then 'user_promoted' else 'user_demoted' end, 'user', p_user_id::text,
    jsonb_build_object('previousRole', case when v_had_admin then 'admin' else 'user' end, 'newRole', p_role));
end;
$$;

create or replace function public.admin_update_support_request(
  p_actor_id uuid, p_request_id uuid, p_status text, p_admin_note text
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_previous text;
begin
  perform public.assert_phase7_admin(p_actor_id);
  if coalesce(p_status, '') not in ('open', 'in_progress', 'resolved', 'closed') then raise exception 'Invalid support status'; end if;
  if char_length(coalesce(p_admin_note, '')) > 2000 then raise exception 'Invalid support note'; end if;
  select status into v_previous from public.support_requests where id = p_request_id for update;
  if not found then raise exception 'Support request not found'; end if;
  update public.support_requests set status = p_status, admin_note = nullif(btrim(coalesce(p_admin_note, '')), ''),
    assigned_admin_id = p_actor_id, resolved_at = case when p_status in ('resolved', 'closed') then coalesce(resolved_at, now()) else null end,
    updated_at = now()
  where id = p_request_id;
  insert into public.admin_audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (p_actor_id, 'support_request_updated', 'support_request', p_request_id::text,
    jsonb_build_object('previousStatus', v_previous, 'status', p_status));
end;
$$;

create or replace function public.admin_moderate_site(p_actor_id uuid, p_site_id uuid, p_status text)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_project_id uuid;
  v_owner_id uuid;
  v_previous text;
  v_access_expiry timestamptz;
begin
  perform public.assert_phase7_admin(p_actor_id);
  if coalesce(p_status, '') not in ('active', 'disabled') then raise exception 'Invalid moderation status'; end if;
  select project_id, status into v_project_id, v_previous from public.published_sites where id = p_site_id for update;
  if not found then raise exception 'Published site not found'; end if;
  if v_previous = 'deleted' then raise exception 'Deleted publications cannot be reactivated or moderated'; end if;
  select owner_id into v_owner_id from public.user_projects where id = v_project_id;
  if not found then raise exception 'Published site not found'; end if;
  if p_status = 'active' then
    if not exists (select 1 from public.user_projects where id = v_project_id and status not in ('expired', 'deletion_pending'))
      or not exists (select 1 from public.access_entitlements where project_id = v_project_id and user_id = v_owner_id and status = 'active' and starts_at <= now() and expires_at > now()) then
      raise exception 'Active editing access is required to enable this site';
    end if;
    select max(e.expires_at) into v_access_expiry from public.access_entitlements e
    where e.project_id = v_project_id and e.user_id = v_owner_id
      and e.status = 'active' and e.starts_at <= now() and e.expires_at > now();
    -- Validate the exact immutable project version referenced by this site,
    -- not a newer current project version. This mirrors the public reader's
    -- snapshot joins and prevents a false successful reactivation.
    if not exists (
      select 1 from public.published_sites s
      join public.project_versions v on v.id = s.project_version_id and v.project_id = s.project_id
      join public.user_projects p on p.id = s.project_id
      join public.templates t on t.id = p.template_id
      join public.template_versions tv on tv.id = v.template_version_id and tv.template_id = p.template_id
      where s.id = p_site_id and v.status = 'published' and t.status = 'published' and tv.status = 'published'
        and jsonb_typeof(s.snapshot->'templateVersion') = 'number'
        and s.snapshot->>'templateSlug' = t.slug
        and tv.version_number::text = s.snapshot->>'templateVersion'
        and s.snapshot->>'projectId' = s.project_id::text
        and s.snapshot->>'title' = v.title
        and s.snapshot->'content' = v.content
        and s.snapshot->'settings' = v.settings
    ) then
      raise exception 'Template version is not approved for this website snapshot';
    end if;
  end if;
  update public.published_sites set
    status = p_status,
    access_expires_at = case when p_status = 'active' then v_access_expiry else access_expires_at end,
    disabled_at = case when p_status = 'disabled' then now() else null end,
    updated_at = now()
  where id = p_site_id;
  insert into public.admin_audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (p_actor_id, case when p_status = 'disabled' then 'site_disabled_by_admin' else 'site_enabled_by_admin' end, 'published_site', p_site_id::text,
    jsonb_build_object('previousStatus', v_previous, 'status', p_status));
end;
$$;

create or replace function public.admin_assert_design_media(p_project_id uuid, p_settings jsonb)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_image jsonb;
  v_audio jsonb;
begin
  if p_settings is null or jsonb_typeof(p_settings) <> 'object' or jsonb_typeof(p_settings->'images') <> 'array' then
    raise exception 'Invalid design media settings';
  end if;
  for v_image in select value from jsonb_array_elements(p_settings->'images') loop
    if jsonb_typeof(v_image) <> 'object'
      or v_image->>'assetId' !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
      or v_image->>'storagePath' is null or v_image->>'mediaType' is null then
      raise exception 'Invalid design image reference';
    end if;
    if not exists (
      select 1 from public.project_assets a
      join public.user_projects p on p.id = a.project_id and p.owner_id = a.uploaded_by
      where a.project_id = p_project_id and a.id = (v_image->>'assetId')::uuid
        and a.bucket_id = 'project-assets' and a.storage_path = v_image->>'storagePath'
        and a.media_type = v_image->>'mediaType' and p.id = p_project_id
    ) then
      raise exception 'Design media must belong to this project';
    end if;
  end loop;
  v_audio := p_settings->'audio'->'asset';
  if v_audio is not null and jsonb_typeof(v_audio) <> 'null' then
    if jsonb_typeof(v_audio) <> 'object'
      or v_audio->>'assetId' !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
      or v_audio->>'storagePath' is null or v_audio->>'mediaType' is null then
      raise exception 'Invalid design audio reference';
    end if;
    if not exists (
      select 1 from public.project_assets a
      join public.user_projects p on p.id = a.project_id and p.owner_id = a.uploaded_by
      where a.project_id = p_project_id and a.id = (v_audio->>'assetId')::uuid
        and a.bucket_id = 'project-assets' and a.storage_path = v_audio->>'storagePath'
        and a.media_type = v_audio->>'mediaType' and p.id = p_project_id
    ) then
      raise exception 'Design media must belong to this project';
    end if;
  end if;
end;
$$;

create or replace function public.admin_update_design(
  p_actor_id uuid, p_project_id uuid, p_title text, p_content jsonb, p_settings jsonb
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_project public.user_projects%rowtype;
begin
  perform public.assert_phase7_admin(p_actor_id);
  if p_title is null or p_content is null or p_settings is null
    or char_length(btrim(p_title)) not between 1 and 120
    or coalesce(jsonb_typeof(p_content), 'missing') <> 'object'
    or coalesce(jsonb_typeof(p_settings), 'missing') <> 'object' then
    raise exception 'Invalid design';
  end if;
  select * into v_project from public.user_projects where id = p_project_id for update;
  if not found then raise exception 'Design not found'; end if;
  if v_project.status in ('expired', 'deletion_pending') then raise exception 'This design is no longer editable'; end if;
  perform public.admin_assert_design_media(p_project_id, p_settings);
  -- The existing editor-payload trigger validates content and settings against
  -- the template schema. No payment, entitlement, or published snapshot row is
  -- modified here.
  update public.user_projects set title = btrim(p_title), content = p_content, settings = p_settings, updated_at = now()
  where id = p_project_id;
  insert into public.admin_audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (p_actor_id, 'design_updated_by_admin', 'design', p_project_id::text, '{}'::jsonb);
end;
$$;

create or replace function public.admin_revoke_entitlement(p_actor_id uuid, p_entitlement_id uuid)
returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_entitlement public.access_entitlements%rowtype;
  v_future_expiry timestamptz;
begin
  perform public.assert_phase7_admin(p_actor_id);
  select * into v_entitlement from public.access_entitlements where id = p_entitlement_id for update;
  if not found then raise exception 'Entitlement not found'; end if;
  update public.access_entitlements set status = 'revoked', updated_at = now() where id = p_entitlement_id;
  select max(expires_at) into v_future_expiry from public.access_entitlements
  where project_id = v_entitlement.project_id and user_id = v_entitlement.user_id
    and status = 'active' and starts_at > now() and expires_at > now();
  if not exists (select 1 from public.access_entitlements where project_id = v_entitlement.project_id and user_id = v_entitlement.user_id and status = 'active' and starts_at <= now() and expires_at > now())
    and v_future_expiry is not null then
    update public.user_projects set access_expires_at = v_future_expiry, updated_at = now() where id = v_entitlement.project_id;
    update public.published_sites set access_expires_at = v_future_expiry, updated_at = now() where project_id = v_entitlement.project_id and status = 'active';
  elsif not exists (select 1 from public.access_entitlements where project_id = v_entitlement.project_id and user_id = v_entitlement.user_id and status = 'active' and starts_at <= now() and expires_at > now()) then
    update public.user_projects set access_expires_at = now(), disabled_at = coalesce(disabled_at, now()), updated_at = now() where id = v_entitlement.project_id;
    update public.published_sites set status = 'disabled', disabled_at = coalesce(disabled_at, now()), updated_at = now() where project_id = v_entitlement.project_id and status = 'active';
  else
    update public.published_sites set
      access_expires_at = (select max(expires_at) from public.access_entitlements where project_id = v_entitlement.project_id and user_id = v_entitlement.user_id and status = 'active' and starts_at <= now() and expires_at > now()),
      updated_at = now() where project_id = v_entitlement.project_id and status = 'active';
    update public.user_projects set
      access_expires_at = (select max(expires_at) from public.access_entitlements where project_id = v_entitlement.project_id and user_id = v_entitlement.user_id and status = 'active' and starts_at <= now() and expires_at > now()),
      updated_at = now() where id = v_entitlement.project_id;
  end if;
  insert into public.admin_audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (p_actor_id, 'entitlement_revoked', 'entitlement', p_entitlement_id::text, '{}'::jsonb);
  return true;
end;
$$;

create or replace function public.admin_retry_deletion(p_actor_id uuid, p_job_id uuid)
returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.assert_phase7_admin(p_actor_id);
  update public.deletion_jobs set
    status = 'pending', claimed_at = null, last_error = null, execute_after = now(), completed_at = null, updated_at = now()
  where id = p_job_id and status = 'failed';
  if not found then raise exception 'Failed deletion job not found'; end if;
  insert into public.admin_audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (p_actor_id, 'deletion_retry_queued', 'deletion_job', p_job_id::text, '{}'::jsonb);
  return true;
end;
$$;

create or replace function public.admin_queue_project_deletion(
  p_actor_id uuid, p_project_id uuid, p_reason text
) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_job_id uuid;
begin
  perform public.assert_phase7_admin(p_actor_id);
  if coalesce(p_reason, '') not in ('expiry', 'manual') then raise exception 'Invalid administrative deletion reason'; end if;
  if not exists (select 1 from public.user_projects where id = p_project_id) then
    raise exception 'Project not found';
  end if;
  v_job_id := public.queue_project_deletion(p_project_id, p_reason, null);
  if v_job_id is null then raise exception 'Project deletion could not be queued'; end if;
  insert into public.admin_audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (p_actor_id, case when p_reason = 'expiry' then 'project_expired_by_admin' else 'project_deleted_by_admin' end,
    'project', p_project_id::text, jsonb_build_object('reason', p_reason));
  return v_job_id;
end;
$$;

create or replace function public.admin_queue_account_deletion(p_actor_id uuid, p_user_id uuid)
returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_request_id uuid;
begin
  perform public.assert_phase7_admin(p_actor_id);
  if not exists (select 1 from auth.users where id = p_user_id) then raise exception 'User not found'; end if;
  v_request_id := public.queue_account_deletion(p_user_id);
  if v_request_id is null then raise exception 'Account deletion could not be queued'; end if;
  insert into public.admin_audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (p_actor_id, 'account_deletion_queued_by_admin', 'user', p_user_id::text, '{}'::jsonb);
  return v_request_id;
end;
$$;

create or replace function public.admin_update_plan(
  p_actor_id uuid, p_plan_id text, p_amount_paise integer, p_duration_seconds integer, p_active boolean
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_previous public.plans%rowtype;
begin
  perform public.assert_phase7_admin(p_actor_id);
  if p_amount_paise is null or p_duration_seconds is null or p_amount_paise <= 0 or p_duration_seconds <= 0
    or p_amount_paise > 100000000 or p_duration_seconds > 31536000 or p_active is null then raise exception 'Invalid plan'; end if;
  select * into v_previous from public.plans where id = p_plan_id for update;
  if not found then raise exception 'Plan not found'; end if;
  -- Orders and entitlements deliberately keep their own amount/duration snapshots.
  update public.plans set amount_paise = p_amount_paise, duration_seconds = p_duration_seconds,
    active = p_active, updated_at = now() where id = p_plan_id;
  insert into public.admin_audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (p_actor_id, 'plan_updated', 'plan', p_plan_id,
    jsonb_build_object('previousAmountPaise', v_previous.amount_paise, 'previousDurationSeconds', v_previous.duration_seconds));
end;
$$;

-- Functions are not executable by browser roles, including through the default
-- PUBLIC execute grant. The route remains the authenticated-admin boundary.
do $$
declare v_function record;
begin
  for v_function in
    select p.oid::regprocedure as signature from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and (position('admin_' in p.proname) = 1 or p.proname in ('assert_phase7_admin', 'phase7_validate_configuration', 'phase7_validate_renderer_key', 'validate_phase7_template_schema', 'phase7_protect_profile_suspension'))
  loop
    execute format('revoke all on function %s from public, anon, authenticated', v_function.signature);
    execute format('grant execute on function %s to service_role', v_function.signature);
  end loop;
end;
$$;

commit;
