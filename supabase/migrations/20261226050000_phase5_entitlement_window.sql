begin;

-- Enforce the complete entitlement window and keep denormalized public-site
-- expiry metadata synchronized when another captured payment extends access.

create or replace function public.has_active_entitlement(p_project_id uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select auth.uid() is not null and exists (
    select 1 from public.user_projects p join public.access_entitlements e on e.project_id = p.id and e.user_id = p.owner_id
    where p.id = p_project_id and p.owner_id = (select auth.uid()) and p.status not in ('expired', 'deletion_pending')
      and e.status = 'active' and e.starts_at <= now() and e.expires_at > now()
  );
$$;

create or replace function public.process_razorpay_payment(
  p_event_id text, p_event_type text, p_provider_payment_id text, p_provider_order_id text,
  p_status text, p_amount_paise bigint, p_currency text, p_captured_at timestamptz
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_order public.orders%rowtype;
  v_project public.user_projects%rowtype;
  v_payment_id uuid;
  v_payment_status text;
  v_entitlement_id uuid;
  v_entitlement_status text;
  v_existing_event_status text;
  v_access_granted boolean := false;
begin
  if p_event_id is null or char_length(p_event_id) > 255 or p_event_type is null or char_length(p_event_type) > 120 then
    return jsonb_build_object('ok', false, 'error', 'Invalid webhook event');
  end if;
  insert into public.razorpay_webhook_events (id, event_type, processing_status)
  values (p_event_id, p_event_type, 'processing') on conflict (id) do nothing;
  select processing_status into v_existing_event_status from public.razorpay_webhook_events where id = p_event_id for update;
  if v_existing_event_status in ('processed', 'ignored') then
    return jsonb_build_object('ok', true, 'duplicate', true, 'accessGranted', exists (
      select 1 from public.access_entitlements e join public.payments p on p.id = e.payment_id
      where p.provider_payment_id = p_provider_payment_id and e.status = 'active' and e.starts_at <= now() and e.expires_at > now()
        and exists (select 1 from public.user_projects up where up.id = e.project_id and up.owner_id = e.user_id
          and up.status not in ('expired', 'deletion_pending'))
    ));
  end if;
  update public.razorpay_webhook_events set processing_status = 'processing', error = null, updated_at = now() where id = p_event_id;

  begin
    if p_provider_payment_id is null or p_provider_payment_id = '' or p_provider_order_id is null or p_provider_order_id = ''
      or p_status not in ('captured', 'authorized', 'pending', 'failed', 'cancelled')
      or p_amount_paise is null or p_amount_paise < 1 or p_currency is null then
      raise exception 'Invalid verified payment data';
    end if;
    perform pg_advisory_xact_lock(hashtext(p_provider_payment_id)::bigint);
    select * into v_order from public.orders where provider_order_id = p_provider_order_id for update;
    if not found then raise exception 'Order not found'; end if;
    if v_order.amount_paise <> p_amount_paise or v_order.currency <> p_currency then raise exception 'Payment amount or currency mismatch'; end if;

    v_payment_id := null;
    v_entitlement_id := null;
    select id, status into v_payment_id, v_payment_status from public.payments where provider_payment_id = p_provider_payment_id;
    if found then
      if v_payment_id is null or not exists (select 1 from public.payments where id = v_payment_id and order_id = v_order.id) then
        raise exception 'Payment order mismatch';
      end if;
    else
      insert into public.payments (order_id, user_id, provider_payment_id, amount_paise, currency, status, signature_verified_at, captured_at)
      values (v_order.id, v_order.user_id, p_provider_payment_id, p_amount_paise, p_currency,
        case when p_status = 'captured' then 'captured' when p_status in ('failed', 'cancelled') then 'failed' else 'pending' end,
        now(), case when p_status = 'captured' then coalesce(p_captured_at, now()) else null end)
      returning id, status into v_payment_id, v_payment_status;
    end if;

    update public.payments set
      status = case when public.payments.status = 'refunded' then 'refunded'
        when p_status = 'captured' then 'captured'
        when p_status in ('failed', 'cancelled') and public.payments.status <> 'captured' then 'failed'
        else public.payments.status end,
      signature_verified_at = coalesce(public.payments.signature_verified_at, now()),
      captured_at = case when p_status = 'captured' then coalesce(public.payments.captured_at, coalesce(p_captured_at, now())) else public.payments.captured_at end,
      updated_at = now()
    where id = v_payment_id;

    if p_status = 'captured' and v_payment_status <> 'refunded' then
      update public.orders set status = 'paid', paid_at = coalesce(paid_at, coalesce(p_captured_at, now())), updated_at = now() where id = v_order.id;
    elsif p_status in ('failed', 'cancelled') and v_order.status <> 'paid'
      and not exists (select 1 from public.payments where order_id = v_order.id and status = 'captured') then
      update public.orders set status = case when p_status = 'cancelled' then 'cancelled' else 'failed' end, updated_at = now() where id = v_order.id;
    end if;

    select * into v_project from public.user_projects where id = v_order.project_id for update;
    if p_status = 'captured' and v_payment_status <> 'refunded' and v_project.id is not null
      and v_project.status not in ('expired', 'deletion_pending') then
      select id, status into v_entitlement_id, v_entitlement_status from public.access_entitlements
      where payment_id = v_payment_id or order_id = v_order.id limit 1;
      if found then
        select exists (select 1 from public.access_entitlements where id = v_entitlement_id and status = 'active' and starts_at <= now() and expires_at > now()) into v_access_granted;
      else
        insert into public.access_entitlements (project_id, user_id, payment_id, order_id, plan_id, amount_paise, currency, payment_status, starts_at, expires_at, status)
        values (v_project.id, v_project.owner_id, v_payment_id, v_order.id, v_order.plan_id, v_order.amount_paise, v_order.currency, 'captured', now(),
          now() + (v_order.duration_seconds * interval '1 second'), 'active') returning id into v_entitlement_id;
        update public.user_projects set
          access_expires_at = (select max(expires_at) from public.access_entitlements where project_id = v_project.id and status = 'active' and starts_at <= now() and expires_at > now()),
          updated_at = now() where id = v_project.id;
        update public.published_sites set
          access_expires_at = (select max(expires_at) from public.access_entitlements where project_id = v_project.id and status = 'active' and starts_at <= now() and expires_at > now()),
          updated_at = now() where project_id = v_project.id and status = 'active';
        insert into public.notifications (user_id, project_id, type, title, body)
        values (v_project.owner_id, v_project.id, 'payment_verified', 'Editing access unlocked', 'Your one-time payment was verified. Your editor is now unlocked.');
        v_access_granted := true;
      end if;
    elsif p_status in ('failed', 'cancelled') and v_order.status <> 'paid'
      and not exists (select 1 from public.payments where order_id = v_order.id and status = 'captured') then
      insert into public.notifications (user_id, project_id, type, title, body)
      select v_order.user_id, v_order.project_id, 'payment_failed', 'Payment not completed', 'No editing access was granted. You can try checkout again.'
      where v_order.user_id is not null;
    end if;

    update public.razorpay_webhook_events set processing_status = 'processed', order_id = v_order.id, payment_id = v_payment_id,
      provider_payment_id = p_provider_payment_id, processed_at = now(), updated_at = now() where id = p_event_id;
    return jsonb_build_object('ok', true, 'duplicate', false, 'accessGranted', v_access_granted,
      'orderId', v_order.id, 'paymentId', v_payment_id, 'entitlementId', v_entitlement_id, 'projectId', v_order.project_id);
  exception when others then
    update public.razorpay_webhook_events set processing_status = 'failed', error = left(SQLERRM, 1000), updated_at = now() where id = p_event_id;
    return jsonb_build_object('ok', false, 'error', 'Payment processing failed');
  end;
end;
$$;

create or replace function public.expire_project_if_due(p_project_id uuid) returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_project public.user_projects%rowtype;
  v_expires timestamptz;
  v_active_expiry timestamptz;
  v_future_expiry timestamptz;
  v_entitlement_count integer;
begin
  select * into v_project from public.user_projects where id = p_project_id for update;
  if not found then return false; end if;
  update public.access_entitlements set status = 'expired', updated_at = now()
  where project_id = p_project_id and status = 'active' and expires_at <= now();
  select max(expires_at) into v_active_expiry from public.access_entitlements
  where project_id = p_project_id and status = 'active' and starts_at <= now() and expires_at > now();
  if v_active_expiry is not null then
    update public.user_projects set access_expires_at = v_active_expiry, updated_at = now() where id = p_project_id;
    update public.published_sites set access_expires_at = v_active_expiry, updated_at = now()
    where project_id = p_project_id and status = 'active';
    return false;
  end if;
  -- A future window is not current access, but it must not cause premature
  -- deletion. Public/editor checks deny it until starts_at arrives.
  select max(expires_at) into v_future_expiry from public.access_entitlements
  where project_id = p_project_id and status = 'active' and starts_at > now() and expires_at > now();
  if v_future_expiry is not null then
    update public.user_projects set access_expires_at = v_future_expiry, updated_at = now() where id = p_project_id;
    update public.published_sites set access_expires_at = v_future_expiry, updated_at = now()
    where project_id = p_project_id and status = 'active';
    return false;
  end if;
  select count(*) into v_entitlement_count from public.access_entitlements where project_id = p_project_id;
  select max(expires_at) into v_expires from public.access_entitlements where project_id = p_project_id;
  if v_entitlement_count = 0 and (v_project.access_expires_at is null or v_project.access_expires_at > now()) then return false; end if;
  if v_expires is null then v_expires := coalesce(v_project.access_expires_at, now()); end if;

  update public.access_entitlements set status = 'expired', updated_at = now() where project_id = p_project_id and status = 'active';
  update public.user_projects set status = 'expired', access_expires_at = v_expires,
    disabled_at = coalesce(disabled_at, now()), deletion_requested_at = coalesce(deletion_requested_at, now()), updated_at = now() where id = p_project_id;
  update public.published_sites set status = 'disabled', disabled_at = coalesce(disabled_at, now()), updated_at = now() where project_id = p_project_id and status = 'active';
  insert into public.notifications (user_id, project_id, type, title, body)
  select v_project.owner_id, p_project_id, 'access_expired', 'Editing time has ended', 'Your editing access and public site are disabled. The project has been queued for deletion.'
  where not exists (select 1 from public.notifications n where n.project_id = p_project_id and n.type = 'access_expired');
  insert into public.deletion_jobs (project_id, user_id, reason, status, execute_after)
  select p_project_id, v_project.owner_id, 'expiry', 'pending', now()
  where not exists (select 1 from public.deletion_jobs j where j.project_id = p_project_id and j.status in ('pending', 'claimed', 'deleting_media', 'deleting_rows'));
  return true;
end;
$$;

create or replace function public.revoke_entitlement(p_entitlement_id uuid, p_admin_id uuid) returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_entitlement public.access_entitlements%rowtype;
  v_future_expiry timestamptz;
begin
  if not exists (select 1 from public.user_roles where user_id = p_admin_id and role = 'admin') then raise exception 'Administrator access required'; end if;
  select * into v_entitlement from public.access_entitlements where id = p_entitlement_id for update;
  if not found then return false; end if;
  update public.access_entitlements set status = 'revoked', updated_at = now() where id = p_entitlement_id;
  select max(expires_at) into v_future_expiry from public.access_entitlements
  where project_id = v_entitlement.project_id and status = 'active' and starts_at > now() and expires_at > now();
  if not exists (select 1 from public.access_entitlements where project_id = v_entitlement.project_id and status = 'active' and starts_at <= now() and expires_at > now())
    and v_future_expiry is not null then
    update public.user_projects set access_expires_at = v_future_expiry, updated_at = now() where id = v_entitlement.project_id;
    update public.published_sites set access_expires_at = v_future_expiry, updated_at = now() where project_id = v_entitlement.project_id and status = 'active';
  elsif not exists (select 1 from public.access_entitlements where project_id = v_entitlement.project_id and status = 'active' and starts_at <= now() and expires_at > now()) then
    update public.user_projects set access_expires_at = now(), disabled_at = coalesce(disabled_at, now()), updated_at = now() where id = v_entitlement.project_id;
    update public.published_sites set status = 'disabled', disabled_at = coalesce(disabled_at, now()), updated_at = now() where project_id = v_entitlement.project_id and status = 'active';
  else
    update public.published_sites set
      access_expires_at = (select max(expires_at) from public.access_entitlements where project_id = v_entitlement.project_id and status = 'active' and starts_at <= now() and expires_at > now()),
      updated_at = now() where project_id = v_entitlement.project_id and status = 'active';
    update public.user_projects set
      access_expires_at = (select max(expires_at) from public.access_entitlements where project_id = v_entitlement.project_id and status = 'active' and starts_at <= now() and expires_at > now()),
      updated_at = now() where id = v_entitlement.project_id;
  end if;
  insert into public.admin_audit_logs (actor_id, action, entity_type, entity_id, metadata) values (p_admin_id, 'entitlement_revoked', 'entitlement', p_entitlement_id::text, '{}'::jsonb);
  return true;
end;
$$;

create or replace function public.publish_project_snapshot(
  p_project_id uuid, p_user_id uuid, p_title text, p_content jsonb, p_settings jsonb, p_slug text
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_project public.user_projects%rowtype;
  v_entitlement public.access_entitlements%rowtype;
  v_version_id uuid;
  v_version_number integer;
  v_site public.published_sites%rowtype;
  v_access_expiry timestamptz;
  v_slug text;
begin
  if p_slug is null or p_slug !~ '^[A-Za-z0-9_-]{16,128}$' then raise exception 'Invalid public slug'; end if;
  if p_title is null or char_length(btrim(p_title)) not between 1 and 120 then raise exception 'Invalid project title'; end if;
  select * into v_project from public.user_projects where id = p_project_id and owner_id = p_user_id for update;
  if not found then raise exception 'Project not found'; end if;
  if v_project.status in ('expired', 'deletion_pending') then raise exception 'Project is not available for publishing'; end if;
  select * into v_entitlement from public.access_entitlements where project_id = p_project_id and user_id = p_user_id and status = 'active' and starts_at <= now() and expires_at > now() order by expires_at desc limit 1;
  if not found then raise exception 'Active editing access required'; end if;
  select max(expires_at) into v_access_expiry from public.access_entitlements where project_id = p_project_id and user_id = p_user_id and status = 'active' and starts_at <= now() and expires_at > now();
  select coalesce(max(version_number), 0) + 1 into v_version_number from public.project_versions where project_id = p_project_id;
  update public.user_projects set title = btrim(p_title), content = p_content, settings = p_settings, status = 'published',
    access_expires_at = v_access_expiry, published_at = now(), updated_at = now() where id = p_project_id;
  insert into public.project_versions (project_id, version_number, template_version_id, title, content, settings, status, created_by)
  values (p_project_id, v_version_number, v_project.template_version_id, btrim(p_title), p_content, p_settings, 'published', p_user_id) returning id into v_version_id;
  select * into v_site from public.published_sites where project_id = p_project_id order by (status = 'active') desc, published_at desc limit 1 for update;
  v_slug := coalesce(v_site.slug, p_slug);
  if found then
    update public.published_sites set project_version_id = v_version_id,
      snapshot = jsonb_build_object('projectId', p_project_id, 'templateSlug', (select slug from public.templates where id = v_project.template_id),
        'templateVersion', (select version_number from public.template_versions where id = v_project.template_version_id), 'title', btrim(p_title), 'content', p_content, 'settings', p_settings),
      status = 'active', access_expires_at = v_access_expiry, published_at = now(), disabled_at = null, updated_at = now() where id = v_site.id;
  else
    insert into public.published_sites (project_id, project_version_id, slug, snapshot, status, access_expires_at)
    values (p_project_id, v_version_id, p_slug,
      jsonb_build_object('projectId', p_project_id, 'templateSlug', (select slug from public.templates where id = v_project.template_id),
        'templateVersion', (select version_number from public.template_versions where id = v_project.template_version_id), 'title', btrim(p_title), 'content', p_content, 'settings', p_settings),
      'active', v_access_expiry);
  end if;
  return jsonb_build_object('slug', v_slug, 'projectVersionId', v_version_id, 'accessExpiresAt', v_access_expiry);
end;
$$;

create or replace function public.get_public_site_snapshot(p_slug text) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('slug', s.slug, 'projectId', s.project_id, 'snapshot', s.snapshot,
    'accessExpiresAt', (select max(e.expires_at) from public.access_entitlements e
      where e.project_id = s.project_id and e.user_id = p.owner_id and e.status = 'active' and e.starts_at <= now() and e.expires_at > now()))
  from public.published_sites s join public.user_projects p on p.id = s.project_id
  where s.slug = p_slug and s.status = 'active' and p.status not in ('expired', 'deletion_pending')
    and exists (select 1 from public.access_entitlements e where e.project_id = s.project_id and e.user_id = p.owner_id
      and e.status = 'active' and e.starts_at <= now() and e.expires_at > now());
$$;

revoke all on function public.has_active_entitlement(uuid) from public, anon, authenticated;
revoke all on function public.process_razorpay_payment(text, text, text, text, text, bigint, text, timestamptz) from public, anon, authenticated;
revoke all on function public.expire_project_if_due(uuid) from public, anon, authenticated;
revoke all on function public.revoke_entitlement(uuid, uuid) from public, anon, authenticated;
revoke all on function public.publish_project_snapshot(uuid, uuid, text, jsonb, jsonb, text) from public, anon, authenticated;
revoke all on function public.get_public_site_snapshot(text) from public, anon, authenticated;

grant execute on function public.has_active_entitlement(uuid) to authenticated, service_role;
grant execute on function public.process_razorpay_payment(text, text, text, text, text, bigint, text, timestamptz) to service_role;
grant execute on function public.expire_project_if_due(uuid) to service_role;
grant execute on function public.revoke_entitlement(uuid, uuid) to service_role;
grant execute on function public.publish_project_snapshot(uuid, uuid, text, jsonb, jsonb, text) to service_role;
grant execute on function public.get_public_site_snapshot(text) to service_role;

commit;
