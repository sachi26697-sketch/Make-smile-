begin;

-- Server-owned, one-time plan catalog. Amounts are integer paise and durations
-- are seconds; timestamptz values are always UTC.
create table public.plans (
  id text primary key check (id in ('1_day', '7_days', '1_month')),
  name text not null check (char_length(name) between 1 and 80),
  amount_paise integer not null check (amount_paise > 0),
  currency text not null default 'INR' check (currency = 'INR'),
  duration_seconds integer not null check (duration_seconds > 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.plans (id, name, amount_paise, currency, duration_seconds)
values
  ('1_day', '1 Day', 29900, 'INR', 86400),
  ('7_days', '7 Days', 49900, 'INR', 604800),
  ('1_month', '1 Month', 99900, 'INR', 2592000)
on conflict (id) do nothing;

alter table public.orders add column if not exists duration_seconds integer;
update public.orders o set duration_seconds = p.duration_seconds
from public.plans p where p.id = o.plan_id and o.duration_seconds is null;
alter table public.orders alter column duration_seconds set not null;
alter table public.orders add constraint orders_duration_positive check (duration_seconds > 0);
alter table public.orders add constraint orders_plan_fk foreign key (plan_id) references public.plans(id);

alter table public.payments add column if not exists captured_at timestamptz;

alter table public.access_entitlements
  add column if not exists order_id uuid,
  add column if not exists amount_paise integer,
  add column if not exists currency text,
  add column if not exists payment_status text;
update public.access_entitlements e
set order_id = p.order_id, amount_paise = p.amount_paise, currency = p.currency, payment_status = p.status
from public.payments p where p.id = e.payment_id;
alter table public.access_entitlements alter column order_id set not null;
alter table public.access_entitlements alter column amount_paise set not null;
alter table public.access_entitlements alter column currency set not null;
alter table public.access_entitlements alter column payment_status set not null;
alter table public.access_entitlements add constraint entitlements_order_fk foreign key (order_id) references public.orders(id) on delete restrict;
alter table public.access_entitlements add constraint entitlements_plan_fk foreign key (plan_id) references public.plans(id);
alter table public.access_entitlements add constraint entitlements_amount_positive check (amount_paise > 0);
alter table public.access_entitlements add constraint entitlements_currency_check check (currency = 'INR');
alter table public.access_entitlements add constraint entitlements_payment_status_check check (payment_status in ('created', 'pending', 'verified', 'captured', 'failed', 'refunded'));

create unique index one_entitlement_per_payment_idx on public.access_entitlements(payment_id) where payment_id is not null;
create unique index one_entitlement_per_order_idx on public.access_entitlements(order_id) where order_id is not null;
create index orders_provider_order_idx on public.orders(provider_order_id) where provider_order_id is not null;
create index payments_provider_payment_idx on public.payments(provider_payment_id) where provider_payment_id is not null;

-- Only metadata is retained. Raw webhook payloads, signatures, card details,
-- and credentials never enter this table.
create table public.razorpay_webhook_events (
  id text primary key check (char_length(id) between 1 and 255),
  event_type text not null check (char_length(event_type) between 1 and 120),
  processing_status text not null default 'processing' check (processing_status in ('processing', 'processed', 'failed', 'ignored')),
  order_id uuid references public.orders(id) on delete set null,
  payment_id uuid references public.payments(id) on delete set null,
  provider_payment_id text,
  error text check (error is null or char_length(error) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  processed_at timestamptz
);
create index razorpay_webhook_events_status_idx on public.razorpay_webhook_events(processing_status, created_at);

-- In-app notifications provide a real user notification without claiming that
-- an external email provider is connected.
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid,
  type text not null check (type in ('payment_verified', 'payment_failed', 'access_expiring', 'access_expired', 'deletion_queued', 'deletion_completed', 'deletion_failed')),
  title text not null check (char_length(title) between 1 and 160),
  body text not null check (char_length(body) between 1 and 1000),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_created_idx on public.notifications(user_id, created_at desc);
create unique index one_expiry_notification_per_project_idx on public.notifications(project_id, type) where project_id is not null and type = 'access_expired';

create table public.account_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique,
  status text not null default 'requested' check (status in ('requested', 'processing', 'completed', 'failed')),
  requested_at timestamptz not null default now(),
  completed_at timestamptz,
  last_error text check (last_error is null or char_length(last_error) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Preserve deletion jobs as logical audit records after project rows are gone.
alter table public.deletion_jobs add column if not exists user_id uuid;
update public.deletion_jobs j set user_id = p.owner_id
from public.user_projects p where p.id = j.project_id and j.user_id is null;
alter table public.deletion_jobs alter column user_id set not null;
alter table public.deletion_jobs drop constraint if exists deletion_jobs_project_id_fkey;

create or replace function public.process_razorpay_payment(
  p_event_id text,
  p_event_type text,
  p_provider_payment_id text,
  p_provider_order_id text,
  p_status text,
  p_amount_paise bigint,
  p_currency text,
  p_captured_at timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order public.orders%rowtype;
  v_project public.user_projects%rowtype;
  v_payment_id uuid;
  v_entitlement_id uuid;
  v_existing_event_status text;
  v_access_granted boolean := false;
begin
  insert into public.razorpay_webhook_events (id, event_type, processing_status)
  values (p_event_id, p_event_type, 'processing')
  on conflict (id) do nothing;

  select processing_status into v_existing_event_status
  from public.razorpay_webhook_events where id = p_event_id for update;

  if v_existing_event_status in ('processed', 'ignored') then
    return jsonb_build_object(
      'ok', true,
      'duplicate', true,
      'accessGranted', exists (
        select 1 from public.access_entitlements e
        join public.payments p on p.id = e.payment_id
        where p.provider_payment_id = p_provider_payment_id
          and e.status = 'active' and e.expires_at > now()
      )
    );
  end if;

  update public.razorpay_webhook_events
  set processing_status = 'processing', error = null, updated_at = now()
  where id = p_event_id;

  begin
    if p_event_id is null or char_length(p_event_id) > 255
      or p_event_type is null or char_length(p_event_type) > 120
      or p_provider_payment_id is null or p_provider_payment_id = ''
      or p_provider_order_id is null or p_provider_order_id = ''
      or p_status not in ('captured', 'authorized', 'pending', 'failed', 'cancelled')
      or p_amount_paise is null or p_amount_paise < 1
      or p_currency is null then
      raise exception 'Invalid verified payment data';
    end if;

    perform pg_advisory_xact_lock(hashtext(p_provider_payment_id)::bigint);

    select * into v_order from public.orders
    where provider_order_id = p_provider_order_id for update;
    if not found then raise exception 'Order not found'; end if;
    if v_order.amount_paise <> p_amount_paise or v_order.currency <> p_currency then
      raise exception 'Payment amount or currency mismatch';
    end if;

    select id into v_payment_id from public.payments
    where provider_payment_id = p_provider_payment_id;
    if found and v_payment_id is not null then
      if not exists (select 1 from public.payments where id = v_payment_id and order_id = v_order.id) then
        raise exception 'Payment order mismatch';
      end if;
    else
      insert into public.payments (
        order_id, user_id, provider_payment_id, amount_paise, currency,
        status, signature_verified_at, captured_at
      ) values (
        v_order.id, v_order.user_id, p_provider_payment_id, p_amount_paise, p_currency,
        case when p_status = 'captured' then 'captured' when p_status = 'failed' or p_status = 'cancelled' then 'failed' else 'pending' end,
        now(), case when p_status = 'captured' then coalesce(p_captured_at, now()) else null end
      ) returning id into v_payment_id;
    end if;

    update public.payments set
      status = case
        when public.payments.status in ('captured', 'refunded') then public.payments.status
        when p_status = 'captured' then 'captured'
        when p_status in ('failed', 'cancelled') then 'failed'
        else 'pending'
      end,
      signature_verified_at = coalesce(public.payments.signature_verified_at, now()),
      captured_at = case when p_status = 'captured' then coalesce(public.payments.captured_at, coalesce(p_captured_at, now())) else public.payments.captured_at end,
      updated_at = now()
    where id = v_payment_id;

    if p_status = 'captured' then
      update public.orders set status = 'paid', paid_at = coalesce(paid_at, coalesce(p_captured_at, now())), updated_at = now() where id = v_order.id;
    elsif p_status in ('failed', 'cancelled') and v_order.status <> 'paid' then
      update public.orders set status = case when p_status = 'cancelled' then 'cancelled' else 'failed' end, updated_at = now() where id = v_order.id;
    end if;

    select * into v_project from public.user_projects where id = v_order.project_id for update;

    if p_status = 'captured' and v_project.id is not null and v_project.status not in ('expired', 'deletion_pending') then
      select id into v_entitlement_id from public.access_entitlements
      where payment_id = v_payment_id or order_id = v_order.id limit 1;

      if v_entitlement_id is null then
        select id into v_entitlement_id from public.access_entitlements
        where project_id = v_project.id and status = 'active' and expires_at > now() limit 1;
      end if;

      if v_entitlement_id is null then
        insert into public.access_entitlements (
          project_id, user_id, payment_id, order_id, plan_id, amount_paise, currency,
          payment_status, starts_at, expires_at, status
        ) values (
          v_project.id, v_project.owner_id, v_payment_id, v_order.id, v_order.plan_id,
          v_order.amount_paise, v_order.currency, 'captured', now(),
          now() + (v_order.duration_seconds * interval '1 second'), 'active'
        ) returning id into v_entitlement_id;
        update public.user_projects
        set access_expires_at = (select expires_at from public.access_entitlements where id = v_entitlement_id), updated_at = now()
        where id = v_project.id;
        insert into public.notifications (user_id, project_id, type, title, body)
        values (v_project.owner_id, v_project.id, 'payment_verified', 'Editing access unlocked', 'Your one-time payment was verified. Your editor is now unlocked.');
      end if;

      select exists (
        select 1 from public.access_entitlements
        where id = v_entitlement_id and status = 'active' and expires_at > now()
      ) into v_access_granted;
    elsif p_status in ('failed', 'cancelled') and v_order.status <> 'paid' then
      insert into public.notifications (user_id, project_id, type, title, body)
      select v_order.user_id, v_order.project_id, 'payment_failed', 'Payment not completed', 'No editing access was granted. You can try checkout again.'
      where v_order.user_id is not null;
    end if;

    update public.razorpay_webhook_events set
      processing_status = 'processed', order_id = v_order.id, payment_id = v_payment_id,
      provider_payment_id = p_provider_payment_id, processed_at = now(), updated_at = now()
    where id = p_event_id;

    return jsonb_build_object(
      'ok', true,
      'duplicate', false,
      'accessGranted', v_access_granted,
      'orderId', v_order.id,
      'paymentId', v_payment_id,
      'entitlementId', v_entitlement_id,
      'projectId', v_order.project_id
    );
  exception when others then
    update public.razorpay_webhook_events
    set processing_status = 'failed', error = left(SQLERRM, 1000), updated_at = now()
    where id = p_event_id;
    return jsonb_build_object('ok', false, 'error', 'Payment processing failed');
  end;
end;
$$;

revoke all on table public.plans, public.razorpay_webhook_events, public.notifications, public.account_deletion_requests from anon, authenticated;
revoke all on function public.process_razorpay_payment(text, text, text, text, text, bigint, text, timestamptz) from public, anon, authenticated;
grant select on public.plans to anon, authenticated;
grant all on table public.plans, public.razorpay_webhook_events, public.notifications, public.account_deletion_requests to service_role;
grant execute on function public.process_razorpay_payment(text, text, text, text, text, bigint, text, timestamptz) to service_role;

alter table public.plans enable row level security;
alter table public.razorpay_webhook_events enable row level security;
alter table public.notifications enable row level security;
alter table public.account_deletion_requests enable row level security;
create policy plans_read_active on public.plans for select to anon, authenticated using (active = true);
create policy notifications_select_own on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy notifications_update_own on public.notifications for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant update (read_at) on public.notifications to authenticated;

create trigger plans_set_updated_at before update on public.plans for each row execute function public.set_updated_at();
create trigger razorpay_webhook_events_set_updated_at before update on public.razorpay_webhook_events for each row execute function public.set_updated_at();
create trigger account_deletion_requests_set_updated_at before update on public.account_deletion_requests for each row execute function public.set_updated_at();

commit;
