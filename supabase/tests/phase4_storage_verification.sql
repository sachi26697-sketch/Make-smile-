begin;

-- Temporary identities and rows only. The whole script rolls back.
insert into auth.users (id, instance_id, aud, role, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
values
  ('10000000-0000-4000-8000-000000000901', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', now(), now(), $json${"provider":"email","providers":["email"]}$json$, $json${}$json$),
  ('10000000-0000-4000-8000-000000000902', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', now(), now(), $json${"provider":"email","providers":["email"]}$json$, $json${}$json$);

insert into public.user_projects (id, owner_id, template_id, template_version_id, title, content, settings)
select
  '50000000-0000-4000-8000-000000000901',
  '10000000-0000-4000-8000-000000000901',
  t.id,
  tv.id,
  'Phase 4 storage verification',
  $json${"recipient":"Phase 4","message":"A test message","wish":"A test wish"}$json$,
  $json${"theme":"blush","layout":"card","accent":"#a43f58","font":"display","images":[],"sections":[{"id":"section-1","label":"Recipient","fieldKey":"recipient","enabled":true},{"id":"section-2","label":"Birthday message","fieldKey":"message","enabled":true},{"id":"section-3","label":"Hidden wish","fieldKey":"wish","enabled":true}],"effects":{"entrance":"fade","floatingHearts":false,"confetti":false,"scrollReveal":true,"pageTransition":"fade"},"audio":{"enabled":false,"volume":0.45,"asset":null},"button":{"enabled":true,"label":"Keep this memory","action":"copy"}}$json$
from public.templates t
join public.template_versions tv on tv.template_id = t.id and tv.version_number = 1
where t.slug = 'birthday-bloom';

insert into public.orders (id, user_id, project_id, plan_id, provider_order_id, amount_paise, currency, duration_seconds, status, paid_at)
values (
  '40000000-0000-4000-8000-000000000901',
  '10000000-0000-4000-8000-000000000901',
  '50000000-0000-4000-8000-000000000901',
  '1_day', 'order_phase4_storage', 29900, 'INR', 86400, 'paid', now()
);
insert into public.payments (id, order_id, user_id, provider_payment_id, amount_paise, currency, status, signature_verified_at, captured_at)
values (
  '90000000-0000-4000-8000-000000000901',
  '40000000-0000-4000-8000-000000000901',
  '10000000-0000-4000-8000-000000000901',
  'pay_phase4_storage', 29900, 'INR', 'captured', now(), now()
);
insert into public.access_entitlements (project_id, user_id, payment_id, order_id, plan_id, amount_paise, currency, payment_status, starts_at, expires_at, status)
values (
  '50000000-0000-4000-8000-000000000901',
  '10000000-0000-4000-8000-000000000901',
  '90000000-0000-4000-8000-000000000901',
  '40000000-0000-4000-8000-000000000901',
  '1_day', 29900, 'INR', 'captured', now() - interval '1 hour', now() + interval '1 day', 'active'
);

insert into storage.objects (bucket_id, name, owner_id, metadata)
values (
  'project-assets',
  '10000000-0000-4000-8000-000000000901/50000000-0000-4000-8000-000000000901/existing.png',
  '10000000-0000-4000-8000-000000000901',
  $json${"mimetype":"image/png","size":8}$json$
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000901', true);

do $$
declare
  v_asset_id uuid;
  v_count integer;
begin
  if not public.can_access_project_asset('10000000-0000-4000-8000-000000000901/50000000-0000-4000-8000-000000000901/existing.png') then
    raise exception 'active owner could not access private asset';
  end if;
  if public.can_access_project_asset('10000000-0000-4000-8000-000000000902/50000000-0000-4000-8000-000000000901/existing.png') then
    raise exception 'cross-user asset access was allowed';
  end if;

  begin
    perform public.register_project_asset(
      '50000000-0000-4000-8000-000000000901',
      '10000000-0000-4000-8000-000000000901/50000000-0000-4000-8000-000000000901/missing.png',
      'image/png', 8
    );
    raise exception 'missing object registration was allowed';
  exception when raise_exception then
    if SQLERRM <> 'Uploaded object not found' then raise; end if;
  end;

  select public.register_project_asset(
    '50000000-0000-4000-8000-000000000901',
    '10000000-0000-4000-8000-000000000901/50000000-0000-4000-8000-000000000901/existing.png',
    'image/png', 8
  ) into v_asset_id;
  if v_asset_id is null then raise exception 'existing object registration failed'; end if;

  select count(*) into v_count from storage.objects
  where name = '10000000-0000-4000-8000-000000000901/50000000-0000-4000-8000-000000000901/existing.png';
  if v_count <> 1 then raise exception 'active owner Storage read failed'; end if;
end $$;

reset role;
update public.access_entitlements
set expires_at = now() - interval '1 second', status = 'expired'
where project_id = '50000000-0000-4000-8000-000000000901';

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000901', true);

do $$
declare v_count integer;
begin
  if public.can_access_project_asset('10000000-0000-4000-8000-000000000901/50000000-0000-4000-8000-000000000901/existing.png') then
    raise exception 'expired entitlement retained asset access';
  end if;
  select count(*) into v_count from storage.objects
  where name = '10000000-0000-4000-8000-000000000901/50000000-0000-4000-8000-000000000901/existing.png';
  if v_count <> 0 then raise exception 'expired entitlement exposed Storage object'; end if;
end $$;

reset role;
rollback;
select 'phase4_storage_verification_passed' as result;
