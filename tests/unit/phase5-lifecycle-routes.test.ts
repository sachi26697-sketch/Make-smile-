import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { runLifecycleCleanup, getPublicSite, createSupabaseServiceClient } = vi.hoisted(() => ({
  runLifecycleCleanup: vi.fn(),
  getPublicSite: vi.fn(),
  createSupabaseServiceClient: vi.fn(),
}));

vi.mock('@/server/payments/lifecycle', () => ({ runLifecycleCleanup }));
vi.mock('@/server/public-site', () => ({ getPublicSite }));
vi.mock('@/server/supabase/service', () => ({ createSupabaseServiceClient }));

import { POST as processCron } from '@/app/api/cron/process/route';
import { GET as getPublicAsset } from '@/app/api/public/[slug]/assets/[assetId]/route';
import { HttpError } from '@/server/http';

const slug = 'phase5windowslug12345';
const assetId = '90000000-0000-4000-8000-000000000997';
const cronRequest = (token?: string) => new NextRequest('http://localhost:3000/api/cron/process', {
  method: 'POST', headers: token ? { authorization: `Bearer ${token}` } : {},
});
const assetRequest = () => new NextRequest(`http://localhost:3000/api/public/${slug}/assets/${assetId}`);
const assetContext = { params: Promise.resolve({ slug, assetId }) };

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('CRON_SECRET', 'cron-test-secret');
  runLifecycleCleanup.mockResolvedValue({ expired: 0, deleted: 0 });
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('cron and public-media route boundaries', () => {
  it('rejects a missing cron secret without running cleanup', async () => {
    vi.stubEnv('CRON_SECRET', '');
    const response = await processCron(cronRequest());
    expect(response.status).toBe(503);
    expect(runLifecycleCleanup).not.toHaveBeenCalled();
  });

  it('rejects an invalid cron token and accepts the exact bearer secret', async () => {
    const denied = await processCron(cronRequest('wrong-token'));
    expect(denied.status).toBe(401);
    expect(runLifecycleCleanup).not.toHaveBeenCalled();

    const allowed = await processCron(cronRequest('cron-test-secret'));
    expect(allowed.status).toBe(200);
    expect(await allowed.json()).toMatchObject({ ok: true });
    expect(runLifecycleCleanup).toHaveBeenCalledTimes(1);
  });

  it('returns 410 and noindex for an expired/disabled public asset', async () => {
    getPublicSite.mockRejectedValue(new HttpError(410, 'This shared memory is no longer available'));
    const response = await getPublicAsset(assetRequest(), assetContext);
    expect(response.status).toBe(410);
    expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    expect(response.headers.get('cache-control')).toContain('no-store');
    expect(createSupabaseServiceClient).not.toHaveBeenCalled();
  });

  it('returns 404 and noindex for a deleted public asset', async () => {
    getPublicSite.mockResolvedValue(null);
    const response = await getPublicAsset(assetRequest(), assetContext);
    expect(response.status).toBe(404);
    expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    expect(createSupabaseServiceClient).not.toHaveBeenCalled();
  });
});
