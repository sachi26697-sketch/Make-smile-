begin;

insert into auth.users (id, instance_id, aud, role, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
values ('10000000-0000-4000-8000-000000000901', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', now(), now(), $json${"provider":"email","providers":["email"]}$json$, $json${}$json$);

insert into public.user_projects (id, owner_id, template_id, template_version_id, title, content, settings)
select
  '50000000-0000-4000-8000-000000000901',
  '10000000-0000-4000-8000-000000000901',
  t.id,
  tv.id,
  'Original title',
  $json${"recipient":"Phase 4","message":"A test message","wish":"A test wish"}$json$,
  $json${"theme":"blush","layout":"card","accent":"#a43f58","font":"display","images":[],"sections":[{"id":"section-1","label":"Recipient","fieldKey":"recipient","enabled":true},{"id":"section-2","label":"Birthday message","fieldKey":"message","enabled":true},{"id":"section-3","label":"Hidden wish","fieldKey":"wish","enabled":true}],"effects":{"entrance":"fade","floatingHearts":false,"confetti":false,"scrollReveal":true,"pageTransition":"fade"},"audio":{"enabled":false,"volume":0.45,"asset":null},"button":{"enabled":true,"label":"Keep this memory","action":"copy"}}$json$
from public.templates t
join public.template_versions tv on tv.template_id = t.id and tv.version_number = 1
where t.slug = 'birthday-bloom';

insert into public.project_versions (id, project_id, version_number, template_version_id, title, content, settings, created_by)
select
  '60000000-0000-4000-8000-000000000901',
  p.id,
  1,
  p.template_version_id,
  p.title,
  p.content,
  p.settings,
  p.owner_id
from public.user_projects p where p.id = '50000000-0000-4000-8000-000000000901';

insert into public.orders (id, user_id, project_id, plan_id, provider_order_id, amount_paise, currency, duration_seconds, status, paid_at)
values ('40000000-0000-4000-8000-000000000901', '10000000-0000-4000-8000-000000000901', '50000000-0000-4000-8000-000000000901', '1_day', 'order_phase4_history', 29900, 'INR', 86400, 'paid', now());
insert into public.payments (id, order_id, user_id, provider_payment_id, amount_paise, currency, status, signature_verified_at, captured_at)
values ('90000000-0000-4000-8000-000000000901', '40000000-0000-4000-8000-000000000901', '10000000-0000-4000-8000-000000000901', 'pay_phase4_history', 29900, 'INR', 'captured', now(), now());
insert into public.access_entitlements (project_id, user_id, payment_id, order_id, plan_id, amount_paise, currency, payment_status, starts_at, expires_at, status)
values ('50000000-0000-4000-8000-000000000901', '10000000-0000-4000-8000-000000000901', '90000000-0000-4000-8000-000000000901', '40000000-0000-4000-8000-000000000901', '1_day', 29900, 'INR', 'captured', now() - interval '1 hour', now() + interval '1 day', 'active');

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000901', true);

select public.save_editor_project(
  '50000000-0000-4000-8000-000000000901',
  'Updated title',
  $json${"recipient":"Phase 4","message":"Updated message","wish":"A test wish"}$json$,
  $json${"theme":"blush","layout":"card","accent":"#a43f58","font":"display","images":[],"sections":[{"id":"section-1","label":"Recipient","fieldKey":"recipient","enabled":true},{"id":"section-2","label":"Birthday message","fieldKey":"message","enabled":true},{"id":"section-3","label":"Hidden wish","fieldKey":"wish","enabled":true}],"effects":{"entrance":"fade","floatingHearts":false,"confetti":false,"scrollReveal":true,"pageTransition":"fade"},"audio":{"enabled":false,"volume":0.45,"asset":null},"button":{"enabled":true,"label":"Keep this memory","action":"copy"}}$json$,
  true
);

reset role;
do $$
begin
  if not exists (select 1 from public.project_versions where project_id = '50000000-0000-4000-8000-000000000901' and version_number = 1 and title = 'Original title') then
    raise exception 'initial version title was not preserved';
  end if;
  if not exists (select 1 from public.project_versions where project_id = '50000000-0000-4000-8000-000000000901' and version_number = 2 and title = 'Updated title' and content ->> 'message' = 'Updated message') then
    raise exception 'manual version title/content was not snapshotted';
  end if;
end $$;

update public.user_projects set title = 'Current title' where id = '50000000-0000-4000-8000-000000000901';
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000901', true);

select public.restore_editor_version(
  '50000000-0000-4000-8000-000000000901',
  '60000000-0000-4000-8000-000000000901'
);

reset role;
do $$
begin
  if not exists (select 1 from public.user_projects where id = '50000000-0000-4000-8000-000000000901' and title = 'Original title' and content ->> 'message' = 'A test message') then
    raise exception 'restore did not recover the original title/content';
  end if;
  if not exists (select 1 from public.project_versions where project_id = '50000000-0000-4000-8000-000000000901' and version_number = 3 and title = 'Original title' and content ->> 'message' = 'A test message') then
    raise exception 'restore did not create a titled new version with the restored content';
  end if;
end $$;

reset role;
rollback;
select 'phase4_version_history_verification_passed' as result;
