import type { NextRequest } from 'next/server';
import { loginSchema } from '@/lib/validation/auth';
import { safeNextPath } from '@/lib/utils/navigation';
import { createSupabaseServerClient } from '@/server/supabase/server';
import { assertSameOrigin, HttpError, noStoreJson, readJsonBody, routeErrorResponse } from '@/server/http';
import { consumeRateLimit, rateLimitKey, withRateLimitHeaders } from '@/server/rate-limit';

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const input = loginSchema.parse(await readJsonBody(request));
    const next = safeNextPath(input.next);
    const rate = consumeRateLimit(rateLimitKey(request, 'login', input.email), 10, 15 * 60_000);
    if (!rate.allowed) {
      return withRateLimitHeaders(noStoreJson({ error: 'Too many attempts. Please try again later.' }, { status: 429 }), rate);
    }
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new HttpError(503, 'Authentication is not configured');
    const { error } = await supabase.auth.signInWithPassword({ email: input.email, password: input.password });
    if (error) {
      if (error.name === 'AuthRetryableFetchError') throw new HttpError(503, 'Authentication is temporarily unavailable');
      return withRateLimitHeaders(noStoreJson({ error: 'Email or password is incorrect.' }, { status: 401 }), rate);
    }
    return withRateLimitHeaders(noStoreJson({ ok: true, next }), rate);
  } catch (error) {
    return routeErrorResponse(error);
  }
}
