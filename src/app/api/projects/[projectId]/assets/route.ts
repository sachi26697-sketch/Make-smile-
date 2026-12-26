import { randomUUID } from 'node:crypto';
import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { assetExtension, MAX_ASSET_BYTES, validateAudioAsset, validateImageAsset } from '@/lib/validation/assets';
import { getOwnedProject, requireActiveEntitlement } from '@/server/authz';
import { createSupabaseServerClient } from '@/server/supabase/server';
import { assertSameOrigin, HttpError, noStoreJson, routeErrorResponse } from '@/server/http';

const projectIdSchema = z.string().uuid();
const maxRequestBytes = MAX_ASSET_BYTES + 65_536;
type RouteContext = { params: Promise<{ projectId: string }> };

async function projectIdFrom(context: RouteContext) {
  const { projectId } = await context.params;
  return projectIdSchema.parse(projectId);
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const projectId = await projectIdFrom(context);
    const project = await getOwnedProject(projectId);
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new HttpError(503, 'Authentication is not configured');
    const { data, error } = await supabase
      .from('project_assets')
      .select('id, storage_path, media_type, byte_size, created_at')
      .eq('project_id', projectId)
      .eq('uploaded_by', project.owner_id)
      .order('created_at', { ascending: false });
    if (error) throw new HttpError(503, 'Asset access is unavailable');
    return noStoreJson({ assets: data ?? [] });
  } catch (error) {
    return routeErrorResponse(error);
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const projectId = await projectIdFrom(context);
    const project = await getOwnedProject(projectId);
    await requireActiveEntitlement(projectId);
    const contentLength = Number(request.headers.get('content-length') ?? 0);
    if (contentLength > maxRequestBytes) throw new HttpError(413, 'Upload is too large');

    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      throw new HttpError(400, 'Invalid upload form');
    }
    const files = form.getAll('file');
    if (files.length !== 1 || !(files[0] instanceof File)) throw new HttpError(400, 'Choose one image or audio file to upload');
    const file = files[0];
    const bytes = new Uint8Array(await file.arrayBuffer());
    const validation = file.type.startsWith('audio/')
      ? validateAudioAsset(file.type, file.size, bytes)
      : validateImageAsset(file.type, file.size, bytes);
    if (!validation.ok) throw new HttpError(400, validation.error);

    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new HttpError(503, 'Authentication is not configured');
    const path = `${project.owner_id}/${projectId}/${randomUUID()}.${assetExtension(validation.mediaType)}`;
    const { error: uploadError } = await supabase.storage.from('project-assets').upload(path, bytes, {
      contentType: validation.mediaType,
      upsert: false,
    });
    if (uploadError) throw new HttpError(403, 'Asset upload was not authorized');

    const { data: assetId, error: registerError } = await supabase.rpc('register_project_asset', {
      p_project_id: projectId,
      p_storage_path: path,
      p_media_type: validation.mediaType,
      p_byte_size: file.size,
    });
    if (registerError || typeof assetId !== 'string') {
      await supabase.storage.from('project-assets').remove([path]);
      throw new HttpError(500, 'We could not save the asset. Please try again.');
    }
    return noStoreJson({
      asset: { id: assetId, path, mediaType: validation.mediaType, byteSize: file.size },
    }, { status: 201 });
  } catch (error) {
    return routeErrorResponse(error);
  }
}
