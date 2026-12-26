import { adminResourceNames, type AdminPage, type AdminResourceName, type AdminRow } from '@/lib/admin/types';
import { HttpError } from '@/server/http';
import { createSupabaseServiceClient } from '@/server/supabase/service';

type ServiceClient = NonNullable<ReturnType<typeof createSupabaseServiceClient>>;

type ResourceDefinition = {
  table: string;
  select: string;
  search: readonly string[];
  statusColumn?: string;
  statuses?: readonly string[];
  order: string;
  ascending?: boolean;
};

const projectStatus = ['draft', 'published', 'expired', 'deletion_pending'] as const;
const definitions: Record<AdminResourceName, ResourceDefinition> = {
  users: {
    table: 'admin_user_directory',
    select: 'id, email, created_at, last_sign_in_at, banned_until, display_name, suspended_at, suspension_reason, roles, is_admin',
    search: ['email', 'display_name'], order: 'created_at',
  },
  templates: {
    table: 'templates',
    select: 'id, category_id, slug, name, description, short_description, thumbnail_path, preview_image_alt, preview_route, demo_route, status, featured, added_order, popularity_rank, interaction, metadata_source, current_version_id, created_at, updated_at, category:categories(slug, name)',
    search: ['name', 'slug', 'description'], statusColumn: 'status', statuses: ['draft', 'published', 'archived'], order: 'updated_at',
  },
  categories: {
    table: 'categories', select: 'id, slug, name, description, sort_order, is_active, created_at, updated_at',
    search: ['name', 'slug'], order: 'sort_order', ascending: true,
  },
  versions: {
    table: 'template_versions',
    select: 'id, template_id, version_number, configuration, status, demo_content, renderer_key, created_at, updated_at, template:templates(slug, name), schema:template_schemas(content_schema, editable_fields, customization_schema)',
    search: [], statusColumn: 'status', statuses: ['draft', 'published', 'archived'], order: 'created_at',
  },
  schemas: {
    table: 'template_schemas', select: 'id, template_version_id, content_schema, editable_fields, customization_schema, created_at, updated_at, version:template_versions(status, version_number)',
    search: [], order: 'created_at',
  },
  projects: {
    table: 'user_projects', select: 'id, owner_id, template_id, template_version_id, title, status, access_expires_at, published_at, disabled_at, created_at, updated_at',
    search: ['title'], statusColumn: 'status', statuses: projectStatus, order: 'updated_at',
  },
  designs: {
    table: 'user_projects', select: 'id, owner_id, template_id, template_version_id, title, content, settings, status, created_at, updated_at',
    search: ['title'], statusColumn: 'status', statuses: projectStatus, order: 'updated_at',
  },
  websites: {
    table: 'published_sites', select: 'id, project_id, project_version_id, slug, status, access_expires_at, published_at, disabled_at, created_at, updated_at',
    search: ['slug'], statusColumn: 'status', statuses: ['active', 'disabled', 'deleted'], order: 'published_at',
  },
  payments: {
    table: 'payments', select: 'id, order_id, user_id, provider_payment_id, amount_paise, currency, status, signature_verified_at, captured_at, created_at, updated_at',
    search: ['provider_payment_id'], statusColumn: 'status', statuses: ['created', 'pending', 'verified', 'captured', 'failed', 'refunded'], order: 'created_at',
  },
  orders: {
    table: 'orders', select: 'id, user_id, project_id, plan_id, provider_order_id, amount_paise, currency, status, duration_seconds, created_at, paid_at, updated_at',
    search: ['provider_order_id'], statusColumn: 'status', statuses: ['pending', 'paid', 'failed', 'cancelled', 'refunded'], order: 'created_at',
  },
  entitlements: {
    table: 'access_entitlements', select: 'id, project_id, user_id, payment_id, order_id, plan_id, amount_paise, currency, starts_at, expires_at, status, created_at, updated_at',
    search: ['plan_id'], statusColumn: 'status', statuses: ['pending', 'active', 'expired', 'revoked'], order: 'created_at',
  },
  plans: {
    table: 'plans', select: 'id, name, amount_paise, currency, duration_seconds, active, created_at, updated_at',
    search: ['id', 'name'], order: 'amount_paise', ascending: true,
  },
  support: {
    table: 'support_requests', select: 'id, user_id, subject, message, status, admin_note, assigned_admin_id, resolved_at, created_at, updated_at',
    search: ['subject', 'message'], statusColumn: 'status', statuses: ['open', 'in_progress', 'resolved', 'closed'], order: 'created_at',
  },
  security: {
    table: 'razorpay_webhook_events', select: 'id, event_type, processing_status, order_id, payment_id, provider_payment_id, error, created_at, processed_at, updated_at',
    search: ['id', 'provider_payment_id'], statusColumn: 'processing_status', statuses: ['processing', 'processed', 'failed', 'ignored'], order: 'created_at',
  },
  logs: {
    table: 'deletion_logs', select: 'id, deletion_job_id, project_id, user_id, action, status, details, created_at, updated_at',
    search: ['action'], statusColumn: 'status', statuses: ['started', 'completed', 'failed'], order: 'created_at',
  },
  audit: {
    table: 'admin_audit_logs', select: 'id, actor_id, action, entity_type, entity_id, metadata, created_at, updated_at',
    search: ['action', 'entity_type', 'entity_id'], order: 'created_at',
  },
  assets: {
    table: 'project_assets', select: 'id, project_id, uploaded_by, bucket_id, storage_path, media_type, byte_size, created_at, updated_at',
    search: ['storage_path', 'media_type'], order: 'created_at',
  },
  deletions: {
    table: 'deletion_jobs', select: 'id, project_id, user_id, reason, status, attempts, last_error, execute_after, requested_at, completed_at, created_at, updated_at',
    search: [], statusColumn: 'status', statuses: ['pending', 'claimed', 'deleting_media', 'deleting_rows', 'completed', 'failed'], order: 'requested_at',
  },
};

