import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { authorizeEditorDraft, getEditorProject, listEditorAssets, parseProjectId } from '@/server/editor';
import { assertSameOrigin, HttpError, noStoreJson, readJsonBody, routeErrorResponse } from '@/server/http';
import { createSupabaseServerClient } from '@/server/supabase/server';

type RouteContext = { params: Promise<{ projectId: string }> };

async function projectIdFrom(context: RouteContext) {
  return parseProjectId((await context.params).projectId);
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const projectId = await projectIdFrom(context);
    const project = await getEditorProject(projectId);
    const assets = await listEditorAssets(project);
    return noStoreJson({
      project: {
        id: project.id,
        title: project.title,
        templateSlug: project.template_slug,
        templateVersion: project.template_version_number,
        content: project.content,
        settings: project.settings,
        status: project.status,
        accessExpiresAt: project.access_expires_at,
        updatedAt: project.updated_at,
        canEdit: project.canEdit,
      },
      assets: assets.map((asset) => ({
        id: asset.id,
        path: asset.storage_path,
        mediaType: asset.media_type,
        byteSize: asset.byte_size,
        createdAt: asset.created_at,
      })),
    });
  } catch (error) {
    return routeErrorResponse(error);
  }
}

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const projectId = await projectIdFrom(context);
    const envelope = z.object({
      draft: z.unknown(),
      mode: z.enum(['autosave', 'manual']),
    }).strict().parse(await readJsonBody(request, 1_048_576));
    const { draft } = await authorizeEditorDraft(projectId, envelope.draft);
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new HttpError(503, 'Authentication is not configured');
    const { data: savedProjectId, error } = await supabase.rpc('save_editor_project', {
      p_project_id: projectId,
      p_title: draft.title,
      p_content: draft.content,
      p_settings: draft.settings,
      p_create_version: envelope.mode === 'manual',
    });
    if (error || savedProjectId !== projectId) throw new HttpError(503, 'Your draft could not be saved. Please try again.');
    return noStoreJson({
      saved: true,
      mode: envelope.mode,
      projectId,
      savedAt: new Date().toISOString(),
    });
  } catch (error) {
    return routeErrorResponse(error);
  }
}
