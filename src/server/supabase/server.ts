import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { getSupabaseCookieOptions, getSupabasePublicConfig } from '@/lib/supabase/config';

export async function createSupabaseServerClient() {
  const { url, key } = getSupabasePublicConfig();
  if (!url || !key) return null;
  const cookieStore = await cookies();
  return createServerClient(url, key, {
    cookieOptions: getSupabaseCookieOptions(true),
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Server Components cannot write cookies; proxy.ts refreshes them.
        }
      },
    },
  });
}

export async function getCurrentUser() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { user: null, configured: false, error: null as string | null };
  const { data, error } = await supabase.auth.getUser();
  return {
    user: error ? null : data.user,
    configured: true,
    error: error ? 'invalid_session' : null,
  };
}
