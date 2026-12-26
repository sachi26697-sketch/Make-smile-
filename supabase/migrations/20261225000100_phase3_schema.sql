begin;

-- Shared timestamp and identity provisioning helpers.
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (display_name is null or char_length(display_name) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, role)
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 80),
  description text check (description is null or char_length(description) <= 500),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.templates (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id) on delete restrict,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 120),
  description text not null check (char_length(description) between 1 and 1000),
  thumbnail_path text not null check (char_length(thumbnail_path) between 1 and 500),
  preview_route text not null check (preview_route ~ '^/templates/[a-z0-9-]+(/demo)?$'),
  demo_route text not null check (demo_route ~ '^/templates/[a-z0-9-]+/demo$'),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.template_versions (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.templates(id) on delete cascade,
  version_number integer not null check (version_number > 0),
  configuration jsonb not null default '{}'::jsonb check (jsonb_typeof(configuration) = 'object'),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (template_id, version_number),
  unique (id, template_id)
);

create table public.template_schemas (
  id uuid primary key default gen_random_uuid(),
  template_version_id uuid not null unique references public.template_versions(id) on delete cascade,
  content_schema jsonb not null check (jsonb_typeof(content_schema) = 'object'),
  editable_fields jsonb not null default '[]'::jsonb check (jsonb_typeof(editable_fields) = 'array'),
  customization_schema jsonb not null default '{}'::jsonb check (jsonb_typeof(customization_schema) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.templates
  add column current_version_id uuid,
  add constraint templates_current_version_fk
    foreign key (current_version_id) references public.template_versions(id) on delete set null;

create table public.user_projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  template_id uuid not null references public.templates(id) on delete restrict,
  template_version_id uuid not null,
  title text not null check (char_length(title) between 1 and 120),
  content jsonb not null default '{}'::jsonb check (jsonb_typeof(content) = 'object'),
  settings jsonb not null default '{}'::jsonb check (jsonb_typeof(settings) = 'object'),
  status text not null default 'draft' check (status in ('draft', 'published', 'expired', 'deletion_pending')),
  access_expires_at timestamptz,
  published_at timestamptz,
  disabled_at timestamptz,
  deletion_requested_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id),
  foreign key (template_version_id, template_id)
    references public.template_versions(id, template_id) on delete restrict
);

create table public.project_versions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.user_projects(id) on delete cascade,
  version_number integer not null check (version_number > 0),
  template_version_id uuid not null references public.template_versions(id) on delete restrict,
  content jsonb not null default '{}'::jsonb check (jsonb_typeof(content) = 'object'),
  settings jsonb not null default '{}'::jsonb check (jsonb_typeof(settings) = 'object'),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, version_number),
  unique (id, project_id)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  project_id uuid references public.user_projects(id) on delete set null,
  plan_id text not null check (plan_id in ('1_day', '7_days', '1_month')),
  provider_order_id text unique,
  amount_paise integer not null check (amount_paise >= 0),
  currency text not null default 'INR' check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'cancelled', 'refunded')),
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  user_id uuid references auth.users(id) on delete set null,
  provider_payment_id text unique,
  amount_paise integer not null check (amount_paise >= 0),
  currency text not null default 'INR' check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'created' check (status in ('created', 'pending', 'verified', 'captured', 'failed', 'refunded')),
  signature_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.access_entitlements (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  payment_id uuid references public.payments(id) on delete set null,
  plan_id text not null check (plan_id in ('1_day', '7_days', '1_month')),
  starts_at timestamptz not null default now(),
  expires_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending', 'active', 'expired', 'revoked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (expires_at > starts_at),
  foreign key (project_id, user_id)
    references public.user_projects(id, owner_id) on delete cascade
);

