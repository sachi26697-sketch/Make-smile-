import type { NextRequest } from 'next/server';
import { createSupabaseServerClient } from '@/server/supabase/server';
import { assertSameOrigin, HttpError, noStoreJson, routeErrorResponse } from '@/server/http';

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new HttpError(503, 'Authentication is not configured');
    const { error } = await supabase.auth.signOut();
    if (error) throw new HttpError(500, 'We could not sign you out. Please try again.');
    return noStoreJson({ ok: true });
  } catch (error) {
    return routeErrorResponse(error);
  }
}
