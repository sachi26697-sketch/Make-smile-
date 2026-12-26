begin;

-- Defense in depth for direct RPC calls: the API performs full Zod validation,
-- and these triggers also reject malformed JSON at the database boundary.
create or replace function public.assert_editor_payload(p_template_version_id uuid, p_content jsonb, p_settings jsonb)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_fields jsonb;
  v_custom jsonb;
  v_field jsonb;
  v_image jsonb;
  v_section jsonb;
  v_keys text[];
begin
  if p_content is null or p_settings is null or jsonb_typeof(p_content) <> 'object' or jsonb_typeof(p_settings) <> 'object' then
    raise exception 'Invalid editor payload';
  end if;
  select s.editable_fields, s.customization_schema into v_fields, v_custom
  from public.template_schemas s where s.template_version_id = p_template_version_id;
  if v_fields is null or v_custom is null then raise exception 'Template schema not found'; end if;
  select coalesce(array_agg(value->>'key'), '{}') into v_keys from jsonb_array_elements(v_fields);
  if (select count(*) from jsonb_object_keys(p_content)) <> jsonb_array_length(v_fields) then raise exception 'Invalid content fields'; end if;
  if exists (select 1 from jsonb_object_keys(p_content) as keys(key) where not (key = any(v_keys))) then raise exception 'Unknown content field'; end if;
  for v_field in select value from jsonb_array_elements(v_fields) loop
    if not p_content ? (v_field->>'key') then raise exception 'Missing content field'; end if;
    if jsonb_typeof(p_content->(v_field->>'key')) <> 'string' then raise exception 'Content must be text'; end if;
    if char_length(p_content->>(v_field->>'key')) > (v_field->>'maxLength')::integer then raise exception 'Content is too long'; end if;
    if coalesce((v_field->>'required')::boolean, false) and btrim(p_content->>(v_field->>'key')) = '' then raise exception 'Required content is blank'; end if;
  end loop;

  if not p_settings ?& array['theme', 'layout', 'accent', 'font', 'images', 'sections', 'effects', 'audio', 'button']
    or (select count(*) from jsonb_object_keys(p_settings)) <> 9 then raise exception 'Invalid settings fields'; end if;
  if jsonb_typeof(p_settings->'theme') <> 'string' or jsonb_typeof(p_settings->'layout') <> 'string'
    or jsonb_typeof(p_settings->'accent') <> 'string' or jsonb_typeof(p_settings->'font') <> 'string' then raise exception 'Invalid design values'; end if;
  if p_settings->>'accent' !~ '^#[0-9a-fA-F]{6}$' then raise exception 'Invalid accent'; end if;
  if not exists (select 1 from jsonb_array_elements_text(v_custom->'allowedColors') c where lower(c.value) = lower(p_settings->>'accent')) then raise exception 'Unapproved accent'; end if;
  if not exists (select 1 from jsonb_array_elements_text(v_custom->'allowedFonts') f where f.value = p_settings->>'font') then raise exception 'Unapproved font'; end if;
  if not exists (select 1 from jsonb_array_elements_text(v_custom->'allowedLayouts') l where l.value = p_settings->>'layout') then raise exception 'Unapproved layout'; end if;
  if p_settings->>'theme' not in (v_custom->'defaultSettings'->>'theme', (v_custom->'defaultSettings'->>'theme') || '-soft', (v_custom->'defaultSettings'->>'theme') || '-dark') then raise exception 'Unapproved theme'; end if;

  if jsonb_typeof(p_settings->'images') <> 'array' or jsonb_array_length(p_settings->'images') > 8 then raise exception 'Invalid images'; end if;
  for v_image in select value from jsonb_array_elements(p_settings->'images') loop
    if jsonb_typeof(v_image) <> 'object' or not v_image ?& array['assetId', 'storagePath', 'mediaType', 'alt', 'crop']
      or (select count(*) from jsonb_object_keys(v_image)) <> 5 then raise exception 'Invalid image'; end if;
    if v_image->>'assetId' !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
      or v_image->>'storagePath' !~ '^[A-Za-z0-9][A-Za-z0-9/_.-]*$' then raise exception 'Invalid image reference'; end if;
    if not exists (select 1 from jsonb_array_elements_text(v_custom->'allowedMedia') m where m.value = v_image->>'mediaType') then raise exception 'Unapproved image type'; end if;
    if jsonb_typeof(v_image->'alt') <> 'string' or char_length(v_image->>'alt') not between 1 and 160 then raise exception 'Invalid image alt'; end if;
    if jsonb_typeof(v_image->'crop') <> 'object' or not (v_image->'crop') ?& array['x', 'y', 'zoom']
      or (select count(*) from jsonb_object_keys(v_image->'crop')) <> 3 then raise exception 'Invalid crop'; end if;
    if jsonb_typeof(v_image->'crop'->'x') <> 'number' or jsonb_typeof(v_image->'crop'->'y') <> 'number' or jsonb_typeof(v_image->'crop'->'zoom') <> 'number' then raise exception 'Invalid crop values'; end if;
    if (v_image->'crop'->>'x')::numeric not between 0 and 1 or (v_image->'crop'->>'y')::numeric not between 0 and 1 or (v_image->'crop'->>'zoom')::numeric not between 1 and 3 then raise exception 'Crop out of range'; end if;
  end loop;

  if jsonb_typeof(p_settings->'sections') <> 'array' or jsonb_array_length(p_settings->'sections') not between 1 and 12 then raise exception 'Invalid sections'; end if;
  for v_section in select value from jsonb_array_elements(p_settings->'sections') loop
    if jsonb_typeof(v_section) <> 'object' or not v_section ?& array['id', 'label', 'fieldKey', 'enabled']
      or (select count(*) from jsonb_object_keys(v_section)) <> 4 then raise exception 'Invalid section'; end if;
    if v_section->>'id' !~ '^section-[1-9][0-9]*$' or char_length(v_section->>'label') not between 1 and 80 then raise exception 'Invalid section values'; end if;
    if not (v_section->>'fieldKey') = any(v_keys) or jsonb_typeof(v_section->'enabled') <> 'boolean' then raise exception 'Invalid section field'; end if;
    if (select count(*) from jsonb_array_elements(p_settings->'sections') s where s.value->>'fieldKey' = v_section->>'fieldKey') > 1 then raise exception 'Duplicate section field'; end if;
    if (select count(*) from jsonb_array_elements(p_settings->'sections') s where s.value->>'id' = v_section->>'id') > 1 then raise exception 'Duplicate section id'; end if;
  end loop;

  if jsonb_typeof(p_settings->'effects') <> 'object' or not (p_settings->'effects') ?& array['entrance', 'floatingHearts', 'confetti', 'scrollReveal', 'pageTransition']
    or (select count(*) from jsonb_object_keys(p_settings->'effects')) <> 5 then raise exception 'Invalid effects'; end if;
  if p_settings->'effects'->>'entrance' not in ('none', 'fade', 'rise', 'scale') or p_settings->'effects'->>'pageTransition' not in ('none', 'fade', 'slide') then raise exception 'Invalid effect values'; end if;
  if jsonb_typeof(p_settings->'effects'->'floatingHearts') <> 'boolean' or jsonb_typeof(p_settings->'effects'->'confetti') <> 'boolean' or jsonb_typeof(p_settings->'effects'->'scrollReveal') <> 'boolean' then raise exception 'Invalid effect flags'; end if;

  if jsonb_typeof(p_settings->'audio') <> 'object' or not (p_settings->'audio') ?& array['enabled', 'volume', 'asset']
    or (select count(*) from jsonb_object_keys(p_settings->'audio')) <> 3 then raise exception 'Invalid audio'; end if;
  if jsonb_typeof(p_settings->'audio'->'enabled') <> 'boolean' or jsonb_typeof(p_settings->'audio'->'volume') <> 'number'
    or (p_settings->'audio'->>'volume')::numeric not between 0 and 1 then raise exception 'Invalid audio values'; end if;
  if p_settings->'audio'->'asset' is not null and jsonb_typeof(p_settings->'audio'->'asset') <> 'null' then
    if jsonb_typeof(p_settings->'audio'->'asset') <> 'object' or not (p_settings->'audio'->'asset') ?& array['assetId', 'storagePath', 'mediaType', 'name']
      or (select count(*) from jsonb_object_keys(p_settings->'audio'->'asset')) <> 4 then raise exception 'Invalid audio asset'; end if;
    if not exists (select 1 from jsonb_array_elements_text(v_custom->'allowedMedia') m where m.value = p_settings->'audio'->'asset'->>'mediaType') then raise exception 'Unapproved audio type'; end if;
    if char_length(p_settings->'audio'->'asset'->>'name') not between 1 and 120 then raise exception 'Invalid audio name'; end if;
  end if;

  if jsonb_typeof(p_settings->'button') <> 'object' or not (p_settings->'button') ?& array['enabled', 'label', 'action']
    or (select count(*) from jsonb_object_keys(p_settings->'button')) <> 3 then raise exception 'Invalid button'; end if;
  if jsonb_typeof(p_settings->'button'->'enabled') <> 'boolean' or char_length(p_settings->'button'->>'label') not between 1 and 80
    or p_settings->'button'->>'action' not in ('copy', 'top') then raise exception 'Invalid button values'; end if;
end;
$$;

create or replace function public.validate_editor_project_row()
returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.assert_editor_payload(new.template_version_id, new.content, new.settings);
  return new;
end;
$$;

create trigger user_projects_validate_editor_payload before insert or update on public.user_projects
for each row execute function public.validate_editor_project_row();
create trigger project_versions_validate_editor_payload before insert or update on public.project_versions
for each row execute function public.validate_editor_project_row();

revoke all on function public.assert_editor_payload(uuid, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.validate_editor_project_row() from public, anon, authenticated;

commit;
