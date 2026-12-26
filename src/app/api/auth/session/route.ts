import { getCurrentUser } from '@/server/supabase/server';
import { noStoreJson } from '@/server/http';

export async function GET() {
  const { user, configured } = await getCurrentUser();
  return noStoreJson({
    configured,
    user: user ? { id: user.id, email: user.email ?? null } : null,
  });
}
