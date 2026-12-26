import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const migration = read('supabase/migrations/20261227000000_phase7_super_admin.sql');

function functionBody(name: string) {
  const start = migration.indexOf(`create or replace function public.${name}`);
  expect(start).toBeGreaterThanOrEqual(0);
  const next = migration.indexOf('\ncreate or replace function ', start + 1);
  return migration.slice(start, next < 0 ? undefined : next);
}

describe('Phase 7 database safety contract — local static checks', () => {
  it('is a transactional draft with service-role-only administrative execution', () => {
    expect(migration).toContain('begin;');
    expect(migration).toContain('commit;');
    expect(migration).toContain('security definer');
    expect(migration).toContain('revoke all on function');
    expect(migration).toContain('from public, anon, authenticated');
    expect(migration).toContain('grant execute on function');
    expect(migration).toContain('to service_role');
  });

  it('protects the last administrator and blocks self-suspension', () => {
    expect(functionBody('admin_set_user_role')).toContain('The last administrator cannot be demoted');
    expect(functionBody('admin_set_user_suspended')).toContain('administrators cannot suspend themselves');
    expect(functionBody('admin_set_user_suspended')).toContain('banned_until');
    expect(migration).toContain("coalesce(current_setting('phase7.admin_mutation', true), '') <> 'on'");
    expect(functionBody('admin_set_user_suspended')).toContain("set_config('phase7.admin_mutation'");
  });

  it('requires active websites to be moderated before template archival', () => {
    const body = functionBody('admin_archive_template');
    expect(body).toContain('Disable active websites before archiving this template');
    expect(body).toContain('public.published_sites');
  });

  it('detects duplicate editable field keys by key rather than by whole JSON object', () => {
    expect(functionBody('validate_phase7_template_schema')).toContain("count(distinct (value->>'key'))");
  });

  it('allowlists renderer keys and only publishes draft versions', () => {
    expect(functionBody('phase7_validate_renderer_key')).toContain('Unknown renderer key');
    expect(functionBody('admin_create_template_version')).toContain('phase7_validate_renderer_key');
    expect(functionBody('admin_update_template_version')).toContain('phase7_validate_renderer_key');
    expect(functionBody('admin_publish_template_version')).toContain('Only draft template versions can be published');
  });

  it('uses valid template IDs and owner-scoped entitlement lifecycle queries', () => {
    const publish = functionBody('admin_publish_template_version');
    expect(publish).toContain('select id into v_template_id from public.templates');
    expect(publish).not.toContain('select template_id into v_template_id');
    const revoke = functionBody('admin_revoke_entitlement');
    expect(revoke.match(/user_id = v_entitlement\.user_id/g)).toHaveLength(5);
  });

  it('does not resurrect deleted sites or validate reactivation against a newer project version', () => {
    const body = functionBody('admin_moderate_site');
    expect(body).toContain('Deleted publications cannot be reactivated');
    expect(body).toContain('public.project_versions');
    expect(body).toContain("s.snapshot->>'templateVersion'");
    expect(body).toContain('v_access_expiry');
  });

  it('blocks archival while non-terminal projects still reference the template', () => {
    expect(functionBody('admin_archive_template')).toContain('Active projects must be expired or deleted');
  });

  it('does not let an admin JWT bypass the audited suspension writer', () => {
    const body = functionBody('phase7_protect_profile_suspension');
    expect(body).toContain("coalesce(v_claims->>'role', '') <> 'service_role'");
    expect(body).not.toContain('not exists (select 1 from public.user_roles');
  });

  it('blocks category deletion while templates still depend on it', () => {
    expect(functionBody('admin_delete_category')).toContain('Category has templates');
    expect(functionBody('admin_delete_category')).toContain('public.templates');
  });

  it('changes plan defaults without rewriting orders or paid entitlements', () => {
    const body = functionBody('admin_update_plan');
    expect(body).toContain('update public.plans');
    expect(body).toContain('Orders and entitlements deliberately keep their own amount/duration snapshots');
    expect(body).not.toContain('update public.orders');
    expect(body).not.toContain('update public.access_entitlements');
  });

  it('writes audit records in the administrative mutation functions', () => {
    for (const name of ['admin_create_category', 'admin_update_category', 'admin_create_template', 'admin_create_template_version', 'admin_save_template_schema', 'admin_publish_template_version', 'admin_set_user_suspended', 'admin_set_user_role', 'admin_update_support_request', 'admin_moderate_site', 'admin_update_design', 'admin_update_plan', 'admin_queue_project_deletion', 'admin_queue_account_deletion']) {
      expect(functionBody(name), name).toContain('public.admin_audit_logs');
    }
  });

  it('keeps the user directory and suspension fields out of browser grants', () => {
    expect(migration).toContain('create or replace view public.admin_user_directory');
    expect(migration).toContain('revoke all on public.admin_user_directory from public, anon, authenticated');
    expect(migration).toContain('grant select on public.admin_user_directory to service_role');
    expect(migration).toContain('profiles_protect_phase7_suspension');
  });
});

describe('Phase 7 admin UI state and authorization contract — local static checks', () => {
  it('includes loading, empty, confirmation, responsive-table, search, and pagination states', () => {
    const shared = read('src/components/admin/admin-shared.tsx');
    const resource = read('src/components/admin/admin-resource.tsx');
    const dialogs = read('src/components/admin/admin-controls.tsx');
    expect(shared).toContain('LoadingRows');
    expect(shared).toContain('EmptyState');
    expect(shared).toContain('Pagination');
    expect(resource).toContain('data-label={column.label}');
    expect(resource).toContain('type="search"');
    expect(dialogs).toContain('type="password"');
    expect(dialogs).toContain('role="alert"');
  });

  it('keeps administrative APIs behind origin and verified-admin checks', () => {
    for (const path of ['src/app/api/admin/data/route.ts', 'src/app/api/admin/manage/route.ts', 'src/app/api/admin/preview/route.ts']) {
      const route = read(path);
      expect(route, path).toContain('requireAdmin');
    }
    expect(read('src/server/admin.ts')).toContain('requireAdmin');
    expect(read('src/app/api/admin/manage/route.ts')).toContain('assertSameOrigin');
    expect(read('src/app/api/admin/preview/route.ts')).toContain('assertSameOrigin');
  });
});
