import type { NextRequest } from 'next/server';
import { recoverySchema } from '@/lib/validation/auth';
import { createSupabaseServerClient } from '@/server/supabase/server';
import { assertSameOrigin, getRequestOrigin, HttpError, noStoreJson, readJsonBody, routeErrorResponse } from '@/server/http';
import { consumeRateLimit, rateLimitKey, withRateLimitHeaders } from '@/server/rate-limit';

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const { email } = recoverySchema.parse(await readJsonBody(request));
    const rate = consumeRateLimit(rateLimitKey(request, 'recovery', email), 3, 60 * 60_000);
    if (!rate.allowed) {
      return withRateLimitHeaders(noStoreJson({ error: 'Too many attempts. Please try again later.' }, { status: 429 }), rate);
    }
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new HttpError(503, 'Authentication is not configured');
    const redirectTo = `${getRequestOrigin(request)}/auth/confirm?next=${encodeURIComponent('/reset-password')}`;
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
    if (error && error.name === 'AuthRetryableFetchError') throw new HttpError(503, 'Authentication is temporarily unavailable');
    // Always use the same response to avoid account enumeration.
    return withRateLimitHeaders(noStoreJson({
      message: 'If an account exists for this email, a password reset link has been sent.',
    }, { status: 202 }), rate);
  } catch (error) {
    return routeErrorResponse(error);
  }
}