export function isAdminResource(value: string): value is AdminResourceName {
  return (adminResourceNames as readonly string[]).includes(value);
}

export type AdminResourceQuery = { page: number; pageSize: number; search: string; status: string };

export function parseAdminResourceQuery(searchParams: URLSearchParams): { resource: AdminResourceName; query: AdminResourceQuery } {
  const resource = searchParams.get('resource') ?? '';
  if (!isAdminResource(resource)) throw new HttpError(400, 'Unknown administrative resource');
  const page = Number(searchParams.get('page') ?? '1');
  const pageSize = Number(searchParams.get('pageSize') ?? '10');
  if (!Number.isInteger(page) || page < 1 || page > 10_000 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 50) {
    throw new HttpError(400, 'Invalid pagination');
  }
  const search = (searchParams.get('search') ?? '').trim().slice(0, 80);
  // PostgREST or() uses reserved punctuation. Search is intentionally a plain
  // text contains operation, not a caller-supplied filter expression.
  const safeSearch = search.replace(/[^\p{L}\p{N} _-]/gu, '');
  const status = (searchParams.get('status') ?? '').trim().slice(0, 40);
  const definition = definitions[resource];
  if (status && definition.statuses && !(definition.statuses as readonly string[]).includes(status)) {
    throw new HttpError(400, 'Invalid status filter');
  }
  if (status && !definition.statuses) {
    const specialStatuses = resource === 'users'
      ? ['active', 'suspended', 'admin']
      : resource === 'categories' || resource === 'plans' ? ['active', 'inactive'] : [];
    if (!specialStatuses.includes(status)) throw new HttpError(400, 'Invalid status filter');
  }
  return { resource, query: { page, pageSize, search: safeSearch, status } };
}

function normalizeRow(row: AdminRow): AdminRow {
  const normalized = { ...row };
  for (const key of ['category', 'template', 'schema', 'version']) {
    const value = normalized[key];
    if (Array.isArray(value)) normalized[key] = value[0] ?? null;
  }
  return normalized;
}

/** Execute one allowlisted, exact-count administrative query. */
export async function getAdminResource(
  service: ServiceClient,
  resource: AdminResourceName,
  query: AdminResourceQuery,
): Promise<AdminPage> {
  const definition = definitions[resource];
  let statement: any = service.from(definition.table).select(definition.select, { count: 'exact' });
  if (query.search && definition.search.length) {
    const pattern = `%${query.search}%`;
    statement = statement.or(definition.search.map((column) => `${column}.ilike.${pattern}`).join(','));
  }
  if (query.status) {
    if (resource === 'users') {
      if (query.status === 'suspended') statement = statement.not('suspended_at', 'is', null);
      else if (query.status === 'active') statement = statement.is('suspended_at', null);
      else if (query.status === 'admin') statement = statement.eq('is_admin', true);
    } else if (resource === 'categories') {
      statement = statement.eq('is_active', query.status === 'active');
    } else if (resource === 'plans') {
      statement = statement.eq('active', query.status === 'active');
    } else if (definition.statusColumn) {
      statement = statement.eq(definition.statusColumn, query.status);
    }
  }
  const from = (query.page - 1) * query.pageSize;
  const { data, error, count } = await statement
    .order(definition.order, { ascending: definition.ascending ?? false })
    .range(from, from + query.pageSize - 1);
  if (error) throw new HttpError(503, 'Administrative data is temporarily unavailable');
  if (typeof count !== 'number' || !Number.isFinite(count) || count < 0) {
    throw new HttpError(503, 'Administrative counts are temporarily unavailable');
  }
  const total = count;
  return {
    items: ((data ?? []) as AdminRow[]).map(normalizeRow),
    total,
    page: query.page,
    pageSize: query.pageSize,
    pageCount: Math.max(1, Math.ceil(total / query.pageSize)),
  };
}
