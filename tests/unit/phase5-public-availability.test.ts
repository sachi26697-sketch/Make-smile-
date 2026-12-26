import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { rpc, from, createSupabaseServiceClient } = vi.hoisted(() => ({
  rpc: vi.fn(),
  from: vi.fn(),
  createSupabaseServiceClient: vi.fn(),
}));

vi.mock('@/server/supabase/service', () => ({ createSupabaseServiceClient }));

import { getPublicSite, getPublicSiteAvailability } from '@/server/public-site';
import { getDefaultEditorSettings } from '@/lib/editor/model';
import { getTemplateBySlug } from '@/lib/templates/registry';
import { HttpError } from '@/server/http';

const slug = 'phase5windowslug12345';
const projectId = '50000000-0000-4000-8000-000000000980';
const template = getTemplateBySlug('birthday-bloom')!;
const validSnapshot = {
  slug,
  projectId,
  accessExpiresAt: '2099-01-01T00:00:00Z',
  snapshot: {
    templateSlug: template.slug,
    templateVersion: template.version,
    title: 'A valid published memory',
    content: template.demoContent,
    settings: getDefaultEditorSettings(template),
  },
};

function mockStatus(site: unknown, project: unknown) {
  const maybeSingle = vi.fn()
    .mockResolvedValueOnce({ data: site, error: null })
    .mockResolvedValueOnce({ data: project, error: null });
  const eq = vi.fn().mockReturnValue({ maybeSingle });
  const select = vi.fn().mockReturnValue({ eq });
  from.mockReturnValue({ select });
  return { maybeSingle };
}

beforeEach(() => {
  vi.clearAllMocks();
  createSupabaseServiceClient.mockReturnValue({ rpc, from });
  rpc.mockResolvedValue({ data: null, error: null });
});

describe('public snapshot availability', () => {
  it('distinguishes an active snapshot from an existing disabled snapshot', async () => {
    rpc.mockResolvedValueOnce({ data: validSnapshot, error: null });
    await expect(getPublicSiteAvailability(slug)).resolves.toBe('available');
    expect(from).not.toHaveBeenCalled();

    rpc.mockResolvedValueOnce({ data: null, error: null });
    mockStatus({ project_id: projectId, status: 'disabled' }, { status: 'expired' });
    await expect(getPublicSiteAvailability(slug)).resolves.toBe('gone');
  });

  it('returns not_found for a deleted publication or project', async () => {
    mockStatus({ project_id: projectId, status: 'disabled' }, null);
    await expect(getPublicSiteAvailability(slug)).resolves.toBe('not_found');
  });

  it('turns an existing inaccessible snapshot into a 410 without returning its data', async () => {
    mockStatus({ project_id: projectId, status: 'active' }, { status: 'expired' });
    await expect(getPublicSite(slug)).rejects.toMatchObject({ status: 410 });
  });

  it('fails closed when the snapshot status cannot be read', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'private database detail' } });
    await expect(getPublicSiteAvailability(slug)).rejects.toMatchObject({ status: 503 });
  });
});

describe('public unavailable response boundary', () => {
  it('emits 410 with noindex and no-store for a gone snapshot', async () => {
    vi.resetModules();
    const availability = vi.fn().mockResolvedValue('gone');
    vi.doMock('@/server/public-site', () => ({ getPublicSiteAvailability: availability }));
    const { proxy } = await import('@/proxy');
    const response = await proxy(new NextRequest(`http://localhost:3000/s/${slug}`));
    expect(response.status).toBe(410);
    expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    expect(response.headers.get('cache-control')).toContain('no-store');
    expect(await response.text()).toContain('noindex,nofollow');
  });

  it('emits 404 for a deleted snapshot', async () => {
    vi.resetModules();
    const availability = vi.fn().mockResolvedValue('not_found');
    vi.doMock('@/server/public-site', () => ({ getPublicSiteAvailability: availability }));
    const { proxy } = await import('@/proxy');
    const response = await proxy(new NextRequest(`http://localhost:3000/s/${slug}`));
    expect(response.status).toBe(404);
    expect(response.headers.get('x-robots-tag')).toContain('noindex');
  });
});
