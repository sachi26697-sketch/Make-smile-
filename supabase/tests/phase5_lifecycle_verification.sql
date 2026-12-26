begin;

insert into auth.users (id, instance_id, aud, role, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
values
  ('10000000-0000-4000-8000-000000000920', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', now(), now(), $json${"provider":"email","providers":["email"]}$json$, $json${}$json$),
  ('10000000-0000-4000-8000-000000000921', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', now(), now(), $json${"provider":"email","providers":["email"]}$json$, $json${}$json$),
  ('10000000-0000-4000-8000-000000000922', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', now(), now(), $json${"provider":"email","providers":["email"]}$json$, $json${}$json$);
insert into public.user_roles (user_id, role) values ('10000000-0000-4000-8000-000000000921', 'admin');

insert into public.user_projects (id, owner_id, template_id, template_version_id, title, content, settings, access_expires_at)
select v.id::uuid, '10000000-0000-4000-8000-000000000920', t.id, tv.id, v.title,
  $json${"recipient":"Phase 5","message":"A test message","wish":"A test wish"}$json$,
  $json${"theme":"blush","layout":"card","accent":"#a43f58","font":"display","images":[],"sections":[{"id":"section-1","label":"Recipient","fieldKey":"recipient","enabled":true},{"id":"section-2","label":"Birthday message","fieldKey":"message","enabled":true},{"id":"section-3","label":"Hidden wish","fieldKey":"wish","enabled":true}],"effects":{"entrance":"fade","floatingHearts":false,"confetti":false,"scrollReveal":true,"pageTransition":"fade"},"audio":{"enabled":false,"volume":0.45,"asset":null},"button":{"enabled":true,"label":"Keep this memory","action":"copy"}}$json$,
  case when v.id='50000000-0000-4000-8000-000000000930' then now()+interval '1 hour' else null end
from (values
  ('50000000-0000-4000-8000-000000000930', 'Lifecycle A'),
  ('50000000-0000-4000-8000-000000000931', 'Lifecycle B'),
  ('50000000-0000-4000-8000-000000000932', 'Lifecycle C')
) as v(id, title)
join public.templates t on t.slug='birthday-bloom'
join public.template_versions tv on tv.template_id=t.id and tv.version_number=1;

insert into public.orders (id, user_id, project_id, plan_id, provider_order_id, amount_paise, currency, duration_seconds, status, paid_at)
values ('40000000-0000-4000-8000-000000000940', '10000000-0000-4000-8000-000000000920', '50000000-0000-4000-8000-000000000930', '1_day', 'order_phase5_lifecycle_a', 29900, 'INR', 86400, 'paid', now());
insert into public.payments (id, order_id, user_id, provider_payment_id, amount_paise, currency, status, signature_verified_at, captured_at)
values ('90000000-0000-4000-8000-000000000950', '40000000-0000-4000-8000-000000000940', '10000000-0000-4000-8000-000000000920', 'pay_phase5_lifecycle_a', 29900, 'INR', 'captured', now(), now());
insert into public.access_entitlements (id, project_id, user_id, payment_id, order_id, plan_id, amount_paise, currency, payment_status, starts_at, expires_at, status)
values ('90000000-0000-4000-8000-000000000960', '50000000-0000-4000-8000-000000000930', '10000000-0000-4000-8000-000000000920', '90000000-0000-4000-8000-000000000950', '40000000-0000-4000-8000-000000000940', '1_day', 29900, 'INR', 'captured', now()-interval '1 hour', now()+interval '1 hour', 'active');

set local role service_role;
select public.publish_project_snapshot(
  '50000000-0000-4000-8000-000000000930', '10000000-0000-4000-8000-000000000920', 'Published phase 5',
  $json${"recipient":"Phase 5","message":"Published message","wish":"A test wish"}$json$,
  $json${"theme":"blush","layout":"card","accent":"#a43f58","font":"display","images":[],"sections":[{"id":"section-1","label":"Recipient","fieldKey":"recipient","enabled":true},{"id":"section-2","label":"Birthday message","fieldKey":"message","enabled":true},{"id":"section-3","label":"Hidden wish","fieldKey":"wish","enabled":true}],"effects":{"entrance":"fade","floatingHearts":false,"confetti":false,"scrollReveal":true,"pageTransition":"fade"},"audio":{"enabled":false,"volume":0.45,"asset":null},"button":{"enabled":true,"label":"Keep this memory","action":"copy"}}$json$,
  'phase5publicslug1234'
);

do $$
begin
  if not exists (select 1 from public.published_sites where slug='phase5publicslug1234' and status='active' and snapshot->>'title'='Published phase 5') then
   raise exception 'publish did not create an active immutable site';
  end if;
  if not exists (select 1 from public.project_versions where project_id='50000000-0000-4000-8000-000000000930' and status='published' and title='Published phase 5') then
   raise exception 'publish did not create a published version';
  end if;
end $$;

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000920', true);
do $$ begin if not public.has_active_entitlement('50000000-0000-4000-8000-000000000930') then raise exception 'active owner was locked before expiry'; end if; end $$;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000922', true);
do $$ begin if public.has_active_entitlement('50000000-0000-4000-8000-000000000930') then raise exception 'cross-user editor access was allowed'; end if; end $$;

reset role;
update public.access_entitlements set starts_at=now()-interval '2 hours', expires_at=now()-interval '1 second' where id='90000000-0000-4000-8000-000000000960';
update public.user_projects set access_expires_at=now()-interval '1 second' where id='50000000-0000-4000-8000-000000000930';
set local role service_role;
select public.expire_project_if_due('50000000-0000-4000-8000-000000000930');

do $$
begin
  if not exists (select 1 from public.user_projects where id='50000000-0000-4000-8000-000000000930' and status='expired') then raise exception 'expiry did not mark project expired'; end if;
  if exists (select 1 from public.access_entitlements where project_id='50000000-0000-4000-8000-000000000930' and status='active') then raise exception 'expiry left active entitlement'; end if;
  if not exists (select 1 from public.published_sites where slug='phase5publicslug1234' and status='disabled') then raise exception 'expiry did not disable public site'; end if;
  if not exists (select 1 from public.notifications where project_id='50000000-0000-4000-8000-000000000930' and type='access_expired') then raise exception 'expiry notification missing'; end if;
  if not exists (select 1 from public.deletion_jobs where project_id='50000000-0000-4000-8000-000000000930' and reason='expiry' and status='pending') then raise exception 'expiry deletion job missing'; end if;
end $$;

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000920', true);
do $$ begin if public.has_active_entitlement('50000000-0000-4000-8000-000000000930') then raise exception 'expired owner retained editor access'; end if; end $$;

reset role;
set local role service_role;
do $$
declare v_job uuid; v_result boolean;
begin
  select id into v_job from public.deletion_jobs where project_id='50000000-0000-4000-8000-000000000930' and reason='expiry';
  perform public.claim_deletion_job(v_job);
  begin
    perform public.finalize_project_deletion(v_job);
    raise exception 'row deletion ran before media cleanup completed';
  exception when raise_exception then
    if SQLERRM <> 'Media cleanup must finish before row deletion' then raise; end if;
  end;
  if not public.mark_deletion_rows(v_job) then raise exception 'could not mark media cleanup complete'; end if;
  select public.finalize_project_deletion(v_job) into v_result;
  if not v_result then raise exception 'deletion finalization failed'; end if;
  if exists (select 1 from public.user_projects where id='50000000-0000-4000-8000-000000000930') then raise exception 'project row was not deleted'; end if;
  if exists (select 1 from public.project_versions where project_id='50000000-0000-4000-8000-000000000930') then raise exception 'project versions were not deleted'; end if;
  if not exists (select 1 from public.deletion_jobs where id=v_job and status='completed') then raise exception 'deletion job was not completed'; end if;
  if not exists (select 1 from public.orders where provider_order_id='order_phase5_lifecycle_a') or not exists (select 1 from public.payments where provider_payment_id='pay_phase5_lifecycle_a') then raise exception 'payment audit records were deleted'; end if;
  select public.finalize_project_deletion(v_job) into v_result;
  if not v_result then raise exception 'repeated finalization was not idempotent'; end if;
  if (select count(*) from public.deletion_logs where deletion_job_id=v_job and action='project_deleted') <> 1 then raise exception 'deletion log was duplicated'; end if;
end $$;

-- Manual deletion and admin retry.
insert into public.deletion_jobs (id, project_id, user_id, reason, status, execute_after, last_error)
values ('90000000-0000-4000-8000-000000000970', '50000000-0000-4000-8000-000000000931', '10000000-0000-4000-8000-000000000920', 'manual', 'failed', now(), 'simulated storage failure');
select public.retry_deletion_job('90000000-0000-4000-8000-000000000970', '10000000-0000-4000-8000-000000000921');
do $$ begin if not exists (select 1 from public.deletion_jobs where id='90000000-0000-4000-8000-000000000970' and status='pending') then raise exception 'admin retry did not requeue job'; end if; end $$;
do $$
begin
  begin
    perform public.retry_deletion_job('90000000-0000-4000-8000-000000000970', '10000000-0000-4000-8000-000000000920');
    raise exception 'non-admin retry was allowed';
  exception when raise_exception then
    if SQLERRM <> 'Administrator access required' then raise; end if;
  end;
end $$;
select public.claim_deletion_job('90000000-0000-4000-8000-000000000970');
select public.mark_deletion_rows('90000000-0000-4000-8000-000000000970');
select public.finalize_project_deletion('90000000-0000-4000-8000-000000000970');

-- Account deletion queues every owned project and preserves the request for the server Auth step.
select public.queue_account_deletion('10000000-0000-4000-8000-000000000920');
do $$
begin
  if not exists (select 1 from public.account_deletion_requests where user_id='10000000-0000-4000-8000-000000000920' and status='requested') then raise exception 'account deletion request missing'; end if;
  if not exists (select 1 from public.user_projects where id='50000000-0000-4000-8000-000000000932' and status='deletion_pending') then raise exception 'account project was not queued'; end if;
  if not exists (select 1 from public.deletion_jobs where project_id='50000000-0000-4000-8000-000000000932' and reason='account_deletion' and status='pending') then raise exception 'account deletion job missing'; end if;
end $$;

reset role;
rollback;
select 'phase5_lifecycle_verification_passed' as result;
