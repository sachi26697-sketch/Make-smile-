begin;

-- Metadata deletion is mediated by Auth, ownership, and a current entitlement.
-- Storage objects are removed through the Storage API by the Next.js route.
create or replace function public.delete_project_asset(p_project_id uuid, p_asset_id uuid)
returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user_id uuid := auth.uid();
  v_storage_path text;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if not exists (select 1 from public.user_projects p where p.id = p_project_id and p.owner_id = v_user_id) then
    raise exception 'Project not found';
  end if;
  if not exists (select 1 from public.access_entitlements e where e.project_id = p_project_id and e.user_id = v_user_id and e.status = 'active' and e.expires_at > now()) then
    raise exception 'Active editing access required';
  end if;
  select a.storage_path into v_storage_path from public.project_assets a
  where a.id = p_asset_id and a.project_id = p_project_id and a.uploaded_by = v_user_id;
  if v_storage_path is null then raise exception 'Asset not found'; end if;
  delete from public.project_assets where id = p_asset_id and project_id = p_project_id and uploaded_by = v_user_id;
  return v_storage_path;
end;
$$;

revoke all on function public.delete_project_asset(uuid, uuid) from public, anon, authenticated;
grant execute on function public.delete_project_asset(uuid, uuid) to authenticated, service_role;

commit;
