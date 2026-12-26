begin;

-- Remove Supabase's broad default table privileges before adding narrow grants.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;

grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;

-- Public catalog reads. Writes remain service-role only.
grant select on public.categories, public.templates, public.template_versions, public.template_schemas to anon, authenticated;
grant select on public.platform_settings to anon, authenticated;

-- Narrow owner reads. No client insert/update/delete is granted on private data.
grant select on public.profiles, public.user_roles, public.user_projects, public.project_versions, public.project_assets, public.support_requests to authenticated;
grant update (display_name) on public.profiles to authenticated;

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.categories enable row level security;
alter table public.templates enable row level security;
alter table public.template_versions enable row level security;
alter table public.template_schemas enable row level security;
alter table public.orders enable row level security;
alter table public.payments enable row level security;
alter table public.access_entitlements enable row level security;
alter table public.user_projects enable row level security;
alter table public.project_versions enable row level security;
alter table public.project_assets enable row level security;
alter table public.published_sites enable row level security;
alter table public.deletion_jobs enable row level security;
alter table public.deletion_logs enable row level security;
alter table public.platform_settings enable row level security;
alter table public.admin_audit_logs enable row level security;
alter table public.support_requests enable row level security;

create policy profiles_select_own on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy user_roles_select_own on public.user_roles
  for select to authenticated using (user_id = (select auth.uid()));

create policy categories_read_active on public.categories
  for select to anon, authenticated using (is_active = true);
create policy templates_read_published on public.templates
  for select to anon, authenticated using (status = 'published');
create policy template_versions_read_published on public.template_versions
  for select to anon, authenticated
  using (
    status = 'published' and exists (
      select 1 from public.templates t where t.id = template_id and t.status = 'published'
    )
  );
create policy template_schemas_read_published on public.template_schemas
  for select to anon, authenticated
  using (exists (
    select 1 from public.template_versions v
    join public.templates t on t.id = v.template_id
    where v.id = template_version_id and v.status = 'published' and t.status = 'published'
  ));

create policy user_projects_select_own on public.user_projects
  for select to authenticated using (owner_id = (select auth.uid()));
create policy project_versions_select_own on public.project_versions
  for select to authenticated using (exists (
    select 1 from public.user_projects p where p.id = project_id and p.owner_id = (select auth.uid())
  ));
create policy project_assets_select_own on public.project_assets
  for select to authenticated using (exists (
    select 1 from public.user_projects p where p.id = project_id and p.owner_id = (select auth.uid())
  ));
create policy support_requests_select_own on public.support_requests
  for select to authenticated using (user_id = (select auth.uid()));
create policy platform_settings_read_public on public.platform_settings
  for select to anon, authenticated using (is_public = true);

-- orders, payments, access_entitlements, published_sites, deletion_jobs,
-- deletion_logs, and admin_audit_logs intentionally have no client policies.
-- The service role is the only role with table privileges on those tables.

revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.validate_project_version_template() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
grant execute on function public.set_updated_at() to service_role;
grant execute on function public.validate_project_version_template() to service_role;
grant execute on function public.handle_new_user() to service_role;

commit;
