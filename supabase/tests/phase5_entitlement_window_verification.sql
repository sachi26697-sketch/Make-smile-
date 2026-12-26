begin;

insert into auth.users (id, instance_id, aud, role, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
values ('10000000-0000-4000-8000-000000000980', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', now(), now(), $json${"provider":"email","providers":["email"]}$json$, $json${}$json$);

insert into public.user_projects (id, owner_id, template_id, template_version_id, title, content, settings, access_expires_at)
select '50000000-0000-4000-8000-000000000980', '10000000-0000-4000-8000-000000000980', t.id, tv.id,
  'Entitlement window verification',
  $json${"recipient":"Phase 5","message":"A test message","wish":"A test wish"}$json$,
  $json${"theme":"blush","layout":"card","accent":"#a43f58","font":"display","images":[],"sections":[{"id":"section-1","label":"Recipient","fieldKey":"recipient","enabled":true},{"id":"section-2","label":"Birthday message","fieldKey":"message","enabled":true},{"id":"section-3","label":"Hidden wish","fieldKey":"wish","enabled":true}],"effects":{"entrance":"fade","floatingHearts":false,"confetti":false,"scrollReveal":true,"pageTransition":"fade"},"audio":{"enabled":false,"volume":0.45,"asset":null},"button":{"enabled":true,"label":"Keep this memory","action":"copy"}}$json$,
  now() + interval '1 hour'
from public.templates t
join public.template_versions tv on tv.template_id = t.id and tv.version_number = 1
where t.slug = 'birthday-bloom';

insert into public.orders (id, user_id, project_id, plan_id, provider_order_id, amount_paise, currency, duration_seconds, status)
values
  ('40000000-0000-4000-8000-000000000980', '10000000-0000-4000-8000-000000000980', '50000000-0000-4000-8000-000000000980', '1_day', 'order_phase5_window_short', 29900, 'INR', 86400, 'paid'),
  ('40000000-0000-4000-8000-000000000981', '10000000-0000-4000-8000-000000000980', '50000000-0000-4000-8000-000000000980', '1_month', 'order_phase5_window_extension', 99900, 'INR', 2592000, 'pending');
insert into public.payments (id, order_id, user_id, provider_payment_id, amount_paise, currency, status, signature_verified_at, captured_at)
values ('90000000-0000-4000-8000-000000000980', '40000000-0000-4000-8000-000000000980', '10000000-0000-4000-8000-000000000980', 'pay_phase5_window_short', 29900, 'INR', 'captured', now(), now());
insert into public.access_entitlements (id, project_id, user_id, payment_id, order_id, plan_id, amount_paise, currency, payment_status, starts_at, expires_at, status)
values ('90000000-0000-4000-8000-000000000980', '50000000-0000-4000-8000-000000000980', '10000000-0000-4000-8000-000000000980', '90000000-0000-4000-8000-000000000980', '40000000-0000-4000-8000-000000000980', '1_day', 29900, 'INR', 'captured', now() - interval '1 hour', now() + interval '1 hour', 'active');

set local role service_role;
select public.publish_project_snapshot(
  '50000000-0000-4000-8000-000000000980', '10000000-0000-4000-8000-000000000980', 'Window test published',
  (select content from public.user_projects where id = '50000000-0000-4000-8000-000000000980'),
  (select settings from public.user_projects where id = '50000000-0000-4000-8000-000000000980'),
  'phase5windowslug12345'
);

-- A genuine second captured payment creates a new window and extends the
-- denormalized project/publication expiry rather than reusing the first one.
do $$
declare v_result jsonb;
begin
  select public.process_razorpay_payment('evt_phase5_window_extension', 'payment.captured', 'pay_phase5_window_extension', 'order_phase5_window_extension', 'captured', 99900, 'INR', now()) into v_result;
  if not coalesce((v_result->>'ok')::boolean, false) or not coalesce((v_result->>'accessGranted')::boolean, false) then
    raise exception 'extension payment did not grant access: %', v_result;
  end if;
  if not exists (
    select 1 from public.access_entitlements e join public.orders o on o.id = e.order_id
    where o.provider_order_id = 'order_phase5_window_extension' and e.status = 'active'
  ) then raise exception 'extension entitlement was not created'; end if;
  if (select access_expires_at from public.published_sites where slug = 'phase5windowslug12345')
    < (select max(expires_at) from public.access_entitlements where project_id = '50000000-0000-4000-8000-000000000980') then
    raise exception 'publication expiry was not extended';
  end if;
end $$;

-- The short window expires, but the longer captured window keeps both editor
-- and public access alive and refreshes the publication metadata.
update public.access_entitlements set starts_at = now() - interval '2 hours', expires_at = now() - interval '1 second'
where id = '90000000-0000-4000-8000-000000000980';
do $$
begin
  if public.expire_project_if_due('50000000-0000-4000-8000-000000000980') then
    raise exception 'project expired while extension remained active';
  end if;
  if not exists (select 1 from public.user_projects where id = '50000000-0000-4000-8000-000000000980' and status <> 'expired') then
    raise exception 'short expiry incorrectly expired project';
  end if;
  if public.get_public_site_snapshot('phase5windowslug12345') is null then
    raise exception 'public snapshot disappeared while extension remained active';
  end if;
end $$;

-- A stale denormalized site timestamp must not override a current entitlement.
update public.published_sites set published_at = now() - interval '2 days', access_expires_at = now() - interval '1 day'
where slug = 'phase5windowslug12345';
do $$ begin
  if public.get_public_site_snapshot('phase5windowslug12345') is null then
    raise exception 'stale site metadata overrode current entitlement';
  end if;
end $$;

-- A future-start window is not usable yet, including for publishing. Restoring
-- the start time makes the same window usable again without duplicating it.
update public.access_entitlements set starts_at = now() + interval '1 hour', expires_at = now() + interval '2 days'
where order_id = '40000000-0000-4000-8000-000000000981';
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000980', true);
do $$ begin
  if public.has_active_entitlement('50000000-0000-4000-8000-000000000980') then
    raise exception 'future-start entitlement granted editor access';
  end if;
end $$;
reset role;
set local role service_role;
do $$ begin
  if public.get_public_site_snapshot('phase5windowslug12345') is not null then
    raise exception 'future-start entitlement granted public access';
  end if;
  begin
    perform public.publish_project_snapshot(
      '50000000-0000-4000-8000-000000000980', '10000000-0000-4000-8000-000000000980', 'Should not publish',
      (select content from public.user_projects where id = '50000000-0000-4000-8000-000000000980'),
      (select settings from public.user_projects where id = '50000000-0000-4000-8000-000000000980'),
      'phase5windowslug12345'
    );
    raise exception 'future-start entitlement allowed publishing';
  exception when raise_exception then
    if SQLERRM <> 'Active editing access required' then raise; end if;
  end;
end $$;

update public.access_entitlements set starts_at = now() - interval '1 hour', expires_at = now() + interval '2 days'
where order_id = '40000000-0000-4000-8000-000000000981';
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000980', true);
do $$ begin
  if not public.has_active_entitlement('50000000-0000-4000-8000-000000000980') then
    raise exception 'current entitlement did not restore editor access';
  end if;
end $$;
reset role;
set local role service_role;
do $$ begin
  if public.get_public_site_snapshot('phase5windowslug12345') is null then
    raise exception 'current entitlement did not restore public access';
  end if;
end $$;

-- Final expiry disables the site immediately and queues one durable job.
update public.access_entitlements set starts_at = now() - interval '3 days', expires_at = now() - interval '1 second'
where order_id = '40000000-0000-4000-8000-000000000981';
do $$
begin
  if not public.expire_project_if_due('50000000-0000-4000-8000-000000000980') then
    raise exception 'final expiry did not expire project';
  end if;
  if not exists (select 1 from public.user_projects where id = '50000000-0000-4000-8000-000000000980' and status = 'expired') then
    raise exception 'final expiry left project active';
  end if;
  if not exists (select 1 from public.published_sites where slug = 'phase5windowslug12345' and status = 'disabled') then
    raise exception 'final expiry did not disable site';
  end if;
  if public.get_public_site_snapshot('phase5windowslug12345') is not null then
    raise exception 'expired public snapshot remained readable';
  end if;
  if (select count(*) from public.deletion_jobs where project_id = '50000000-0000-4000-8000-000000000980' and reason = 'expiry' and status = 'pending') <> 1 then
    raise exception 'final expiry did not queue exactly one job';
  end if;
end $$;

reset role;
rollback;
select 'phase5_entitlement_window_verification_passed' as result;
