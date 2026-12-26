import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (name: string) => readFileSync(new URL(`../../supabase/migrations/${name}`, import.meta.url), 'utf8');

describe('Phase 4 database editor guards', () => {
  it('seeds the complete catalog and keeps projects private', () => {
    const migration = read('20261226000100_phase4_editor.sql');
    expect(migration).toContain('insert into public.templates');
    expect(migration).toContain('insert into public.template_schemas');
    expect(migration).toContain('create or replace function public.create_editor_project');
    expect(migration).toContain('create or replace function public.save_editor_project');
    expect(migration).not.toContain('grant insert on public.user_projects');
    expect(migration).not.toContain('grant update on public.user_projects');
  });

  it('checks ownership and entitlement in mediated mutations', () => {
    const migration = read('20261226000100_phase4_editor.sql');
    const deletion = read('20261226000200_phase4_asset_delete.sql');
    for (const sql of [migration, deletion]) {
      expect(sql).toContain('p.owner_id = v_user_id');
      expect(sql).toContain("e.status = 'active'");
      expect(sql).toContain('e.expires_at > now()');
    }
    expect(deletion).toContain('delete from public.project_assets');
    expect(deletion).not.toContain('delete from storage.objects');
  });

  it('validates payloads at the database boundary and uses the corrected JSON alias', () => {
    const guards = read('20261226000300_phase4_payload_guards.sql');
    const fix = read('20261226000400_phase4_payload_guard_fix.sql');
    expect(guards).toContain('user_projects_validate_editor_payload');
    expect(guards).toContain('project_versions_validate_editor_payload');
    expect(fix).toContain('jsonb_object_keys(p_content) as keys(key)');
    expect(fix).not.toContain('k.value = any(v_keys)');
  });

  it('keeps direct Storage access entitled and requires an uploaded object', () => {
    const migration = read('20261226000500_phase4_storage_guards.sql');
    const verification = readFileSync(new URL('../../supabase/tests/phase4_storage_verification.sql', import.meta.url), 'utf8');
    expect(migration).toContain('public.has_active_entitlement(p.id)');
    expect(migration).toContain("o.bucket_id = 'project-assets' and o.name = p_storage_path");
    expect(migration).toContain('Uploaded object not found');
    expect(verification).toContain('phase4_storage_verification_passed');
    expect(verification).toContain("status = 'expired'");
    expect(verification).toContain('rollback;');
  });

  it('snapshots and restores the project title with every draft version', () => {
    const migration = read('20261226000600_phase4_version_history.sql');
    expect(migration).toContain('add column if not exists title text');
    expect(migration).toContain('project_versions_snapshot_title');
    expect(migration).toContain('title = coalesce(v_title, title)');
    expect(migration).toContain('template_version_id, title, content, settings, status, created_by');
  });
});
