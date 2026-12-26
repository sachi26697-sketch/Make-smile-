begin;

-- Phase 7 publication fix: templates are keyed by id, not template_id.
-- Preserve all draft/schema/demo-content publication checks.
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

revoke all on function public.admin_publish_template_version(uuid, uuid) from public, anon, authenticated;
grant execute on function public.admin_publish_template_version(uuid, uuid) to service_role;

commit;
