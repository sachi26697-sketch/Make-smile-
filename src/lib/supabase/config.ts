export function getSupabasePublicConfig() {
  return {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    key: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  };
}

export function isSupabaseConfigured() {
  const { url, key } = getSupabasePublicConfig();
  return Boolean(url && key);
}

/**
 * Server sessions are HTTP-only. An explicitly HTTP canonical URL is useful for
 * local production builds; HTTPS deployments remain Secure by default.
 */
function isExplicitLocalHttp(appUrl: string | undefined) {
  if (!appUrl) return false;
  try {
    const url = new URL(appUrl);
    return url.protocol === 'http:' && ['localhost', '127.0.0.1', '0.0.0.0', '[::1]', '::1'].includes(url.hostname);
  } catch {
    return false;
  }
}

export function getSupabaseCookieOptions(httpOnly = true) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  return {
    path: '/',
    sameSite: 'lax' as const,
    httpOnly,
    secure: process.env.NODE_ENV === 'production' && !isExplicitLocalHttp(appUrl),
  };
}
