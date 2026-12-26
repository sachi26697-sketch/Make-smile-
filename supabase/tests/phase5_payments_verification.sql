begin;

insert into auth.users (id, instance_id, aud, role, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
values ('10000000-0000-4000-8000-000000000910', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', now(), now(), $json${"provider":"email","providers":["email"]}$json$, $json${}$json$);

insert into public.user_projects (id, owner_id, template_id, template_version_id, title, content, settings)
select '50000000-0000-4000-8000-000000000910', '10000000-0000-4000-8000-000000000910', t.id, tv.id,
  'Phase 5 payment verification',
  $json${"recipient":"Phase 5","message":"A test message","wish":"A test wish"}$json$,
  $json${"theme":"blush","layout":"card","accent":"#a43f58","font":"display","images":[],"sections":[{"id":"section-1","label":"Recipient","fieldKey":"recipient","enabled":true},{"id":"section-2","label":"Birthday message","fieldKey":"message","enabled":true},{"id":"section-3","label":"Hidden wish","fieldKey":"wish","enabled":true}],"effects":{"entrance":"fade","floatingHearts":false,"confetti":false,"scrollReveal":true,"pageTransition":"fade"},"audio":{"enabled":false,"volume":0.45,"asset":null},"button":{"enabled":true,"label":"Keep this memory","action":"copy"}}$json$
from public.templates t join public.template_versions tv on tv.template_id=t.id and tv.version_number=1
where t.slug='birthday-bloom';

insert into public.orders (id, user_id, project_id, plan_id, provider_order_id, amount_paise, currency, duration_seconds, status)
values
  ('40000000-0000-4000-8000-000000000910', '10000000-0000-4000-8000-000000000910', '50000000-0000-4000-8000-000000000910', '1_day', 'order_phase5_1', 29900, 'INR', 86400, 'pending'),
  ('40000000-0000-4000-8000-000000000911', '10000000-0000-4000-8000-000000000910', '50000000-0000-4000-8000-000000000910', '1_day', 'order_phase5_2', 29900, 'INR', 86400, 'pending'),
  ('40000000-0000-4000-8000-000000000912', '10000000-0000-4000-8000-000000000910', '50000000-0000-4000-8000-000000000910', '1_day', 'order_phase5_3', 29900, 'INR', 86400, 'pending');

set local role service_role;

 do $$
 declare v_result jsonb;
 begin
  select public.process_razorpay_payment('evt_phase5_captured', 'payment.captured', 'pay_phase5_captured', 'order_phase5_1', 'captured', 29900, 'INR', now()) into v_result;
  if not coalesce((v_result->>'ok')::boolean, false) or not coalesce((v_result->>'accessGranted')::boolean, false) then
   raise exception 'captured payment did not grant access: %', v_result;
  end if;
 end $$;

 do $$
 declare v_result jsonb;
 begin
  select public.process_razorpay_payment('evt_phase5_captured', 'payment.captured', 'pay_phase5_captured', 'order_phase5_1', 'captured', 29900, 'INR', now()) into v_result;
  if not coalesce((v_result->>'duplicate')::boolean, false) then raise exception 'duplicate event was not idempotent'; end if;
  select public.process_razorpay_payment('evt_phase5_duplicate_payment', 'payment.captured', 'pay_phase5_captured', 'order_phase5_1', 'captured', 29900, 'INR', now()) into v_result;
  if not coalesce((v_result->>'accessGranted')::boolean, false) then raise exception 'duplicate payment lost access'; end if;
 end $$;

 do $$
 begin
  if (select count(*) from public.access_entitlements where project_id='50000000-0000-4000-8000-000000000910') <> 1 then
   raise exception 'duplicate entitlement was created';
  end if;
  if not exists (select 1 from public.orders where provider_order_id='order_phase5_1' and status='paid') then
   raise exception 'captured order was not paid';
  end if;
  if not exists (select 1 from public.payments where provider_payment_id='pay_phase5_captured' and status='captured') then
   raise exception 'captured payment was not recorded';
  end if;
 end $$;

 -- A delayed failure must not downgrade an already captured payment or order.
 select public.process_razorpay_payment('evt_phase5_late_failed', 'payment.failed', 'pay_phase5_captured', 'order_phase5_1', 'failed', 29900, 'INR', null);

 do $$
 begin
  if not exists (select 1 from public.payments where provider_payment_id='pay_phase5_captured' and status='captured') then
   raise exception 'delayed failure downgraded captured payment';
  end if;
  if not exists (select 1 from public.orders where provider_order_id='order_phase5_1' and status='paid') then
   raise exception 'delayed failure downgraded paid order';
  end if;
  if exists (select 1 from public.notifications where project_id='50000000-0000-4000-8000-000000000910' and type='payment_failed') then
   raise exception 'delayed failure emitted a misleading failure notification';
  end if;
 end $$;

 -- Failed checkout creates audit state but never an entitlement.
 select public.process_razorpay_payment('evt_phase5_failed', 'payment.failed', 'pay_phase5_failed', 'order_phase5_2', 'failed', 29900, 'INR', null);
 do $$
 begin
  if not exists (select 1 from public.orders where provider_order_id='order_phase5_2' and status='failed') then
   raise exception 'failed order was not recorded';
  end if;
  if exists (select 1 from public.access_entitlements e join public.orders o on o.id=e.order_id where o.provider_order_id='order_phase5_2') then
   raise exception 'failed payment granted access';
  end if;
 end $$;

 -- A provider amount mismatch is rejected and its event remains retryable/failed.
 select public.process_razorpay_payment('evt_phase5_mismatch', 'payment.captured', 'pay_phase5_mismatch', 'order_phase5_3', 'captured', 1, 'INR', now());
 do $$
 begin
  if not exists (select 1 from public.razorpay_webhook_events where id='evt_phase5_mismatch' and processing_status='failed') then
   raise exception 'amount mismatch was not recorded as failed';
  end if;
  if exists (select 1 from public.payments where provider_payment_id='pay_phase5_mismatch') then
   raise exception 'amount mismatch created a payment';
  end if;
  if not exists (select 1 from public.orders where provider_order_id='order_phase5_3' and status='pending') then
   raise exception 'amount mismatch changed order state';
  end if;
 end $$;

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000910', true);
do $$
begin
  begin
    perform public.process_razorpay_payment('evt_phase5_unauthorized', 'payment.captured', 'pay_phase5_unauthorized', 'order_phase5_1', 'captured', 29900, 'INR', now());
    raise exception 'authenticated role executed privileged payment function';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;
rollback;
select 'phase5_payments_verification_passed' as result;
