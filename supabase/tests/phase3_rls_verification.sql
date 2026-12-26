begin;

-- Temporary identities only: no email, password, or persistent Auth account.
insert into auth.users (id, instance_id, aud, role, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
values
  ('10000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', now(), now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb),
  ('10000000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', now(), now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb);

insert into public.categories (id, slug, name, is_active)
values ('20000000-0000-4000-8000-000000000001', 'phase3-rls-test', 'Phase 3 RLS test', true);

insert into public.templates (id, category_id, slug, name, description, thumbnail_path, preview_route, demo_route, status)
values
  ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'phase3-published-test', 'Phase 3 published test', 'Temporary RLS fixture', 'phase3/test.png', '/templates/phase3-published-test', '/templates/phase3-published-test/demo', 'published'),
  ('30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001', 'phase3-draft-test', 'Phase 3 draft test', 'Temporary RLS fixture', 'phase3/draft.png', '/templates/phase3-draft-test', '/templates/phase3-draft-test/demo', 'draft');

insert into public.template_versions (id, template_id, version_number, configuration, status)
values
  ('40000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 1, '{}'::jsonb, 'published'),
  ('40000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000002', 1, '{}'::jsonb, 'draft');

-- Reuse a real editor schema so the Phase 4 payload triggers remain enabled.
insert into public.template_schemas (template_version_id, content_schema, editable_fields, customization_schema)
select tv.id, source.content_schema, source.editable_fields, source.customization_schema
from public.template_versions tv
join public.template_schemas source on source.template_version_id = (
  select source_tv.id from public.template_versions source_tv
  join public.templates source_t on source_t.id = source_tv.template_id
  where source_t.slug = 'birthday-bloom' and source_tv.version_number = 1
)
where tv.id in ('40000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002');

update public.templates set current_version_id = '40000000-0000-4000-8000-000000000001' where id = '30000000-0000-4000-8000-000000000001';

insert into public.user_projects (id, owner_id, template_id, template_version_id, title, content, settings)
select v.id, v.owner_id, v.template_id, v.template_version_id, v.title,
  '{"recipient":"RLS test","message":"A valid test message","wish":"A valid test wish"}'::jsonb,
  '{"theme":"blush","layout":"card","accent":"#a43f58","font":"display","images":[],"sections":[{"id":"section-1","label":"Recipient","fieldKey":"recipient","enabled":true},{"id":"section-2","label":"Birthday message","fieldKey":"message","enabled":true},{"id":"section-3","label":"Hidden wish","fieldKey":"wish","enabled":true}],"effects":{"entrance":"fade","floatingHearts":false,"confetti":false,"scrollReveal":true,"pageTransition":"fade"},"audio":{"enabled":false,"volume":0.45,"asset":null},"button":{"enabled":true,"label":"Keep this memory","action":"copy"}}'::jsonb
from (values
  ('50000000-0000-4000-8000-000000000001'::uuid, '10000000-0000-4000-8000-000000000001'::uuid, '30000000-0000-4000-8000-000000000001'::uuid, '40000000-0000-4000-8000-000000000001'::uuid, 'Owner A project'),
  ('50000000-0000-4000-8000-000000000002'::uuid, '10000000-0000-4000-8000-000000000002'::uuid, '30000000-0000-4000-8000-000000000001'::uuid, '40000000-0000-4000-8000-000000000001'::uuid, 'Owner B project')
) as v(id, owner_id, template_id, template_version_id, title);

insert into public.project_versions (id, project_id, version_number, template_version_id, content, settings, created_by)
select v.id, v.project_id, 1, v.template_version_id,
  '{"recipient":"RLS test","message":"A valid test message","wish":"A valid test wish"}'::jsonb,
  '{"theme":"blush","layout":"card","accent":"#a43f58","font":"display","images":[],"sections":[{"id":"section-1","label":"Recipient","fieldKey":"recipient","enabled":true},{"id":"section-2","label":"Birthday message","fieldKey":"message","enabled":true},{"id":"section-3","label":"Hidden wish","fieldKey":"wish","enabled":true}],"effects":{"entrance":"fade","floatingHearts":false,"confetti":false,"scrollReveal":true,"pageTransition":"fade"},"audio":{"enabled":false,"volume":0.45,"asset":null},"button":{"enabled":true,"label":"Keep this memory","action":"copy"}}'::jsonb,
  v.created_by
from (values
  ('60000000-0000-4000-8000-000000000001'::uuid, '50000000-0000-4000-8000-000000000001'::uuid, '40000000-0000-4000-8000-000000000001'::uuid, '10000000-0000-4000-8000-000000000001'::uuid),
  ('60000000-0000-4000-8000-000000000002'::uuid, '50000000-0000-4000-8000-000000000002'::uuid, '40000000-0000-4000-8000-000000000001'::uuid, '10000000-0000-4000-8000-000000000002'::uuid)
) as v(id, project_id, template_version_id, created_by);

insert into public.orders (id, user_id, project_id, plan_id, amount_paise, duration_seconds)
values
  ('70000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001', '1_day', 29900, 86400),
  ('70000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000002', '1_day', 29900, 86400);

insert into public.payments (id, order_id, user_id, amount_paise)
values
  ('80000000-0000-4000-8000-000000000001', '70000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 29900),
  ('80000000-0000-4000-8000-000000000002', '70000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', 29900);

insert into public.access_entitlements (project_id, user_id, payment_id, order_id, plan_id, amount_paise, currency, payment_status, starts_at, expires_at, status)
values
  ('50000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', '80000000-0000-4000-8000-000000000001', '70000000-0000-4000-8000-000000000001', '1_day', 29900, 'INR', 'captured', now() - interval '1 hour', now() + interval '1 day', 'active'),
  ('50000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', '80000000-0000-4000-8000-000000000002', '70000000-0000-4000-8000-000000000002', '1_day', 29900, 'INR', 'captured', now() - interval '1 hour', now() + interval '1 day', 'active');

insert into public.project_assets (project_id, uploaded_by, bucket_id, storage_path, media_type, byte_size)
values
  ('50000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'project-assets', '10000000-0000-4000-8000-000000000001/50000000-0000-4000-8000-000000000001/a.png', 'image/png', 8),
  ('50000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', 'project-assets', '10000000-0000-4000-8000-000000000002/50000000-0000-4000-8000-000000000002/b.png', 'image/png', 8);

insert into public.published_sites (project_id, project_version_id, slug, snapshot, access_expires_at)
values
  ('50000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000001', 'phase3site000000001', '{}'::jsonb, now() + interval '1 day'),
  ('50000000-0000-4000-8000-000000000002', '60000000-0000-4000-8000-000000000002', 'phase3site000000002', '{}'::jsonb, now() + interval '1 day');

insert into public.support_requests (user_id, subject, message)
values
  ('10000000-0000-4000-8000-000000000001', 'A subject', 'A message'),
  ('10000000-0000-4000-8000-000000000002', 'B subject', 'B message');

insert into public.platform_settings (key, value, is_public)
values ('phase3_public_test', '{"visible":true}'::jsonb, true), ('phase3_private_test', '{"visible":false}'::jsonb, false);

insert into storage.objects (bucket_id, name, owner_id, metadata)
values
  ('project-assets', '10000000-0000-4000-8000-000000000001/50000000-0000-4000-8000-000000000001/a.png', '10000000-0000-4000-8000-000000000001', '{"mimetype":"image/png","size":8}'::jsonb),
  ('project-assets', '10000000-0000-4000-8000-000000000002/50000000-0000-4000-8000-000000000002/b.png', '10000000-0000-4000-8000-000000000002', '{"mimetype":"image/png","size":8}'::jsonb),
  ('template-previews', 'phase3/public-preview.png', null, '{"mimetype":"image/png","size":8}'::jsonb),
  ('published-assets', 'phase3/public-published.png', null, '{"mimetype":"image/png","size":8}'::jsonb),
  ('admin-assets', 'phase3/admin-private.png', null, '{"mimetype":"image/png","size":8}'::jsonb);

-- Owner A can read only their own private rows.
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);

do $$
declare n integer;
begin
  select count(*) into n from public.user_projects where id in ('50000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000002');
  if n <> 1 then raise exception 'owner project isolation failed: %', n; end if;
  select count(*) into n from public.user_projects where id = '50000000-0000-4000-8000-000000000002';
  if n <> 0 then raise exception 'cross-user project read was allowed'; end if;
  select count(*) into n from public.profiles where id in ('10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002');
  if n <> 1 then raise exception 'profile isolation failed: %', n; end if;
  select count(*) into n from public.user_roles where user_id in ('10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002');
  if n <> 1 then raise exception 'role isolation failed: %', n; end if;
  select count(*) into n from public.project_versions where project_id in ('50000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000002');
  if n <> 1 then raise exception 'project version isolation failed: %', n; end if;
  select count(*) into n from public.project_assets where project_id in ('50000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000002');
  if n <> 1 then raise exception 'asset metadata isolation failed: %', n; end if;
  select count(*) into n from public.support_requests where user_id in ('10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002');
  if n <> 1 then raise exception 'support isolation failed: %', n; end if;
  if not public.has_active_entitlement('50000000-0000-4000-8000-000000000001') then
    raise exception 'owner entitlement check failed';
  end if;
  if public.has_active_entitlement('50000000-0000-4000-8000-000000000002') then
    raise exception 'cross-user entitlement check succeeded';
  end if;
end $$;

-- The owner may update only their own display name.
do $$
declare n integer;
begin
  update public.profiles set display_name = 'Owner A updated' where id = '10000000-0000-4000-8000-000000000001';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'own profile update failed: %', n; end if;
  update public.profiles set display_name = 'cross-user write' where id = '10000000-0000-4000-8000-000000000002';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'cross-user profile update was allowed'; end if;
end $$;

-- No client role may assign roles, alter templates/payments, or read private ledgers.
do $$
declare n integer;
begin
  begin
    insert into public.user_roles (user_id, role) values ('10000000-0000-4000-8000-000000000001', 'admin');
    raise exception 'admin role insert was allowed';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.templates set name = 'unauthorized' where id = '30000000-0000-4000-8000-000000000001';
    raise exception 'template update was allowed';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.payments set status = 'captured' where id = '80000000-0000-4000-8000-000000000001';
    raise exception 'payment update was allowed';
  exception when insufficient_privilege then null;
  end;
  begin
    select count(*) into n from public.orders;
    raise exception 'order read was allowed';
  exception when insufficient_privilege then null;
  end;
  begin
    select count(*) into n from public.payments;
    raise exception 'payment read was allowed';
  exception when insufficient_privilege then null;
  end;
  begin
    select count(*) into n from public.access_entitlements;
    raise exception 'entitlement read was allowed';
  exception when insufficient_privilege then null;
  end;
  begin
    select count(*) into n from public.published_sites;
    raise exception 'published site read was allowed';
  exception when insufficient_privilege then null;
  end;
  begin
    select count(*) into n from public.admin_audit_logs;
    raise exception 'audit log read was allowed';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Storage RLS exposes only the owner's private object and public bucket objects.
do $$
declare names text[];
begin
  select array_agg(name order by name) into names from storage.objects where name like '1000000%' or name like 'phase3/%';
  if names is null or not ('10000000-0000-4000-8000-000000000001/50000000-0000-4000-8000-000000000001/a.png' = any(names)) then
    raise exception 'owner storage object missing: %', names;
  end if;
  if '10000000-0000-4000-8000-000000000002/50000000-0000-4000-8000-000000000002/b.png' = any(names)
    or 'phase3/admin-private.png' = any(names) then
    raise exception 'cross-user or admin storage object was visible: %', names;
  end if;
  if not ('phase3/public-preview.png' = any(names) and 'phase3/public-published.png' = any(names)) then
    raise exception 'public storage objects missing: %', names;
  end if;
end $$;

reset role;

-- Anonymous users can read published catalog rows and public settings/objects only.
set local role anon;
select set_config('request.jwt.claim.sub', '', true);

do $$
declare n integer;
begin
  select count(*) into n from public.templates where category_id = '20000000-0000-4000-8000-000000000001';
  if n <> 1 then raise exception 'anonymous published template filtering failed: %', n; end if;
  select count(*) into n from public.template_versions where template_id in ('30000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000002');
  if n <> 1 then raise exception 'anonymous published version filtering failed: %', n; end if;
  select count(*) into n from public.template_schemas where template_version_id in ('40000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002');
  if n <> 1 then raise exception 'anonymous published schema filtering failed: %', n; end if;
  select count(*) into n from public.platform_settings where key in ('phase3_public_test', 'phase3_private_test');
  if n <> 1 then raise exception 'anonymous public settings filtering failed: %', n; end if;
  select count(*) into n from storage.objects where name like 'phase3/%';
  if n <> 2 then raise exception 'anonymous storage filtering failed: %', n; end if;
  begin
    select count(*) into n from public.user_projects;
    raise exception 'anonymous private project read was allowed';
  exception when insufficient_privilege then null;
  end;
  begin
    select count(*) into n from public.payments;
    raise exception 'anonymous payment read was allowed';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;
rollback;

select 'phase3_rls_verification_passed' as result;
