begin;

-- Phase 7 entitlement scope fix: lifecycle metadata must use only the
-- entitlement owner's rows, matching editor and public authorization checks.
create or replace function public.admin_revoke_entitlement(p_actor_id uuid, p_entitlement_id uuid)
returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_entitlement public.access_entitlements%rowtype;
  v_future_expiry timestamptz;
begin
  perform public.assert_phase7_admin(p_actor_id);
  select * into v_entitlement from public.access_entitlements where id = p_entitlement_id for update;
  if not found then raise exception 'Entitlement not found'; end if;
  update public.access_entitlements set status = 'revoked', updated_at = now() where id = p_entitlement_id;
  select max(expires_at) into v_future_expiry from public.access_entitlements
  where project_id = v_entitlement.project_id and user_id = v_entitlement.user_id
    and status = 'active' and starts_at > now() and expires_at > now();
  if not exists (select 1 from public.access_entitlements where project_id = v_entitlement.project_id and user_id = v_entitlement.user_id and status = 'active' and starts_at <= now() and expires_at > now())
    and v_future_expiry is not null then
    update public.user_projects set access_expires_at = v_future_expiry, updated_at = now() where id = v_entitlement.project_id;
    update public.published_sites set access_expires_at = v_future_expiry, updated_at = now() where project_id = v_entitlement.project_id and status = 'active';
  elsif not exists (select 1 from public.access_entitlements where project_id = v_entitlement.project_id and user_id = v_entitlement.user_id and status = 'active' and starts_at <= now() and expires_at > now()) then
    update public.user_projects set access_expires_at = now(), disabled_at = coalesce(disabled_at, now()), updated_at = now() where id = v_entitlement.project_id;
    update public.published_sites set status = 'disabled', disabled_at = coalesce(disabled_at, now()), updated_at = now() where project_id = v_entitlement.project_id and status = 'active';
  else
    update public.published_sites set
      access_expires_at = (select max(expires_at) from public.access_entitlements where project_id = v_entitlement.project_id and user_id = v_entitlement.user_id and status = 'active' and starts_at <= now() and expires_at > now()),
      updated_at = now() where project_id = v_entitlement.project_id and status = 'active';
    update public.user_projects set
      access_expires_at = (select max(expires_at) from public.access_entitlements where project_id = v_entitlement.project_id and user_id = v_entitlement.user_id and status = 'active' and starts_at <= now() and expires_at > now()),
      updated_at = now() where id = v_entitlement.project_id;
  end if;
  insert into public.admin_audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (p_actor_id, 'entitlement_revoked', 'entitlement', p_entitlement_id::text, '{}'::jsonb);
  return true;
end;
$$;

revoke all on function public.admin_revoke_entitlement(uuid, uuid) from public, anon, authenticated;
grant execute on function public.admin_revoke_entitlement(uuid, uuid) to service_role;

commit;
