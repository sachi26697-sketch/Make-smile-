import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(), createSupabaseServiceClient: vi.fn(), upload: vi.fn(), remove: vi.fn(), getPublicUrl: vi.fn(), insert: vi.fn(), storageFrom: vi.fn(), from: vi.fn(),
}));
vi.mock('@/server/authz', () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock('@/server/supabase/service', () => ({ createSupabaseServiceClient: mocks.createSupabaseServiceClient }));

import { POST as uploadPreview } from '@/app/api/admin/preview/route';
import { isTemplatePreviewPath, templatePreviewUrl } from '@/lib/templates/preview';

const origin = 'https://admin.example';
const admin = { id: '10000000-0000-4000-8000-000000000001', email: 'admin@example.com' };
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

function uploadRequest(bytes: Uint8Array = png, type = 'image/png', requestOrigin = origin) {
  const form = new FormData();
  const bytesCopy = new Uint8Array(bytes);
  form.set('file', new Blob([bytesCopy.buffer as ArrayBuffer], { type }), 'preview.png');
  return new NextRequest(`${origin}/api/admin/preview`, { method: 'POST', headers: { host: 'admin.example', origin: requestOrigin }, body: form });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireAdmin.mockResolvedValue(admin);
  mocks.upload.mockResolvedValue({ error: null });
  mocks.remove.mockResolvedValue({ error: null });
  mocks.getPublicUrl.mockReturnValue({ data: { publicUrl: 'https://cdn.example/template-previews/templates/id/preview.png' } });
  mocks.insert.mockResolvedValue({ error: null });
  mocks.storageFrom.mockReturnValue({ upload: mocks.upload, remove: mocks.remove, getPublicUrl: mocks.getPublicUrl });
  mocks.from.mockReturnValue({ insert: mocks.insert });
  mocks.createSupabaseServiceClient.mockReturnValue({ storage: { from: mocks.storageFrom }, from: mocks.from });
});

describe('Phase 7 preview path contract', () => {
  it('accepts local and uploaded image paths but rejects traversal and arbitrary URLs', () => {
    expect(isTemplatePreviewPath('/images/template-placeholder.svg')).toBe(true);
    expect(isTemplatePreviewPath('template-previews/templates/template-id/preview.png')).toBe(true);
    expect(isTemplatePreviewPath('template-previews/templates/../secret.png')).toBe(false);
    expect(isTemplatePreviewPath('https://attacker.example/secret.png')).toBe(false);
    expect(templatePreviewUrl('template-previews/templates/id/preview.png', undefined)).toBe('/images/template-placeholder.svg');
  });
});

describe('Phase 7 preview upload boundary', () => {
  it('verifies the image signature, generates a server path, and audits the upload', async () => {
    const response = await uploadPreview(uploadRequest());
    expect(response.status).toBe(201);
    expect(mocks.upload).toHaveBeenCalledWith(expect.stringMatching(/^templates\/[0-9a-f-]+\/[0-9a-f-]+\.png$/), expect.any(Buffer), { contentType: 'image/png', upsert: false });
    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ actor_id: admin.id, action: 'template_preview_uploaded' }));
    expect(await response.json()).toMatchObject({ ok: true, thumbnailPath: expect.stringMatching(/^template-previews\/templates\//) });
  });

  it('rejects a spoofed image before Storage is called', async () => {
    const response = await uploadPreview(uploadRequest(new TextEncoder().encode('not an image')));
    expect(response.status).toBe(400);
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it('rejects cross-origin uploads before authentication or Storage work', async () => {
    const response = await uploadPreview(uploadRequest(png, 'image/png', 'https://attacker.example'));
    expect(response.status).toBe(403);
    expect(mocks.requireAdmin).not.toHaveBeenCalled();
    expect(mocks.upload).not.toHaveBeenCalled();
  });

  it('removes an orphaned object when its audit insert fails', async () => {
    mocks.insert.mockResolvedValueOnce({ error: { message: 'audit unavailable' } });
    const response = await uploadPreview(uploadRequest());
    expect(response.status).toBe(503);
    expect(mocks.remove).toHaveBeenCalledWith([expect.stringMatching(/^templates\//)]);
  });
});
