import { NextResponse, type NextRequest } from 'next/server';
import { createSupabaseServerClient } from '@/server/supabase/server';
import { assertSameOrigin, getRequestOrigin } from '@/server/http';

function redirect(request: NextRequest, path: string) {
  const response = NextResponse.redirect(new URL(path, getRequestOrigin(request)), 303);
  response.headers.set('Cache-Control', 'private, no-store, max-age=0');
  return response;
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const supabase = await createSupabaseServerClient();
    if (!supabase) return redirect(request, '/login?error=configuration');
    const { error } = await supabase.auth.signOut();
    if (error) return redirect(request, '/login?error=signout');
    return redirect(request, '/');
  } catch {
    return redirect(request, '/login?error=signout');
  }
}
