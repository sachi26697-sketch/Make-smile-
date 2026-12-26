import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { getSupabaseCookieOptions, getSupabasePublicConfig } from '@/lib/supabase/config';
import { getPublicSiteAvailability } from '@/server/public-site';

function publicStatusResponse(status: 404 | 410 | 503) {
  const title = status === 410 ? 'This memory is no longer available' : status === 404 ? 'Page not found' : 'Temporarily unavailable';
  const message = status === 410
    ? 'The publishing access for this shared memory has expired or been disabled.'
    : status === 404
      ? 'This shared memory does not exist or has been deleted.'
      : 'The public page could not be checked. Please try again later.';
  return new NextResponse(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${title}</title></head><body><main><h1>${title}</h1><p>${message}</p></main></body></html>`, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'private, no-store, max-age=0',
      Pragma: 'no-cache',
      Expires: '0',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}

async function publicSiteResponse(request: NextRequest) {
  const match = /^\/(?:s|share)\/([^/]+)\/?$/.exec(request.nextUrl.pathname);
  if (!match) return null;
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(match[1])) return publicStatusResponse(404);
  try {
    const availability = await getPublicSiteAvailability(match[1]);
    if (availability === 'available') return null;
    if (availability === 'gone') return publicStatusResponse(410);
    if (availability === 'not_found') return publicStatusResponse(404);
    return publicStatusResponse(503);
  } catch {
    // Do not turn a database/provider outage into a false 404 or 410.
    return publicStatusResponse(503);
  }
}

export async function proxy(request: NextRequest) {
  const publicResponse = await publicSiteResponse(request);
  if (publicResponse) return publicResponse;

  let response = NextResponse.next({ request });
  const { url, key } = getSupabasePublicConfig();
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookieOptions: getSupabaseCookieOptions(true),
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([name, value]) => response.headers.set(name, value));
      },
    },
  });

  // Verify with Auth and propagate refreshed cookies to request and response.
  await supabase.auth.getUser();
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
};
