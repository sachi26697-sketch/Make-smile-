import type { User } from '@supabase/supabase-js';
import { getCurrentUser, createSupabaseServerClient } from '@/server/supabase/server';
import { createSupabaseServiceClient } from '@/server/supabase/service';
import { HttpError } from '@/server/http';

const ADMIN_ALLOWED_EMAIL = 'sachi26698@gmail.com';

export async function requireUser(): Promise<User> {
  const { user, configured } = await getCurrentUser();
  if (!configured) throw new HttpError(503, 'Authentication is not configured');
  if (!user) throw new HttpError(401, 'Authentication required');

  // Auth bans prevent new sessions, while this profile check also invalidates
  // already-issued sessions. PGRST204 means the Phase 7 column has not been
  // deployed yet; other database failures fail closed rather than exposing data.
  const supabase = await createSupabaseServerClient();
  if (supabase) {
    const { data: profile, error } = await supabase
      .from('profiles')
      .select('suspended_at')
      .eq('id', user.id)
      .maybeSingle();
    if (error && error.code !== 'PGRST204') throw new HttpError(503, 'Account status is temporarily unavailable');
    if (profile?.suspended_at) throw new HttpError(403, 'This account is suspended. Contact support for assistance.');
  }
  return user;
}

/** Admin role is read only through the service client after Auth verification. */
export async function requireAdmin(): Promise<User> {
  const user = await requireUser();
  // The approved identity is a second server-side boundary. A missing or
  // different email fails closed before any privileged role lookup.
  if (user.email?.trim().toLowerCase() !== ADMIN_ALLOWED_EMAIL) {
    throw new HttpError(403, 'Administrator access required');
  }
  const service = createSupabaseServiceClient();
  if (!service) throw new HttpError(503, 'Privileged authorization is not configured');
  const { data, error } = await service
    .from('user_roles')
    .select('role')
    .eq('user_id', user.id)
    .eq('role', 'admin')
    .maybeSingle();
  if (error) throw new HttpError(503, 'Privileged authorization is unavailable');
  if (!data) throw new HttpError(403, 'Administrator access required');
  return user;
}

export async function getOwnedProject(projectId: string) {
  const user = await requireUser();
  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new HttpError(503, 'Authentication is not configured');
  const { data, error } = await supabase
    .from('user_projects')
    .select('id, owner_id, template_id, template_version_id, title, status, access_expires_at')
    .eq('id', projectId)
    .eq('owner_id', user.id)
    .maybeSingle();
  if (error) throw new HttpError(503, 'Project access is unavailable');
  if (!data) throw new HttpError(404, 'Project not found');
  return data;
}

/** Request-time entitlement check; a payment row alone never grants access. */
export async function requireActiveEntitlement(projectId: string) {
  await requireUser();
  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new HttpError(503, 'Authentication is not configured');
  const { data, error } = await supabase.rpc('has_active_entitlement', { p_project_id: projectId });
  if (error) throw new HttpError(503, 'Entitlement verification is unavailable');
  if (data !== true) throw new HttpError(403, 'Active editing access required');
}
