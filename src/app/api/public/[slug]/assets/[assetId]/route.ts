import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { HttpError, routeErrorResponse } from '@/server/http';
import { getPublicSite } from '@/server/public-site';
import { createSupabaseServiceClient } from '@/server/supabase/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type RouteContext = { params: Promise<{ slug: string; assetId: string }> };

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const { slug, assetId: rawAssetId } = await context.params;
    const assetId = z.string().uuid().parse(rawAssetId);
    const site = await getPublicSite(slug);
    if (!site) throw new HttpError(404, 'Asset not found');
    const reference = site.settings.images.find((image) => image.assetId === assetId)
      ?? (site.settings.audio.asset?.assetId === assetId ? site.settings.audio.asset : null);
    if (!reference) throw new HttpError(404, 'Asset not found');
    const service = createSupabaseServiceClient();
    if (!service) throw new HttpError(503, 'Public assets are not configured');
    const { data: asset, error } = await service
      .from('project_assets')
      .select('storage_path, media_type')
      .eq('id', assetId)
      .eq('project_id', site.projectId)
      .maybeSingle();
    if (error) throw new HttpError(503, 'Asset access is unavailable');
    if (!asset || asset.media_type !== reference.mediaType) throw new HttpError(404, 'Asset not found');
    const { data: bytes, error: downloadError } = await service.storage.from('project-assets').download(asset.storage_path);
    if (downloadError || !bytes) throw new HttpError(404, 'Asset not found');
    return new Response(bytes, {
      headers: {
        'Content-Type': asset.media_type,
        'Cache-Control': 'private, no-store, max-age=0',
        Pragma: 'no-cache',
        Expires: '0',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
      },
    });
  } catch (error) {
    const response = routeErrorResponse(error);
    if (error instanceof HttpError && (error.status === 404 || error.status === 410)) {
      response.headers.set('X-Robots-Tag', 'noindex, nofollow');
    }
    return response;
  }
}
