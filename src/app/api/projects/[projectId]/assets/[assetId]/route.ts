import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { getOwnedProject, requireActiveEntitlement } from '@/server/authz';
import { assertSameOrigin, HttpError, noStoreJson, readJsonBody, routeErrorResponse } from '@/server/http';
import { authorizeEditorDraft, parseProjectId } from '@/server/editor';
import { createSupabaseServerClient } from '@/server/supabase/server';

type RouteContext = { params: Promise<{ projectId: string; assetId: string }> };

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const { projectId: rawProjectId, assetId: rawAssetId } = await context.params;
    const projectId = parseProjectId(rawProjectId);
    const assetId = z.string().uuid().parse(rawAssetId);
    const project = await getOwnedProject(projectId);
    await requireActiveEntitlement(projectId);
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new HttpError(503, 'Authentication is not configured');
    const { data: asset, error } = await supabase
      .from('project_assets')
      .select('id, storage_path, media_type')
      .eq('id', assetId)
      .eq('project_id', projectId)
      .eq('uploaded_by', project.owner_id)
      .maybeSingle();
    if (error) throw new HttpError(503, 'Asset access is unavailable');
    if (!asset) throw new HttpError(404, 'Asset not found');
    const { data: bytes, error: downloadError } = await supabase.storage
      .from('project-assets')
      .download(asset.storage_path);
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
    return routeErrorResponse(error);
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const { projectId: rawProjectId, assetId: rawAssetId } = await context.params;
    const projectId = parseProjectId(rawProjectId);
    const assetId = z.string().uuid().parse(rawAssetId);
    const body = z.object({ draft: z.unknown() }).strict().parse(await readJsonBody(request, 1_048_576));
    const { project, draft } = await authorizeEditorDraft(projectId, body.draft);
    const stillReferenced = draft.settings.images.some((image) => image.assetId === assetId)
      || draft.settings.audio.asset?.assetId === assetId;
    if (stillReferenced) throw new HttpError(400, 'Remove the asset from the draft before deleting it');
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new HttpError(503, 'Authentication is not configured');
    const { error: publishedAssetError } = await supabase.rpc('assert_asset_not_published', {
      p_project_id: projectId,
      p_asset_id: assetId,
    });
    if (publishedAssetError) {
      if (publishedAssetError.message.includes('published website')) {
        throw new HttpError(409, 'This asset is used by the published website. Publish a revision without it before deleting the upload.');
      }
      throw new HttpError(503, 'Published-media protection is unavailable');
    }
    const { error: saveError } = await supabase.rpc('save_editor_project', {
      p_project_id: projectId,
      p_title: draft.title,
      p_content: draft.content,
      p_settings: draft.settings,
      p_create_version: false,
    });
    if (saveError) throw new HttpError(503, 'The draft could not be updated before deletion');
    // Remove the bytes first. If Storage fails, metadata remains available for
    // a safe retry instead of becoming an untracked orphan.
    const { data: asset, error: assetError } = await supabase
      .from('project_assets')
      .select('id, storage_path')
      .eq('id', assetId)
      .eq('project_id', projectId)
      .eq('uploaded_by', project.owner_id)
      .maybeSingle();
    if (assetError) throw new HttpError(503, 'Asset access is unavailable');
    if (!asset) return noStoreJson({ deleted: true, id: assetId, alreadyDeleted: true });
    const { error: storageError } = await supabase.storage.from('project-assets').remove([asset.storage_path]);
    if (storageError) throw new HttpError(503, 'Storage cleanup failed; asset metadata was retained for retry');
    const { error: deleteError } = await supabase.rpc('delete_project_asset', {
      p_project_id: projectId,
      p_asset_id: assetId,
    });
    if (deleteError) throw new HttpError(503, 'Storage object was removed, but asset metadata cleanup needs attention');
    return noStoreJson({ deleted: true, id: assetId });
  } catch (error) {
    return routeErrorResponse(error);
  }
}
