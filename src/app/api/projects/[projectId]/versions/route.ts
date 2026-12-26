import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { getEditorProject, listEditorAssets, parseProjectId, requireEditorProject } from '@/server/editor';
import { assertSameOrigin, HttpError, noStoreJson, readJsonBody, routeErrorResponse } from '@/server/http';
import { createSupabaseServerClient } from '@/server/supabase/server';

type RouteContext = { params: Promise<{ projectId: string }> };

async function projectIdFrom(context: RouteContext) {
  return parseProjectId((await context.params).projectId);
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const projectId = await projectIdFrom(context);
    await requireEditorProject(projectId);
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new HttpError(503, 'Authentication is not configured');
    const { data, error } = await supabase
      .from('project_versions')
      .select('id, version_number, title, status, created_at')
      .eq('project_id', projectId)
      .order('version_number', { ascending: false })
      .limit(50);
    if (error) throw new HttpError(503, 'Version history is unavailable');
    return noStoreJson({
      versions: (data ?? []).map((version) => ({
        id: version.id,
        versionNumber: version.version_number,
        title: version.title,
        status: version.status,
        createdAt: version.created_at,
      })),
    });
  } catch (error) {
    return routeErrorResponse(error);
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const projectId = await projectIdFrom(context);
    const body = z.object({ versionId: z.string().uuid() }).strict().parse(await readJsonBody(request, 2_048));
    await requireEditorProject(projectId);
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new HttpError(503, 'Authentication is not configured');
    const { data, error } = await supabase.rpc('restore_editor_version', {
      p_project_id: projectId,
      p_version_id: body.versionId,
    });
    if (error || data !== projectId) throw new HttpError(400, 'This version could not be restored');
    // Return fresh owner-checked data so the client never trusts a stale tab.
    const project = await getEditorProject(projectId);
    const assets = await listEditorAssets(project);
    return noStoreJson({
      restored: true,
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
