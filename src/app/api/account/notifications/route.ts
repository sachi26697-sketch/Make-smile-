import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/server/authz';
import { assertSameOrigin, HttpError, noStoreJson, readJsonBody, routeErrorResponse } from '@/server/http';
import { createSupabaseServerClient } from '@/server/supabase/server';
import { createSupabaseServiceClient } from '@/server/supabase/service';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await requireUser();
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new HttpError(503, 'Authentication is not configured');
    const { data, error } = await supabase.from('notifications').select('id, type, title, body, read_at, created_at').eq('user_id', user.id).order('created_at', { ascending: false }).limit(50);
    if (error) throw new HttpError(503, 'Notifications are unavailable');
    return noStoreJson({ notifications: data ?? [] });
  } catch (error) { return routeErrorResponse(error); }
}

export async function PATCH(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const user = await requireUser();
    const body = z.object({ id: z.string().uuid() }).strict().parse(await readJsonBody(request, 2_048));
    const service = createSupabaseServiceClient();
    if (!service) throw new HttpError(503, 'Privileged notification storage is not configured');
    const { data, error } = await service.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', body.id).eq('user_id', user.id).select('id').maybeSingle();
    if (error || !data) throw new HttpError(404, 'Notification not found');
    return noStoreJson({ ok: true });
  } catch (error) { return routeErrorResponse(error); }
}
