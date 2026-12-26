import type { NextRequest } from 'next/server';
import { resetPasswordSchema } from '@/lib/validation/auth';
import { createSupabaseServerClient } from '@/server/supabase/server';
import { assertSameOrigin, HttpError, noStoreJson, readJsonBody, routeErrorResponse } from '@/server/http';
import { requireUser } from '@/server/authz';
import { consumeRateLimit, rateLimitKey, withRateLimitHeaders } from '@/server/rate-limit';

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const input = resetPasswordSchema.parse(await readJsonBody(request));
    const user = await requireUser();
    const rate = consumeRateLimit(rateLimitKey(request, 'reset-password', user.id), 5, 15 * 60_000);
    if (!rate.allowed) {
      return withRateLimitHeaders(noStoreJson({ error: 'Too many attempts. Please try again later.' }, { status: 429 }), rate);
    }
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new HttpError(503, 'Authentication is not configured');
    const { error } = await supabase.auth.updateUser({ password: input.password });
    if (error) {
      if (error.name === 'AuthRetryableFetchError') throw new HttpError(503, 'Authentication is temporarily unavailable');
      return withRateLimitHeaders(noStoreJson({ error: 'We could not update your password. Please try again.' }, { status: 400 }), rate);
    }
    return withRateLimitHeaders(noStoreJson({ ok: true }), rate);
  } catch (error) {
    return routeErrorResponse(error);
  }
}
