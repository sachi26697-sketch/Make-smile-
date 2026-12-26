import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (name: string) => readFileSync(new URL(`../../supabase/migrations/${name}`, import.meta.url), 'utf8');
const test = (name: string) => readFileSync(new URL(`../../supabase/tests/${name}`, import.meta.url), 'utf8');

describe('Phase 5 database lifecycle and audit guarantees', () => {
  it('seeds exact plans and creates idempotent server-owned orders', () => {
    const sql = read('20261226000700_phase5_payments.sql');
    const hardening = read('20261226000900_phase5_hardening.sql');
    expect(sql).toContain("('1_day', '1 Day', 29900, 'INR', 86400)");
    expect(sql).toContain("('7_days', '7 Days', 49900, 'INR', 604800)");
    expect(sql).toContain("('1_month', '1 Month', 99900, 'INR', 2592000)");
    expect(hardening).toContain('create or replace function public.create_payment_order');
    expect(hardening).toContain('orders_idempotency_key_idx');
    expect(sql).toContain('one_entitlement_per_payment_idx');
    expect(hardening).toContain('drop index if exists public.one_active_entitlement_per_project_idx');
  });

  it('uses UTC timestamps and preserves payment/deletion audit identifiers', () => {
    const sql = read('20261226000900_phase5_hardening.sql');
    expect(sql).toContain('timestamptz');
    expect(sql).toContain('drop constraint if exists orders_user_id_fkey');
    expect(sql).toContain('drop constraint if exists orders_project_id_fkey');
    expect(sql).toContain('drop constraint if exists payments_user_id_fkey');
    expect(sql).toContain('drop constraint if exists deletion_jobs_project_id_fkey');
    expect(sql).toContain('now() + (v_order.duration_seconds * interval');
  });

  it('requires media cleanup before idempotent row finalization and disables expired public snapshots', () => {
    const sql = read('20261226000900_phase5_hardening.sql');
    expect(sql).toContain('Media cleanup must finish before row deletion');
    expect(sql).toContain('create or replace function public.claim_deletion_job');
    expect(sql).toContain('create or replace function public.mark_deletion_rows');
    expect(sql).toContain('create or replace function public.record_deletion_failure');
    expect(sql).toContain("s.status = 'active' and s.access_expires_at > now()");
    expect(sql).toContain("e.status = 'active' and e.expires_at > now()");
    expect(sql).toContain('revoke all on function public.process_razorpay_payment');
    expect(sql).toContain('grant execute on function public.get_public_site_snapshot(text) to service_role');
  });

  it('enforces current entitlement at every mediated editor mutation', () => {
    const sql = read('20261226001000_phase5_editor_expiry.sql');
    expect(sql.match(/public\.has_active_entitlement\(p_project_id\)/g)).toHaveLength(4);
    expect(sql).toContain('register_project_asset');
    expect(sql).toContain('save_editor_project');
    expect(sql).toContain('restore_editor_version');
    expect(sql).toContain('delete_project_asset');
  });

  it('keeps rolled-back SQL verification artifacts for payment and lifecycle cases', () => {
    const payments = test('phase5_payments_verification.sql');
    const lifecycle = test('phase5_lifecycle_verification.sql');
    const windowMigration = read('20261226050000_phase5_entitlement_window.sql');
    const windowTest = test('phase5_entitlement_window_verification.sql');
    expect(payments).toContain('rollback;');
    expect(payments).toContain('phase5_payments_verification_passed');
    expect(lifecycle).toContain('rollback;');
    expect(lifecycle).toContain('phase5_lifecycle_verification_passed');
    expect(lifecycle).toContain('mark_deletion_rows');
    expect(windowMigration).toContain('e.starts_at <= now()');
    expect(windowMigration).toContain('create or replace function public.get_public_site_snapshot');
    expect(windowTest).toContain('rollback;');
    expect(windowTest).toContain('phase5_entitlement_window_verification_passed');
  });
});
