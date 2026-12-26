import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { canonicalPublicationUrl, publicationSlugSchema } from '@/lib/publishing';
import { authorizeEditorDraft, parseProjectId } from '@/server/editor';
import { requireUser } from '@/server/authz';
import { assertSameOrigin, HttpError, noStoreJson, readJsonBody, routeErrorResponse } from '@/server/http';
import { generatePublicationSlug, isPublicationSlugConflict, requireCanonicalPublicationUrl } from '@/server/publishing';
import { createSupabaseServiceClient } from '@/server/supabase/service';

export const runtime = 'nodejs';
type RouteContext = { params: Promise<{ projectId: string }> };

const publicationResultSchema = z.object({
  slug: publicationSlugSchema,
  accessExpiresAt: z.string(),
  projectVersionId: z.string().uuid().optional(),
}).passthrough();

function publicationError(error: unknown) {
  const message = error && typeof error === 'object' && 'message' in error ? String(error.message) : '';
  if (message.includes('Active editing access required')) return new HttpError(403, 'Active editing access required');
  if (message.includes('Project not found')) return new HttpError(404, 'Project not found');
  if (message.includes('Project is not available')) return new HttpError(403, 'This project is not available for publishing');
  if (/Invalid|Template|Media|content|settings/i.test(message)) {
    return new HttpError(400, 'The template configuration or media could not be validated');
  }
  return new HttpError(503, 'The project could not be published. Please try again.');
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const projectId = parseProjectId((await context.params).projectId);
    const body = z.object({ draft: z.unknown() }).strict().parse(await readJsonBody(request, 1_048_576));
    const { project, draft } = await authorizeEditorDraft(projectId, body.draft);
    const user = await requireUser();
    if (project.owner_id !== user.id) throw new HttpError(404, 'Project not found');
    const service = createSupabaseServiceClient();
    if (!service) throw new HttpError(503, 'Privileged publishing is not configured');
    // Validate the public origin before the snapshot RPC. A missing canonical
    // domain must fail closed, never silently publish a localhost URL.
    requireCanonicalPublicationUrl();

    let result: z.infer<typeof publicationResultSchema> | null = null;
    // A unique-index collision rolls back the RPC statement. A fresh random
    // candidate can therefore be retried without duplicating project versions.
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const { data, error } = await service.rpc('publish_project_snapshot', {
        p_project_id: projectId,
        p_user_id: user.id,
        p_title: draft.title,
        p_content: draft.content,
        p_settings: draft.settings,
        p_slug: generatePublicationSlug(),
      });
      if (!error && data) {
        const parsed = publicationResultSchema.safeParse(data);
        if (!parsed.success) throw new HttpError(503, 'The publication response was invalid');
        result = parsed.data;
        break;
      }
      if (!isPublicationSlugConflict(error)) throw publicationError(error);
    }
    if (!result) throw new HttpError(503, 'A unique public link could not be created. Please try again.');

    return noStoreJson({
      published: true,
      slug: result.slug,
      url: `/s/${result.slug}`,
      publicUrl: canonicalPublicationUrl(result.slug),
      shareUrl: `/dashboard/projects/${projectId}/share`,
      publicShareUrl: `/share/${result.slug}`,
      qrPngUrl: `/api/projects/${projectId}/qr?format=png`,
      qrSvgUrl: `/api/projects/${projectId}/qr?format=svg`,
      accessExpiresAt: result.accessExpiresAt,
    }, { status: 201 });
  } catch (error) {
    return routeErrorResponse(error);
  }
}
