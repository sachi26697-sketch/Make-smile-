import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { publicationSlugSchema } from '@/lib/publishing';
import { parseProjectId } from '@/server/editor';
import { HttpError, routeErrorResponse } from '@/server/http';
import { requireUser } from '@/server/authz';
import { generateQrCode, qrFormatSchema } from '@/server/qr';
import { requireActiveOwnedPublication, requireCanonicalPublicationUrl } from '@/server/publishing';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ projectId: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireUser();
    const projectId = parseProjectId((await context.params).projectId);
    const format = qrFormatSchema.parse(request.nextUrl.searchParams.get('format') ?? 'png');
    const download = request.nextUrl.searchParams.get('download');
    if (download !== null && download !== '1') throw new HttpError(400, 'Invalid QR download option');
    const { publication } = await requireActiveOwnedPublication(projectId, user.id);
    if (!publication) throw new HttpError(404, 'Published website not found');
    const slug = publicationSlugSchema.parse(publication.slug);
    const publicUrl = requireCanonicalPublicationUrl(slug);
    const output = await generateQrCode(publicUrl, format);
    const body = format === 'png' && Buffer.isBuffer(output) ? new Uint8Array(output) : output;
    const extension = format === 'png' ? 'png' : 'svg';
    const disposition = download === '1' ? 'attachment' : 'inline';
    return new Response(body as BodyInit, {
      headers: {
        'Content-Type': format === 'png' ? 'image/png' : 'image/svg+xml; charset=utf-8',
        'Content-Disposition': `${disposition}; filename="make-smile-${slug}.${extension}"`,
        'Cache-Control': 'private, no-store, max-age=0',
        Pragma: 'no-cache',
        Expires: '0',
        'X-Robots-Tag': 'noindex, nofollow',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': format === 'svg' ? "default-src 'none'; style-src 'unsafe-inline'" : "default-src 'none'; sandbox",
      },
    });
  } catch (error) {
    const response = routeErrorResponse(error);
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
    response.headers.set('Cache-Control', 'private, no-store, max-age=0');
    return response;
  }
}
