begin;

insert into auth.users (id, instance_id, aud, role, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
values ('10000000-0000-4000-8000-000000000940', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', now(), now(), $json${"provider":"email","providers":["email"]}$json$, $json${}$json$);

insert into public.user_projects (id, owner_id, template_id, template_version_id, title, content, settings)
select '50000000-0000-4000-8000-000000000940', '10000000-0000-4000-8000-000000000940', t.id, tv.id,
  'Phase 5 multiple windows',
  $json${"recipient":"Phase 5","message":"A test message","wish":"A test wish"}$json$,
  $json${"theme":"blush","layout":"card","accent":"#a43f58","font":"display","images":[],"sections":[{"id":"section-1","label":"Recipient","fieldKey":"recipient","enabled":true},{"id":"section-2","label":"Birthday message","fieldKey":"message","enabled":true},{"id":"section-3","label":"Hidden wish","fieldKey":"wish","enabled":true}],"effects":{"entrance":"fade","floatingHearts":false,"confetti":false,"scrollReveal":true,"pageTransition":"fade"},"audio":{"enabled":false,"volume":0.45,"asset":null},"button":{"enabled":true,"label":"Keep this memory","action":"copy"}}$json$
from public.templates t join public.template_versions tv on tv.template_id=t.id and tv.version_number=1
where t.slug='birthday-bloom';

insert into public.orders (id, user_id, project_id, plan_id, provider_order_id, amount_paise, currency, duration_seconds, status, paid_at)
values
  ('40000000-0000-4000-8000-000000000940', '10000000-0000-4000-8000-000000000940', '50000000-0000-4000-8000-000000000940', '1_day', 'order_phase5_multi_short', 29900, 'INR', 86400, 'paid', now()),
  ('40000000-0000-4000-8000-000000000941', '10000000-0000-4000-8000-000000000940', '50000000-0000-4000-8000-000000000940', '7_days', 'order_phase5_multi_long', 49900, 'INR', 604800, 'paid', now());
insert into public.payments (id, order_id, user_id, provider_payment_id, amount_paise, currency, status, signature_verified_at, captured_at)
values
  ('90000000-0000-4000-8000-000000000940', '40000000-0000-4000-8000-000000000940', '10000000-0000-4000-8000-000000000940', 'pay_phase5_multi_short', 29900, 'INR', 'captured', now(), now()),
  ('90000000-0000-4000-8000-000000000941', '40000000-0000-4000-8000-000000000941', '10000000-0000-4000-8000-000000000940', 'pay_phase5_multi_long', 49900, 'INR', 'captured', now(), now());
insert into public.access_entitlements (id, project_id, user_id, payment_id, order_id, plan_id, amount_paise, currency, payment_status, starts_at, expires_at, status)
values
  ('90000000-0000-4000-8000-000000000950', '50000000-0000-4000-8000-000000000940', '10000000-0000-4000-8000-000000000940', '90000000-0000-4000-8000-000000000940', '40000000-0000-4000-8000-000000000940', '1_day', 29900, 'INR', 'captured', now()-interval '1 hour', now()+interval '1 hour', 'active'),
  ('90000000-0000-4000-8000-000000000951', '50000000-0000-4000-8000-000000000940', '10000000-0000-4000-8000-000000000940', '90000000-0000-4000-8000-000000000941', '40000000-0000-4000-8000-000000000941', '7_days', 49900, 'INR', 'captured', now()-interval '1 hour', now()+interval '1 day', 'active');

set local role service_role;
select public.publish_project_snapshot(
  '50000000-0000-4000-8000-000000000940', '10000000-0000-4000-8000-000000000940', 'Multiple windows published',
  $json${"recipient":"Phase 5","message":"Published message","wish":"A test wish"}$json$,
  $json${"theme":"blush","layout":"card","accent":"#a43f58","font":"display","images":[],"sections":[{"id":"section-1","label":"Recipient","fieldKey":"recipient","enabled":true},{"id":"section-2","label":"Birthday message","fieldKey":"message","enabled":true},{"id":"section-3","label":"Hidden wish","fieldKey":"wish","enabled":true}],"effects":{"entrance":"fade","floatingHearts":false,"confetti":false,"scrollReveal":true,"pageTransition":"fade"},"audio":{"enabled":false,"volume":0.45,"asset":null},"button":{"enabled":true,"label":"Keep this memory","action":"copy"}}$json$,
  'phase5multislug12345'
);

-- The short window expires, but the longer captured window must keep access.
update public.access_entitlements set starts_at=now()-interval '2 hours', expires_at=now()-interval '1 second'
where id='90000000-0000-4000-8000-000000000950';
do $$
declare v_result boolean;
begin
  select public.expire_project_if_due('50000000-0000-4000-8000-000000000940') into v_result;
  if v_result then raise exception 'project expired while a later entitlement remained active'; end if;
  if not exists (select 1 from public.user_projects where id='50000000-0000-4000-8000-000000000940' and status<>'expired') then
    raise exception 'short expiry incorrectly expired project';
  end if;
  if not exists (select 1 from public.access_entitlements where id='90000000-0000-4000-8000-000000000950' and status='expired') then
    raise exception 'short entitlement was not expired';
  end if;
  if not exists (select 1 from public.access_entitlements where id='90000000-0000-4000-8000-000000000951' and status='active') then
    raise exception 'long entitlement was incorrectly expired';
  end if;
  if not exists (select 1 from public.published_sites where slug='phase5multislug12345' and status='active') then
    raise exception 'short expiry disabled the still-valid public site';
  end if;
  if public.get_public_site_snapshot('phase5multislug12345') is null then
    raise exception 'public snapshot disappeared while long entitlement remained active';
  end if;
end $$;

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000940', true);
do $$ begin if not public.has_active_entitlement('50000000-0000-4000-8000-000000000940') then raise exception 'long window did not preserve editor access'; end if; end $$;

reset role;
set local role service_role;
update public.access_entitlements set starts_at=now()-interval '2 days', expires_at=now()-interval '1 second'
where id='90000000-0000-4000-8000-000000000951';
do $$
declare v_result boolean;
begin
  select public.expire_project_if_due('50000000-0000-4000-8000-000000000940') into v_result;
  if not v_result then raise exception 'final expiry did not expire project'; end if;
  if not exists (select 1 from public.user_projects where id='50000000-0000-4000-8000-000000000940' and status='expired') then
    raise exception 'final expiry left project active';
  end if;
  if exists (select 1 from public.access_entitlements where project_id='50000000-0000-4000-8000-000000000940' and status='active') then
    raise exception 'final expiry left an active entitlement';
  end if;
  if not exists (select 1 from public.published_sites where slug='phase5multislug12345' and status='disabled') then
    raise exception 'final expiry did not disable public site';
  end if;
  if public.get_public_site_snapshot('phase5multislug12345') is not null then
    raise exception 'expired public snapshot remained readable';
  end if;
  if not exists (select 1 from public.deletion_jobs where project_id='50000000-0000-4000-8000-000000000940' and reason='expiry' and status='pending') then
    raise exception 'final expiry did not queue deletion';
  end if;
end $$;

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000940', true);
do $$ begin if public.has_active_entitlement('50000000-0000-4000-8000-000000000940') then raise exception 'final expiry retained editor access'; end if; end $$;

reset role;
rollback;
select 'phase5_multi_entitlement_verification_passed' as result;
