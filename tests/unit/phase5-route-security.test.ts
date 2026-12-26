import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

describe('Phase 5 route security boundaries', () => {
  it('does not trust a frontend checkout success callback for entitlement creation', () => {
    const verify = read('src/app/api/payments/verify/route.ts');
    const panel = read('src/components/payments/checkout-panel.tsx');
    expect(verify).toContain('verifyCheckoutSignature');
    expect(verify).toContain('fetchRazorpayPayment');
    expect(verify).toContain('processVerifiedPayment');
    expect(panel).toContain('/api/payments/verify');
    expect(panel).not.toContain('access_entitlements');
  });

  it('verifies raw webhook signatures and checks idempotency before provider processing', () => {
    const webhook = read('src/app/api/webhooks/razorpay/route.ts');
    expect(webhook).toContain('request.text()');
    expect(webhook).toContain('verifyWebhookSignature');
    expect(webhook).toContain('razorpay_webhook_events');
    expect(webhook).toContain("existing.processing_status === 'processed'");
    expect(webhook).toContain('fetchRazorpayPayment');
  });

  it('requires admin, explicit destructive confirmation, and cron authorization', () => {
    expect(read('src/app/api/admin/actions/route.ts')).toContain('requireAdmin');
    expect(read('src/app/api/account/deletion/route.ts')).toContain("DELETE_ACCOUNT");
    expect(read('src/app/api/account/deletion/route.ts')).toContain("DELETE_ALL_PROJECTS");
    expect(read('src/app/api/account/deletion/route.ts')).toContain('requireRecentPassword');
    expect(read('src/app/api/projects/[projectId]/deletion/route.ts')).toContain("DELETE_PROJECT");
    expect(read('src/app/api/projects/[projectId]/deletion/route.ts')).toContain('requireRecentPassword');
    expect(read('src/app/api/admin/actions/route.ts')).toContain('requireRecentPassword');
    const cron = read('src/app/api/cron/process/route.ts');
    expect(cron).toContain('CRON_SECRET');
    expect(cron).toContain('secureCompare');
  });

  it('checks entitlement on publishing and public delivery', () => {
    expect(read('src/app/api/projects/[projectId]/publish/route.ts')).toContain('authorizeEditorDraft');
    const publicSite = read('src/server/public-site.ts');
    expect(publicSite).toContain('get_public_site_snapshot');
    expect(publicSite).toContain("storagePath: 'public'");
    expect(publicSite).toContain('HttpError(410');
    expect(read('src/proxy.ts')).toContain('publicStatusResponse(410)');
    expect(read('src/proxy.ts')).toContain('X-Robots-Tag');
    expect(read('src/app/api/public/[slug]/assets/[assetId]/route.ts')).toContain('getPublicSite');
  });
});
