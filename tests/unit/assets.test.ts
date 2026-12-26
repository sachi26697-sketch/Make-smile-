import { describe, expect, it } from 'vitest';
import { detectImageMime, MAX_ASSET_BYTES, validateImageAsset } from '@/lib/validation/assets';

const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 1]);
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 1]);
const webp = new Uint8Array([...new TextEncoder().encode('RIFF'), 0, 0, 0, 0, ...new TextEncoder().encode('WEBP')]);
const avif = new Uint8Array([...new TextEncoder().encode('....ftypavif'), 0, 0]);

describe('image asset validation', () => {
  it('detects allowed image signatures', () => {
    expect(detectImageMime(jpeg)).toBe('image/jpeg');
    expect(detectImageMime(png)).toBe('image/png');
    expect(detectImageMime(webp)).toBe('image/webp');
    expect(detectImageMime(avif)).toBe('image/avif');
  });

  it('accepts a matching declared type and size', () => {
    expect(validateImageAsset('image/jpeg', jpeg.byteLength, jpeg)).toEqual({ ok: true, mediaType: 'image/jpeg' });
  });

  it('rejects a spoofed MIME type or signature', () => {
    expect(validateImageAsset('image/png', jpeg.byteLength, jpeg).ok).toBe(false);
    expect(validateImageAsset('image/svg+xml', jpeg.byteLength, jpeg).ok).toBe(false);
  });

  it('enforces the size limit and declared byte length', () => {
    expect(validateImageAsset('image/jpeg', MAX_ASSET_BYTES + 1, jpeg).ok).toBe(false);
    expect(validateImageAsset('image/jpeg', jpeg.byteLength + 1, jpeg).ok).toBe(false);
  });
});