create table public.project_assets (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.user_projects(id) on delete cascade,
  uploaded_by uuid not null references auth.users(id) on delete cascade,
  bucket_id text not null check (bucket_id = 'project-assets'),
  storage_path text not null unique check (
    char_length(storage_path) between 1 and 1024
    and storage_path !~ '^/'
    and storage_path !~ '\.\.'
  ),
  media_type text not null check (media_type in ('image/jpeg', 'image/png', 'image/webp', 'image/avif')),
  byte_size bigint not null check (byte_size between 1 and 10485760),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (project_id, uploaded_by)
    references public.user_projects(id, owner_id) on delete cascade
);

create table public.published_sites (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.user_projects(id) on delete cascade,
  project_version_id uuid not null,
  slug text not null unique check (slug ~ '^[A-Za-z0-9_-]{16,128}$'),
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object'),
  status text not null default 'active' check (status in ('active', 'disabled', 'deleted')),
  access_expires_at timestamptz not null,
  published_at timestamptz not null default now(),
  disabled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (access_expires_at > published_at),
  foreign key (project_version_id, project_id)
    references public.project_versions(id, project_id) on delete restrict
);

create table public.deletion_jobs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.user_projects(id) on delete cascade,
  reason text not null check (reason in ('expiry', 'manual', 'account_deletion')),
  status text not null default 'pending' check (status in ('pending', 'claimed', 'deleting_media', 'deleting_rows', 'completed', 'failed')),
  requested_at timestamptz not null default now(),
  execute_after timestamptz not null default now(),
  claimed_at timestamptz,
  attempts integer not null default 0 check (attempts >= 0),
  last_error text check (last_error is null or char_length(last_error) <= 1000),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.deletion_logs (
  id uuid primary key default gen_random_uuid(),
  deletion_job_id uuid references public.deletion_jobs(id) on delete set null,
  project_id uuid,
  user_id uuid,
  action text not null check (char_length(action) between 1 and 120),
  status text not null check (status in ('started', 'completed', 'failed')),
  details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.platform_settings (
  key text primary key check (key ~ '^[a-z0-9_.-]+$'),
  value jsonb not null,
  description text check (description is null or char_length(description) <= 500),
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  action text not null check (char_length(action) between 1 and 120),
  entity_type text not null check (char_length(entity_type) between 1 and 80),
  entity_id text not null check (char_length(entity_id) between 1 and 200),
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.support_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject text not null check (char_length(subject) between 1 and 160),
  message text not null check (char_length(message) between 1 and 5000),
  status text not null default 'open' check (status in ('open', 'in_progress', 'resolved', 'closed')),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Indexes used by dashboard, lifecycle, catalog, and policy queries.
create index profiles_updated_at_idx on public.profiles (updated_at);
create index user_roles_role_idx on public.user_roles (role, user_id);
create index categories_active_sort_idx on public.categories (is_active, sort_order, name);
create index templates_category_status_idx on public.templates (category_id, status);
create index templates_status_updated_idx on public.templates (status, updated_at desc);
create index templates_current_version_idx on public.templates (current_version_id);
create index template_versions_template_status_idx on public.template_versions (template_id, status, version_number desc);
create index template_schemas_version_idx on public.template_schemas (template_version_id);
create index user_projects_owner_created_idx on public.user_projects (owner_id, created_at desc);
create index user_projects_template_idx on public.user_projects (template_id);
create index user_projects_status_expiry_idx on public.user_projects (status, access_expires_at);
create index project_versions_project_number_idx on public.project_versions (project_id, version_number desc);
create index project_versions_template_idx on public.project_versions (template_version_id);
create index orders_user_created_idx on public.orders (user_id, created_at desc);
create index orders_status_created_idx on public.orders (status, created_at desc);
create index orders_project_idx on public.orders (project_id);
create index payments_order_idx on public.payments (order_id);
create index payments_user_created_idx on public.payments (user_id, created_at desc);
create index payments_status_idx on public.payments (status);
create index entitlements_user_status_idx on public.access_entitlements (user_id, status, expires_at);
create index entitlements_project_status_idx on public.access_entitlements (project_id, status);
create index entitlements_expiry_idx on public.access_entitlements (expires_at, status);
create unique index one_active_entitlement_per_project_idx
  on public.access_entitlements (project_id) where status = 'active';
create index project_assets_project_idx on public.project_assets (project_id, created_at desc);
create index project_assets_uploader_idx on public.project_assets (uploaded_by);
create index published_sites_slug_idx on public.published_sites (slug);
create index published_sites_status_expiry_idx on public.published_sites (status, access_expires_at);
create index published_sites_project_idx on public.published_sites (project_id, published_at desc);
create unique index one_active_site_per_project_idx
  on public.published_sites (project_id) where status = 'active';
create index deletion_jobs_queue_idx on public.deletion_jobs (status, execute_after);
create index deletion_jobs_project_idx on public.deletion_jobs (project_id, requested_at desc);
create unique index one_active_deletion_job_per_project_idx
  on public.deletion_jobs (project_id)
  where status in ('pending', 'claimed', 'deleting_media', 'deleting_rows');
create index deletion_logs_job_created_idx on public.deletion_logs (deletion_job_id, created_at);
create index deletion_logs_project_created_idx on public.deletion_logs (project_id, created_at);
create index platform_settings_public_idx on public.platform_settings (is_public, key);
create index admin_audit_actor_created_idx on public.admin_audit_logs (actor_id, created_at desc);
create index admin_audit_entity_idx on public.admin_audit_logs (entity_type, entity_id, created_at desc);
create index support_requests_user_status_idx on public.support_requests (user_id, status, created_at desc);

-- Keep updated_at consistent without allowing clients to set it directly.
create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger user_roles_set_updated_at before update on public.user_roles
  for each row execute function public.set_updated_at();
create trigger categories_set_updated_at before update on public.categories
  for each row execute function public.set_updated_at();
create trigger templates_set_updated_at before update on public.templates
  for each row execute function public.set_updated_at();
create trigger template_versions_set_updated_at before update on public.template_versions
  for each row execute function public.set_updated_at();
create trigger template_schemas_set_updated_at before update on public.template_schemas
  for each row execute function public.set_updated_at();
create trigger user_projects_set_updated_at before update on public.user_projects
  for each row execute function public.set_updated_at();
create trigger project_versions_set_updated_at before update on public.project_versions
  for each row execute function public.set_updated_at();
create trigger orders_set_updated_at before update on public.orders
  for each row execute function public.set_updated_at();
create trigger payments_set_updated_at before update on public.payments
  for each row execute function public.set_updated_at();
create trigger entitlements_set_updated_at before update on public.access_entitlements
  for each row execute function public.set_updated_at();
create trigger project_assets_set_updated_at before update on public.project_assets
  for each row execute function public.set_updated_at();
create trigger published_sites_set_updated_at before update on public.published_sites
  for each row execute function public.set_updated_at();
create trigger deletion_jobs_set_updated_at before update on public.deletion_jobs
  for each row execute function public.set_updated_at();
create trigger deletion_logs_set_updated_at before update on public.deletion_logs
  for each row execute function public.set_updated_at();
create trigger platform_settings_set_updated_at before update on public.platform_settings
  for each row execute function public.set_updated_at();
create trigger admin_audit_set_updated_at before update on public.admin_audit_logs
  for each row execute function public.set_updated_at();
create trigger support_requests_set_updated_at before update on public.support_requests
  for each row execute function public.set_updated_at();

-- A project version must use the template version selected by its project.
create function public.validate_project_version_template()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not exists (
    select 1 from public.user_projects p
    where p.id = new.project_id and p.template_version_id = new.template_version_id
  ) then
    raise exception 'Project template version mismatch';
  end if;
  return new;
end;
$$;

create trigger project_versions_validate_template before insert or update on public.project_versions
  for each row execute function public.validate_project_version_template();

-- Profiles and the non-admin default role are provisioned by the database,
-- never by browser-supplied role metadata.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  insert into public.user_roles (user_id, role) values (new.id, 'user') on conflict do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

insert into public.profiles (id)
select id from auth.users
on conflict (id) do nothing;

insert into public.user_roles (user_id, role)
select id, 'user' from auth.users
on conflict do nothing;

commit;
