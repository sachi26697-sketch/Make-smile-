import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  authorizeEditorDraft: vi.fn(),
  requireUser: vi.fn(),
  requireActiveEntitlement: vi.fn(),
  requireActiveOwnedPublication: vi.fn(),
  generateQrCode: vi.fn(),
  createSupabaseServerClient: vi.fn(),
  createSupabaseServiceClient: vi.fn(),
  rpc: vi.fn(),
}));

vi.mock('@/server/editor', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/server/editor')>();
  return { ...actual, authorizeEditorDraft: mocks.authorizeEditorDraft };
});
vi.mock('@/server/authz', () => ({
  requireUser: mocks.requireUser,
  requireActiveEntitlement: mocks.requireActiveEntitlement,
  getOwnedProject: vi.fn(),
}));
vi.mock('@/server/supabase/server', () => ({ createSupabaseServerClient: mocks.createSupabaseServerClient }));
vi.mock('@/server/supabase/service', () => ({ createSupabaseServiceClient: mocks.createSupabaseServiceClient }));
vi.mock('@/server/publishing', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/server/publishing')>();
  return { ...actual, requireActiveOwnedPublication: mocks.requireActiveOwnedPublication };
});
vi.mock('@/server/qr', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/server/qr')>();
  return { ...actual, generateQrCode: mocks.generateQrCode };
});

import { canonicalPublicationUrl, getPublicationStatus } from '@/lib/publishing';
import { parseProjectId } from '@/server/editor';
import { generatePublicationSlug, isPublicationSlugConflict } from '@/server/publishing';
import { GET as downloadQr } from '@/app/api/projects/[projectId]/qr/route';
import { POST as publishProject } from '@/app/api/projects/[projectId]/publish/route';
import { HttpError } from '@/server/http';

const origin = 'https://makesmile.example';
const projectId = '10000000-0000-4000-8000-000000000001';
const user = { id: '20000000-0000-4000-8000-000000000001', email: 'owner@example.com' };
const slug = 'abcdefghijklmnopqrstuvwxyz12';
const draft = { title: 'A shared memory', content: { recipient: 'Asha' }, settings: { images: [] } };
const routeContext = { params: Promise.resolve({ projectId }) };

