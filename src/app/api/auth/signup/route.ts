import type { NextRequest } from 'next/server';
import { signupSchema } from '@/lib/validation/auth';
import { safeNextPath } from '@/lib/utils/navigation';
import { createSupabaseServerClient } from '@/server/supabase/server';
import { assertSameOrigin, getRequestOrigin, HttpError, noStoreJson, readJsonBody, routeErrorResponse } from '@/server/http';
import { consumeRateLimit, rateLimitKey, withRateLimitHeaders } from '@/server/rate-limit';

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const input = signupSchema.parse(await readJsonBody(request));
    const next = safeNextPath(input.next);
    const rate = consumeRateLimit(rateLimitKey(request, 'signup', input.email), 5, 15 * 60_000);
    if (!rate.allowed) {
      return withRateLimitHeaders(noStoreJson({ error: 'Too many attempts. Please try again later.' }, { status: 429 }), rate);
    }
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new HttpError(503, 'Authentication is not configured');
    const redirectTo = `${getRequestOrigin(request)}/auth/confirm?next=${encodeURIComponent(next)}`;
    const { data, error } = await supabase.auth.signUp({
      email: input.email,
      password: input.password,
      options: { emailRedirectTo: redirectTo },
    });
    if (error && error.name === 'AuthRetryableFetchError') throw new HttpError(503, 'Authentication is temporarily unavailable');
    // Do not reveal whether an email already has an account.
    const authenticated = !error && Boolean(data.session);
    return withRateLimitHeaders(noStoreJson({
      message: authenticated ? 'Your account is ready.' : 'If this email can be registered, check your inbox to confirm it.',
      authenticated,
      next,
    }, { status: authenticated ? 200 : 202 }), rate);
  } catch (error) {
    return routeErrorResponse(error);
  }
}
