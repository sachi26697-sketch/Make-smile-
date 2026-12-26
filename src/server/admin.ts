import type { AdminMetrics, AdminOverview, AdminRow } from '@/lib/admin/types';
import { requireAdmin } from '@/server/authz';
import { HttpError } from '@/server/http';
import { createSupabaseServiceClient } from '@/server/supabase/service';

export type { AdminMetrics, AdminOverview, AdminRow } from '@/lib/admin/types';
export type { AdminPage, AdminResourceName } from '@/lib/admin/types';

type ServiceClient = NonNullable<ReturnType<typeof createSupabaseServiceClient>>;
type QueryResult<T> = { data: T | null; error: unknown };

function rows<T>(result: QueryResult<T[]>): T[] {
  if (result.error) throw new HttpError(503, 'Administrative data is temporarily unavailable');
  return (result.data ?? []) as T[];
}

async function countRows(
  service: ServiceClient,
  table: string,
  filters: readonly (readonly [string, string | readonly string[]])[] = [],
): Promise<number> {
  let query: any = service.from(table).select('*', { count: 'exact', head: true });
  for (const [column, value] of filters) {
    if (Array.isArray(value) && value.length === 0) return 0;
    query = Array.isArray(value) ? query.in(column, value) : query.eq(column, value);
  }
  const { count, error } = await query;
  if (error || typeof count !== 'number' || !Number.isFinite(count) || count < 0) {
    throw new HttpError(503, 'Administrative metrics are temporarily unavailable');
  }
  return count;
}

/** Real operational counts and recent records. No dashboard statistic is a constant. */
export async function getAdminOverview(): Promise<AdminOverview> {
  await requireAdmin();
  const service = createSupabaseServiceClient();
  if (!service) throw new HttpError(503, 'Privileged administration is not configured');

  const [
    ordersResult, paymentsResult, entitlementsResult, projectsResult, deletionJobsResult, plansResult,
    users, projects, publishedSites, templates, orders, payments, support, admins, auditEvents,
    auditResult, categoriesResult, recentSupportResult, capturedResult,
  ] = await Promise.all([
    service.from('orders').select('id, user_id, project_id, plan_id, provider_order_id, amount_paise, currency, status, duration_seconds, created_at, paid_at').order('created_at', { ascending: false }).limit(100),
    service.from('payments').select('id, order_id, user_id, provider_payment_id, amount_paise, currency, status, signature_verified_at, captured_at, created_at').order('created_at', { ascending: false }).limit(100),
    service.from('access_entitlements').select('id, project_id, user_id, payment_id, order_id, plan_id, amount_paise, starts_at, expires_at, status').order('created_at', { ascending: false }).limit(100),
    service.from('user_projects').select('id, owner_id, title, status, access_expires_at, updated_at').order('updated_at', { ascending: false }).limit(100),
    service.from('deletion_jobs').select('id, project_id, user_id, reason, status, attempts, last_error, execute_after, requested_at, completed_at').order('requested_at', { ascending: false }).limit(100),
    service.from('plans').select('id, name, amount_paise, currency, duration_seconds, active').order('amount_paise', { ascending: true }),
    countRows(service, 'profiles'),
    countRows(service, 'user_projects'),
    countRows(service, 'published_sites', [['status', 'active']]),
    countRows(service, 'templates'),
    countRows(service, 'orders'),
    countRows(service, 'payments'),
    countRows(service, 'support_requests', [['status', ['open', 'in_progress']]]),
    countRows(service, 'user_roles', [['role', 'admin']]),
    countRows(service, 'admin_audit_logs'),
    service.from('admin_audit_logs').select('id, actor_id, action, entity_type, entity_id, metadata, created_at').order('created_at', { ascending: false }).limit(20),
    service.from('categories').select('id, slug, name, description, sort_order, is_active').order('sort_order', { ascending: true }),
    service.from('support_requests').select('id, user_id, subject, status, created_at, updated_at').order('created_at', { ascending: false }).limit(10),
    service.from('payments').select('amount_paise').eq('status', 'captured'),
  ]);

  const metrics: AdminMetrics = {
    users,
    projects,
    publishedSites,
    templates,
    orders,
    payments,
    support,
    admins,
    capturedRevenuePaise: rows(capturedResult).reduce((sum, row) => sum + (typeof row.amount_paise === 'number' ? row.amount_paise : 0), 0),
    auditEvents,
  };

  return {
    metrics,
    recentActivity: rows(auditResult),
    recentProjects: rows(projectsResult),
    recentSupport: rows(recentSupportResult),
    orders: rows(ordersResult),
    payments: rows(paymentsResult),
    entitlements: rows(entitlementsResult),
    projects: rows(projectsResult),
    deletionJobs: rows(deletionJobsResult),
    plans: rows(plansResult),
    categories: rows(categoriesResult),
    generatedAt: new Date().toISOString(),
  };
}
