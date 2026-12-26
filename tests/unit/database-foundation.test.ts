import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const schema = readFileSync(new URL('../../supabase/migrations/20261225000100_phase3_schema.sql', import.meta.url), 'utf8');
const rls = readFileSync(new URL('../../supabase/migrations/20261225000200_phase3_rls.sql', import.meta.url), 'utf8');
const storage = readFileSync(new URL('../../supabase/migrations/20261225000300_phase3_storage.sql', import.meta.url), 'utf8');
const tables = [
  'profiles', 'user_roles', 'categories', 'templates', 'template_versions', 'template_schemas',
  'orders', 'payments', 'access_entitlements', 'user_projects', 'project_versions', 'project_assets',
  'published_sites', 'deletion_jobs', 'deletion_logs', 'platform_settings', 'admin_audit_logs', 'support_requests',
];

describe('Phase 3 database foundation migrations', () => {
  it('contains every requested table and enables RLS on every table', () => {
    for (const table of tables) {
      expect(schema, table).toContain(`create table public.${table}`);
      expect(rls, table).toContain(`alter table public.${table} enable row level security`);
    }
  });

  it('denies client writes to original templates and payments', () => {
    expect(rls).toContain('revoke all on all tables in schema public from anon, authenticated');
    expect(rls).not.toContain('grant insert on public.templates');
    expect(rls).not.toContain('grant update on public.templates');
    expect(rls).not.toContain('grant insert on public.payments');
    expect(rls).not.toContain('grant update on public.payments');
  });

  it('creates separate private and public storage buckets and owner policies', () => {
    for (const bucket of ['project-assets', 'template-previews', 'published-assets', 'admin-assets']) {
      expect(storage).toContain(`'${bucket}'`);
    }
    expect(storage).toContain('public.can_access_project_asset(name)');
    expect(storage).toContain("bucket_id = 'project-assets'");
    expect(storage).toContain("bucket_id = 'template-previews'");
    expect(storage).toContain("bucket_id = 'published-assets'");
  });
});
