import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/server/authz';
import { passwordSchema } from '@/lib/validation/auth';
import { requireRecentPassword } from '@/server/reauthentication';
import { assertSameOrigin, HttpError, noStoreJson, readJsonBody, routeErrorResponse } from '@/server/http';
import { createSupabaseServiceClient } from '@/server/supabase/service';

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const user = await requireUser();
    const body = z.object({
      scope: z.enum(['projects', 'account']),
      confirmation: z.string().min(1).max(80),
      password: passwordSchema,
    }).strict().parse(await readJsonBody(request, 2_048));
    const expected = body.scope === 'account' ? 'DELETE_ACCOUNT' : 'DELETE_ALL_PROJECTS';
    if (body.confirmation !== expected) throw new HttpError(400, 'Confirmation did not match');
    await requireRecentPassword(request, user, body.password);
    const service = createSupabaseServiceClient();
    if (!service) throw new HttpError(503, 'Privileged deletion storage is not configured');
    if (body.scope === 'account') {
      const { data, error } = await service.rpc('queue_account_deletion', { p_user_id: user.id });
      if (error || !data) throw new HttpError(503, 'Account deletion could not be queued');
      return noStoreJson({ queued: true, scope: 'account', requestId: data }, { status: 202 });
    }
    const { data: projects, error: projectsError } = await service.from('user_projects').select('id').eq('owner_id', user.id);
    if (projectsError) throw new HttpError(503, 'Projects could not be read');
    for (const project of projects ?? []) {
      const { error } = await service.rpc('queue_project_deletion', {
        p_project_id: project.id, p_reason: 'manual', p_user_id: user.id,
      });
      if (error) throw new HttpError(503, 'Project data deletion could not be queued');
    }
    return noStoreJson({ queued: true, scope: 'projects', count: projects?.length ?? 0 }, { status: 202 });
  } catch (error) {
    return routeErrorResponse(error);
  }
}
