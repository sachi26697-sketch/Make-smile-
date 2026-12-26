import { createBrowserClient } from '@supabase/ssr';
import { getSupabaseCookieOptions, getSupabasePublicConfig, isSupabaseConfigured } from './config';

export { isSupabaseConfigured } from './config';

/**
 * Browser clients are for public data only. Auth sessions are created and
 * refreshed by server routes with HTTP-only cookies, never browser storage.
 */
export function createBrowserSupabase() {
  const { url, key } = getSupabasePublicConfig();
  if (!url || !key) return null;
  return createBrowserClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    cookieOptions: getSupabaseCookieOptions(false),
  });
}
