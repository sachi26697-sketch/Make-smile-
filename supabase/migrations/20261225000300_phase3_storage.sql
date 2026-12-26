begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('project-assets', 'project-assets', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('template-previews', 'template-previews', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('published-assets', 'published-assets', true, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('admin-assets', 'admin-assets', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
on conflict (id) do nothing;

-- Safe path parsing: malformed paths return false rather than raising a cast error.
create function public.can_access_project_asset(path text)
returns boolean
language sql
stable
set search_path = public, pg_temp
as $$
  select (storage.foldername(path))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.user_projects p
      where p.id = case
        when (storage.foldername(path))[2] ~ '^[0-9a-fA-F-]{36}$'
        then (storage.foldername(path))[2]::uuid
        else null
      end
      and p.owner_id = (select auth.uid())
    );
$$;

revoke all on function public.can_access_project_asset(text) from public, anon, authenticated;
grant execute on function public.can_access_project_asset(text) to authenticated, service_role;

-- Private project assets: owner read/write only, with ownership checked on both
-- the old path (USING) and new path (WITH CHECK) for updates.
drop policy if exists "project assets owner select" on storage.objects;
create policy "project assets owner select" on storage.objects
  for select to authenticated
  using (bucket_id = 'project-assets' and public.can_access_project_asset(name));
drop policy if exists "project assets owner insert" on storage.objects;
create policy "project assets owner insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'project-assets' and public.can_access_project_asset(name));
drop policy if exists "project assets owner update" on storage.objects;
create policy "project assets owner update" on storage.objects
  for update to authenticated
  using (bucket_id = 'project-assets' and public.can_access_project_asset(name))
  with check (bucket_id = 'project-assets' and public.can_access_project_asset(name));
drop policy if exists "project assets owner delete" on storage.objects;
create policy "project assets owner delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'project-assets' and public.can_access_project_asset(name));

-- Template previews and published assets are intentionally public-read only.
-- There are no client write policies for either bucket.
drop policy if exists "template previews public read" on storage.objects;
create policy "template previews public read" on storage.objects
  for select to anon, authenticated using (bucket_id = 'template-previews');
drop policy if exists "published assets public read" on storage.objects;
create policy "published assets public read" on storage.objects
  for select to anon, authenticated using (bucket_id = 'published-assets');

-- admin-assets has no anon/authenticated policies. Privileged writes and reads
-- must go through a server-verified service-role operation.

commit;
