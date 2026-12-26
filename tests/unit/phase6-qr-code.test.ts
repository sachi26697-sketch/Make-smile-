import { describe, expect, it } from 'vitest';
import { generateQrCode, generateQrDataUrls } from '@/server/qr';

const canonical = 'https://makesmile.example/s/abcdefghijklmnopqrstuvwxyz12';

describe('Phase 6 high-resolution QR generation', () => {
  it('creates a real PNG and SVG for the exact canonical public URL', async () => {
    const png = await generateQrCode(canonical, 'png');
    const svg = await generateQrCode(canonical, 'svg');
    expect(Buffer.isBuffer(png)).toBe(true);
    expect((png as Buffer).subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    expect((png as Buffer).length).toBeGreaterThan(1000);
    expect(svg).toContain('<svg');
    expect(svg).toContain('viewBox');
  });

  it('creates downloadable data URLs without changing the target', async () => {
    const urls = await generateQrDataUrls(canonical);
    expect(urls.png).toMatch(/^data:image\/png;base64,/);
    expect(urls.svg).toMatch(/^data:image\/svg\+xml;charset=utf-8,/);
    expect(decodeURIComponent(urls.svg)).toContain('<svg');
  });

  it('rejects targets with credentials, query strings, or fragments', async () => {
    await expect(generateQrCode('https://user:pass@makesmile.example/s/abcdefghijklmnopqrstuvwxyz12', 'png')).rejects.toThrow('Invalid QR target');
    await expect(generateQrCode(`${canonical}?private=true`, 'png')).rejects.toThrow('Invalid QR target');
    await expect(generateQrCode(`${canonical}#draft`, 'png')).rejects.toThrow('Invalid QR target');
  });
});