function publishRequest(body: unknown = { draft }) {
  return new NextRequest(`${origin}/api/projects/${projectId}/publish`, {
    method: 'POST',
    headers: { host: 'makesmile.example', origin, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function qrRequest(format = 'svg') {
  return new NextRequest(`${origin}/api/projects/${projectId}/qr?format=${format}`, {
    headers: { host: 'makesmile.example' },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('NEXT_PUBLIC_APP_URL', origin);
  mocks.requireUser.mockResolvedValue(user);
  mocks.authorizeEditorDraft.mockResolvedValue({ project: { owner_id: user.id }, draft });
  mocks.createSupabaseServiceClient.mockReturnValue({ rpc: mocks.rpc });
  mocks.rpc.mockResolvedValue({ data: { slug, accessExpiresAt: '2099-01-01T00:00:00Z' }, error: null });
  mocks.requireActiveOwnedPublication.mockResolvedValue({ publication: { slug } });
  mocks.generateQrCode.mockImplementation((_value: string, format: 'png' | 'svg') => format === 'png' ? Buffer.from('png') : '<svg xmlns="http://www.w3.org/2000/svg" />');
});

afterEach(() => vi.unstubAllEnvs());

describe('Phase 6 slug, canonical URL, and status contract', () => {
  it('uses cryptographically random URL-safe slugs', () => {
    const value = generatePublicationSlug();
    expect(value).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(generatePublicationSlug()).not.toBe(value);
  });

  it('uses only the configured canonical production origin', () => {
    expect(canonicalPublicationUrl(slug)).toBe(`${origin}/s/${slug}`);
  });

  it('fails closed for missing, non-HTTPS, or path-bearing canonical configuration', () => {
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://makesmile.example');
    expect(canonicalPublicationUrl(slug)).toBeNull();
    vi.stubEnv('NEXT_PUBLIC_APP_URL', `${origin}/some/path`);
    expect(canonicalPublicationUrl(slug)).toBeNull();
    vi.stubEnv('NEXT_PUBLIC_APP_URL', '');
    expect(canonicalPublicationUrl(slug)).toBeNull();
  });

  it('recognizes expired, disabled, deleted, draft, and active states', () => {
    const base = { slug, canEdit: true, projectStatus: 'active' };
    expect(getPublicationStatus({ ...base, status: 'active', accessExpiresAt: '2099-01-01T00:00:00Z' })).toBe('active');
    expect(getPublicationStatus({ ...base, status: 'active', accessExpiresAt: '2000-01-01T00:00:00Z' })).toBe('expired');
    expect(getPublicationStatus({ ...base, status: 'disabled', accessExpiresAt: '2099-01-01T00:00:00Z' })).toBe('disabled');
    expect(getPublicationStatus({ ...base, status: 'deleted', projectStatus: 'deletion_pending', accessExpiresAt: null })).toBe('deleted');
    expect(getPublicationStatus({ ...base, slug: null, status: null, accessExpiresAt: null })).toBe('draft');
    expect(getPublicationStatus({ ...base, slug: null, status: null, accessExpiresAt: null, projectStatus: 'expired' })).toBe('expired');
    expect(getPublicationStatus({ ...base, slug: null, status: null, accessExpiresAt: null, projectStatus: 'deletion_pending' })).toBe('expired');
  });

  it('parses only UUID project IDs', () => {
    expect(parseProjectId(projectId)).toBe(projectId);
    expect(() => parseProjectId('../../secrets')).toThrow();
  });

  it('retries only slug-specific unique violations', () => {
    expect(isPublicationSlugConflict({ code: '23505', message: 'duplicate key value violates unique constraint "published_sites_slug_key"' })).toBe(true);
    expect(isPublicationSlugConflict({ code: '23505', message: 'duplicate key value violates unique constraint "project_versions_project_id_version_number_key"' })).toBe(false);
  });
});

describe('Phase 6 QR route', () => {
  it('rejects invalid project IDs before privileged publication lookup', async () => {
    const response = await downloadQr(qrRequest(), { params: Promise.resolve({ projectId: 'not-a-uuid' }) });
    expect(response.status).toBe(400);
    expect(mocks.requireActiveOwnedPublication).not.toHaveBeenCalled();
  });

  it('does not disclose owner publication state without a verified user', async () => {
    mocks.requireUser.mockRejectedValue(new HttpError(401, 'Authentication required'));
    const response = await downloadQr(qrRequest(), routeContext);
    expect(response.status).toBe(401);
    expect(mocks.requireActiveOwnedPublication).not.toHaveBeenCalled();
  });

  it('does not issue QR downloads for an expired or disabled site', async () => {
    mocks.requireActiveOwnedPublication.mockRejectedValue(new HttpError(410, 'This published website is no longer available'));
    const response = await downloadQr(qrRequest(), routeContext);
    expect(response.status).toBe(410);
    expect(response.headers.get('x-robots-tag')).toContain('noindex');
    expect(mocks.generateQrCode).not.toHaveBeenCalled();
  });

  it('generates SVG and PNG downloads for the exact canonical URL', async () => {
    const svgResponse = await downloadQr(qrRequest('svg'), routeContext);
    expect(svgResponse.status).toBe(200);
    expect(mocks.generateQrCode).toHaveBeenCalledWith(`${origin}/s/${slug}`, 'svg');
    expect(svgResponse.headers.get('content-type')).toContain('image/svg+xml');
    expect(svgResponse.headers.get('cache-control')).toContain('private, no-store');

    const pngResponse = await downloadQr(qrRequest('png'), routeContext);
    expect(pngResponse.status).toBe(200);
    expect(mocks.generateQrCode).toHaveBeenCalledWith(`${origin}/s/${slug}`, 'png');
    expect(pngResponse.headers.get('content-type')).toBe('image/png');
    expect(pngResponse.headers.get('content-disposition')).toContain('inline');
  });
});

describe('Phase 6 publish API', () => {
  it('rejects malformed payloads and invalid project IDs', async () => {
    const malformed = await publishProject(publishRequest({}), routeContext);
    expect(malformed.status).toBe(400);
    const invalid = await publishProject(publishRequest(), { params: Promise.resolve({ projectId: 'not-a-uuid' }) });
    expect(invalid.status).toBe(400);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('requires a verified account and does not query arbitrary users', async () => {
    mocks.requireUser.mockRejectedValue(new HttpError(401, 'Authentication required'));
    const response = await publishProject(publishRequest(), routeContext);
    expect(response.status).toBe(401);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('requires an active entitlement before invoking publication RPC', async () => {
    mocks.authorizeEditorDraft.mockRejectedValue(new HttpError(403, 'Active editing access required'));
    const response = await publishProject(publishRequest(), routeContext);
    expect(response.status).toBe(403);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('maps a database entitlement rejection to 403 without retrying', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: 'P0001', message: 'Active editing access required' } });
    const response = await publishProject(publishRequest(), routeContext);
    expect(response.status).toBe(403);
    expect(mocks.rpc).toHaveBeenCalledOnce();
  });

  it('fails closed before the publication RPC when the canonical origin is not configured', async () => {
    vi.stubEnv('NEXT_PUBLIC_APP_URL', '');
    const response = await publishProject(publishRequest(), routeContext);
    expect(response.status).toBe(503);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('returns canonical URL, owner share URL, public share URL, and QR paths', async () => {
    const response = await publishProject(publishRequest(), routeContext);
    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toMatchObject({
      published: true,
      slug,
      url: `/s/${slug}`,
      publicUrl: `${origin}/s/${slug}`,
      shareUrl: `/dashboard/projects/${projectId}/share`,
      publicShareUrl: `/share/${slug}`,
      qrPngUrl: `/api/projects/${projectId}/qr?format=png`,
      qrSvgUrl: `/api/projects/${projectId}/qr?format=svg`,
    });
    expect(mocks.rpc.mock.calls[0][1]).toMatchObject({ p_project_id: projectId, p_user_id: user.id, p_slug: expect.any(String) });
  });

  it('retries a slug conflict with a fresh random slug', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint "published_sites_slug_key"' } })
      .mockResolvedValueOnce({ data: { slug, accessExpiresAt: '2099-01-01T00:00:00Z' }, error: null });
    const response = await publishProject(publishRequest(), routeContext);
    expect(response.status).toBe(201);
    expect(mocks.rpc).toHaveBeenCalledTimes(2);
    expect(mocks.rpc.mock.calls[1][1].p_slug).not.toBe(mocks.rpc.mock.calls[0][1].p_slug);
  });

  it('does not hide unrelated unique-constraint failures behind retries', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint "project_versions_project_id_version_number_key"' } });
    const response = await publishProject(publishRequest(), routeContext);
    expect(response.status).toBe(503);
    expect(mocks.rpc).toHaveBeenCalledOnce();
  });
});
