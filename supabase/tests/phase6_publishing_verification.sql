begin;

-- Disposable Phase 6 fixture. Run only in a test transaction after validating
-- and applying the Phase 6 migration in that same transaction. No real account,
-- Storage object, payment provider, or persistent row is used.
insert into auth.users (id, instance_id, aud, role, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
values
  ('10000000-0000-4000-8000-000000000610', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', now(), now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb),
  ('10000000-0000-4000-8000-000000000611', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', now(), now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb);

insert into public.user_projects (id, owner_id, template_id, template_version_id, title, content, settings, access_expires_at)
select
  '50000000-0000-4000-8000-000000000610',
  '10000000-0000-4000-8000-000000000610',
  t.id, tv.id, 'Phase 6 verification',
  '{"recipient":"Phase 6","message":"A published test message","wish":"A published test wish"}'::jsonb,
  '{"theme":"blush","layout":"card","accent":"#a43f58","font":"display","images":[{"assetId":"90000000-0000-4000-8000-000000000610","storagePath":"10000000-0000-4000-8000-000000000610/50000000-0000-4000-8000-000000000610/memory.png","mediaType":"image/png","alt":"A test memory","crop":{"x":0.5,"y":0.5,"zoom":1}}],"sections":[{"id":"section-1","label":"Recipient","fieldKey":"recipient","enabled":true},{"id":"section-2","label":"Birthday message","fieldKey":"message","enabled":true},{"id":"section-3","label":"Hidden wish","fieldKey":"wish","enabled":true}],"effects":{"entrance":"fade","floatingHearts":false,"confetti":false,"scrollReveal":true,"pageTransition":"fade"},"audio":{"enabled":false,"volume":0.45,"asset":null},"button":{"enabled":true,"label":"Keep this memory","action":"copy"}}'::jsonb,
  now() + interval '1 day'
from public.templates t
join public.template_versions tv on tv.template_id = t.id and tv.version_number = 1
where t.slug = 'birthday-bloom';

insert into public.project_assets (id, project_id, uploaded_by, bucket_id, storage_path, media_type, byte_size)
values (
  '90000000-0000-4000-8000-000000000610',
  '50000000-0000-4000-8000-000000000610',
  '10000000-0000-4000-8000-000000000610',
  'project-assets',
  '10000000-0000-4000-8000-000000000610/50000000-0000-4000-8000-000000000610/memory.png',
  'image/png', 8
);

insert into public.orders (id, user_id, project_id, plan_id, provider_order_id, amount_paise, currency, duration_seconds, status)
values ('40000000-0000-4000-8000-000000000610', '10000000-0000-4000-8000-000000000610', '50000000-0000-4000-8000-000000000610', '1_day', 'order_phase6_verification', 29900, 'INR', 86400, 'paid');
insert into public.payments (id, order_id, user_id, provider_payment_id, amount_paise, currency, status, signature_verified_at, captured_at)
values ('90000000-0000-4000-8000-000000000611', '40000000-0000-4000-8000-000000000610', '10000000-0000-4000-8000-000000000610', 'pay_phase6_verification', 29900, 'INR', 'captured', now(), now());
insert into public.access_entitlements (id, project_id, user_id, payment_id, order_id, plan_id, amount_paise, currency, payment_status, starts_at, expires_at, status)
values ('90000000-0000-4000-8000-000000000612', '50000000-0000-4000-8000-000000000610', '10000000-0000-4000-8000-000000000610', '90000000-0000-4000-8000-000000000611', '40000000-0000-4000-8000-000000000610', '1_day', 29900, 'INR', 'captured', now() - interval '1 hour', now() + interval '1 day', 'active');

set local role service_role;
select public.publish_project_snapshot(
  '50000000-0000-4000-8000-000000000610',
  '10000000-0000-4000-8000-000000000610',
  'Phase 6 published snapshot',
  (select content from public.user_projects where id = '50000000-0000-4000-8000-000000000610'),
  (select settings from public.user_projects where id = '50000000-0000-4000-8000-000000000610'),
  'phase6publicslug12345'
);

do $$
declare
  v_public jsonb;
  v_overview jsonb;
begin
  if not exists (select 1 from public.published_sites where slug = 'phase6publicslug12345' and status = 'active' and snapshot->>'title' = 'Phase 6 published snapshot') then
    raise exception 'Phase 6 publish did not create an active snapshot';
  end if;
  if not exists (select 1 from public.project_versions where project_id = '50000000-0000-4000-8000-000000000610' and status = 'published' and title = 'Phase 6 published snapshot') then
    raise exception 'Phase 6 publish did not create a published version';
  end if;
  select public.get_public_site_snapshot('phase6publicslug12345') into v_public;
  if v_public is null or v_public->>'slug' <> 'phase6publicslug12345' then
    raise exception 'Phase 6 public snapshot reader did not return the approved snapshot';
  end if;
  if public.get_public_site_snapshot('unknownphase6slug12345') is not null then
    raise exception 'unknown slug returned a snapshot';
  end if;
  select public.list_my_websites('10000000-0000-4000-8000-000000000610') into v_overview;
  if v_overview is null or jsonb_array_length(v_overview) <> 1 or not coalesce((v_overview->0->>'canEdit')::boolean, false) then
    raise exception 'owner overview did not return the expected metadata';
  end if;
  if v_overview->0 ? 'content' or v_overview->0 ? 'settings' or v_overview->0 ? 'owner_id' then
    raise exception 'owner overview exposed private draft fields';
  end if;
end $$;

-- Denormalized project/site timestamps are lifecycle metadata, not an
-- authorization override. Current entitlement rows must keep both the public
-- snapshot and owner metadata usable even when those caches are stale.
update public.user_projects set access_expires_at = now() - interval '1 day'
where id = '50000000-0000-4000-8000-000000000610';
update public.published_sites set published_at = now() - interval '2 days', access_expires_at = now() - interval '1 day'
where slug = 'phase6publicslug12345';
do $$
declare
  v_public jsonb;
  v_overview jsonb;
begin
  select public.get_public_site_snapshot('phase6publicslug12345') into v_public;
  if v_public is null then
    raise exception 'stale site metadata overrode a current entitlement';
  end if;
  select public.list_my_websites('10000000-0000-4000-8000-000000000610') into v_overview;
  if v_overview is null or jsonb_array_length(v_overview) <> 1
    or not coalesce((v_overview->0->>'canEdit')::boolean, false) then
    raise exception 'owner overview did not preserve current editing access';
  end if;
  if (v_overview->0->>'accessExpiresAt')::timestamptz <= now()
    or (v_overview->0->>'publicationExpiresAt')::timestamptz <= now() then
    raise exception 'owner overview returned stale access timestamps';
  end if;
end $$;

-- The exact linked project version must also remain published. A draft or
-- tampered version cannot become a public snapshot merely because its JSON
-- happens to match the publication snapshot.
update public.user_projects set access_expires_at = now() + interval '1 day'
where id = '50000000-0000-4000-8000-000000000610';
update public.published_sites set access_expires_at = now() + interval '1 day'
where slug = 'phase6publicslug12345';
update public.project_versions set status = 'draft'
where id = (select project_version_id from public.published_sites where slug = 'phase6publicslug12345');
do $$ begin
  if public.get_public_site_snapshot('phase6publicslug12345') is not null then
    raise exception 'non-published project version remained publicly readable';
  end if;
end $$;
update public.project_versions set status = 'published'
where id = (select project_version_id from public.published_sites where slug = 'phase6publicslug12345');

-- A different authenticated user cannot use the owner's project or entitlement.
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000611', true);
do $$
begin
  if public.has_active_entitlement('50000000-0000-4000-8000-000000000610') then
    raise exception 'cross-user editor access was allowed';
  end if;
end $$;

-- The owner cannot delete bytes still referenced by the active publication.
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000610', true);
do $$
begin
  begin
    perform public.delete_project_asset('50000000-0000-4000-8000-000000000610', '90000000-0000-4000-8000-000000000610');
    raise exception 'published media deletion was allowed';
  exception when raise_exception then
    if SQLERRM <> 'Asset is used by the published website; publish a revision without it first' then raise; end if;
  end;
end $$;

-- Request-time expiry denies both public reads and a new publish, even before
-- the lifecycle worker runs.
reset role;
set local role service_role;
update public.access_entitlements set expires_at = now() - interval '1 second'
where id = '90000000-0000-4000-8000-000000000612';
update public.published_sites set published_at = now() - interval '2 days', access_expires_at = now() - interval '1 day'
where slug = 'phase6publicslug12345';
do $$
begin
  if public.get_public_site_snapshot('phase6publicslug12345') is not null then
    raise exception 'expired snapshot remained publicly readable';
  end if;
  begin
    perform public.publish_project_snapshot(
      '50000000-0000-4000-8000-000000000610', '10000000-0000-4000-8000-000000000610', 'Should not publish',
      (select content from public.user_projects where id = '50000000-0000-4000-8000-000000000610'),
      (select settings from public.user_projects where id = '50000000-0000-4000-8000-000000000610'),
      'phase6publicslug12345'
    );
    raise exception 'expired entitlement allowed publishing';
  exception when raise_exception then
    if SQLERRM <> 'Active editing access required' then raise; end if;
  end;
end $$;

-- Restore access, then verify that a deleted publication is never resurrected
-- by an older disabled row or by a new publish attempt.
update public.access_entitlements set starts_at = now() - interval '1 hour', expires_at = now() + interval '1 day'
where id = '90000000-0000-4000-8000-000000000612';
update public.published_sites set status = 'deleted', published_at = now() - interval '1 hour', access_expires_at = now() + interval '1 day'
where slug = 'phase6publicslug12345';
do $$
begin
  if public.get_public_site_snapshot('phase6publicslug12345') is not null then
    raise exception 'deleted snapshot remained publicly readable';
  end if;
  begin
    perform public.publish_project_snapshot(
      '50000000-0000-4000-8000-000000000610', '10000000-0000-4000-8000-000000000610', 'Should not resurrect',
      (select content from public.user_projects where id = '50000000-0000-4000-8000-000000000610'),
      (select settings from public.user_projects where id = '50000000-0000-4000-8000-000000000610'),
      'phase6publicslug12345'
    );
    raise exception 'deleted publication was resurrected';
  exception when raise_exception then
    if SQLERRM <> 'Project not found' then raise; end if;
  end;
end $$;

reset role;
rollback;
select 'phase6_publishing_verification_passed' as result;
