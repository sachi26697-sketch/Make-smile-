import type { User } from '@supabase/supabase-js';
import { createClient } from '@supabase/supabase-js';
import type { NextRequest } from 'next/server';
import { getSupabasePublicConfig } from '@/lib/supabase/config';
import { HttpError } from '@/server/http';
import { consumeRateLimit, rateLimitKey } from '@/server/rate-limit';

/**
 * Verify a fresh password without replacing the browser's existing session.
 * The caller has already verified the user with Auth; the returned user ID must
 * still match so a credential for another account cannot authorize deletion.
 */
export async function requireRecentPassword(request: NextRequest, user: User, password: string) {
  const rate = consumeRateLimit(rateLimitKey(request, 'destructive-reauth', user.id), 5, 15 * 60_000);
  if (!rate.allowed) throw new HttpError(429, 'Too many reauthentication attempts. Please try again later.');
  if (!user.email) throw new HttpError(400, 'Password reauthentication requires an email account');
  const { url, key } = getSupabasePublicConfig();
  if (!url || !key) throw new HttpError(503, 'Authentication is not configured');

  const verifier = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await verifier.auth.signInWithPassword({ email: user.email, password });
  if (error || data.user?.id !== user.id) {
    throw new HttpError(401, 'Password reauthentication failed');
  }
}
