import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { getOwnedProject, requireUser } from '@/server/authz';
import { passwordSchema } from '@/lib/validation/auth';
import { requireRecentPassword } from '@/server/reauthentication';
import { assertSameOrigin, HttpError, noStoreJson, readJsonBody, routeErrorResponse } from '@/server/http';
import { parseProjectId } from '@/server/editor';
import { createSupabaseServiceClient } from '@/server/supabase/service';

type RouteContext = { params: Promise<{ projectId: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const user = await requireUser();
    const projectId = parseProjectId((await context.params).projectId);
    const body = z.object({ confirmation: z.literal('DELETE_PROJECT'), password: passwordSchema }).strict().parse(await readJsonBody(request, 2_048));
    await requireRecentPassword(request, user, body.password);
    await getOwnedProject(projectId);
    const service = createSupabaseServiceClient();
    if (!service) throw new HttpError(503, 'Privileged deletion storage is not configured');
    const { data, error } = await service.rpc('queue_project_deletion', {
      p_project_id: projectId, p_reason: 'manual', p_user_id: user.id,
    });
    if (error || !data) throw new HttpError(503, 'Project deletion could not be queued');
    return noStoreJson({ queued: true, confirmation: body.confirmation, jobId: data }, { status: 202 });
  } catch (error) {
    return routeErrorResponse(error);
  }
}
