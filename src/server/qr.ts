import QRCode from 'qrcode';
import { z } from 'zod';

export const qrFormatSchema = z.enum(['png', 'svg']);
export type QrFormat = z.infer<typeof qrFormatSchema>;

const qrOptions = {
  errorCorrectionLevel: 'M',
  margin: 4,
  color: { dark: '#28232d', light: '#ffffff' },
} as const;

function assertQrTarget(value: string) {
  let url: URL;
  try { url = new URL(value); } catch { throw new Error('Invalid QR target'); }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error('Invalid QR target');
  }
  return url.toString();
}

/** High-resolution, server-only QR generation; no external image API is used. */
export async function generateQrCode(value: string, format: QrFormat): Promise<Buffer | string> {
  const target = assertQrTarget(value);
  if (format === 'png') {
    return QRCode.toBuffer(target, { ...qrOptions, type: 'png', width: 2048 });
  }
  return QRCode.toString(target, { ...qrOptions, type: 'svg', width: 1024 });
}

/** Data URLs keep the share page self-contained while preserving download formats. */
export async function generateQrDataUrls(value: string) {
  const [png, svg] = await Promise.all([
    generateQrCode(value, 'png'),
    generateQrCode(value, 'svg'),
  ]);
  if (!Buffer.isBuffer(png) || typeof svg !== 'string') throw new Error('QR generation failed');
  return {
    png: `data:image/png;base64,${png.toString('base64')}`,
    svg: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
  };
}
