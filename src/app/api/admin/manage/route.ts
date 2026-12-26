import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { paymentPlanIds } from '@/lib/payments/plans';
import { passwordSchema } from '@/lib/validation/auth';
import { templateConfigSchema, templateLayouts } from '@/lib/templates/types';
import { isTemplateRendererKey } from '@/lib/templates/renderer-contract';
import { requireAdmin } from '@/server/authz';
import { requireRecentPassword } from '@/server/reauthentication';
import { assertSameOrigin, HttpError, noStoreJson, readJsonBody, routeErrorResponse } from '@/server/http';
import { createSupabaseServiceClient } from '@/server/supabase/service';

const uuid = z.string().uuid();
const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use a lowercase URL slug');
const text = (max: number, required = false) => required
  ? z.string().trim().min(1).max(max)
  : z.string().trim().max(max).optional().default('');
const jsonObject = z.record(z.string(), z.unknown());
const rendererKey = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/).refine(isTemplateRendererKey, 'Unknown renderer key').nullable().optional();
const editableField = z.object({
  key: z.string().regex(/^[a-zA-Z][a-zA-Z0-9]*$/),
  label: z.string().trim().min(1).max(80),
  type: z.enum(['text', 'textarea']),
  required: z.boolean(),
  maxLength: z.number().int().min(1).max(5000),
}).strict();
const customizationSchema = z.object({
  allowedFonts: z.array(z.string().trim().min(1).max(60)).max(12),
  allowedColors: z.array(z.string().regex(/^#[\da-f]{6}$/i)).max(24),
  allowedMedia: z.array(z.string().trim().min(1).max(80)).max(24),
  allowedLayouts: z.array(z.enum(templateLayouts)).min(1).max(templateLayouts.length),
  defaultSettings: z.unknown().optional(),
}).passthrough();
const templateFields = {
  categoryId: uuid,
  slug,
  name: text(120, true),
  description: text(1000, true),
  shortDescription: text(300),
  thumbnailPath: z.string().regex(/^(\/images\/[A-Za-z0-9][A-Za-z0-9_.-]*|template-previews\/templates\/[A-Za-z0-9-]+\/[A-Za-z0-9-]+[.](?:jpg|png|webp))$/),
  previewImageAlt: text(240),
  featured: z.boolean(),
  addedOrder: z.number().int().min(0).max(1_000_000),
  popularityRank: z.number().int().min(0).max(1_000_000),
  interaction: text(500),
};
const categoryFields = {
  slug,
  name: text(80, true),
  description: text(500),
  sortOrder: z.number().int().min(0).max(1_000_000),
  isActive: z.boolean(),
};
const schemaFields = {
  contentSchema: jsonObject,
  editableFields: z.array(editableField).min(1).max(12),
  customizationSchema,
};

const actionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('create_category'), ...categoryFields }).strict(),
  z.object({ action: z.literal('update_category'), categoryId: uuid, ...categoryFields }).strict(),
  z.object({ action: z.literal('reorder_category'), categoryId: uuid, direction: z.enum(['up', 'down']) }).strict(),
  z.object({ action: z.literal('delete_category'), categoryId: uuid, password: passwordSchema }).strict(),
  z.object({ action: z.literal('revoke_entitlement'), entitlementId: uuid, password: passwordSchema }).strict(),
  z.object({ action: z.literal('expire_project'), projectId: uuid, password: passwordSchema }).strict(),
  z.object({ action: z.literal('retry_deletion'), jobId: uuid, password: passwordSchema }).strict(),
  z.object({ action: z.literal('delete_project'), projectId: uuid, password: passwordSchema }).strict(),
  z.object({ action: z.literal('delete_account'), userId: uuid, password: passwordSchema }).strict(),
  z.object({ action: z.literal('create_template'), ...templateFields }).strict(),
  z.object({ action: z.literal('update_template'), templateId: uuid, ...templateFields }).strict(),
  z.object({
    action: z.literal('create_version'), templateId: uuid, versionNumber: z.number().int().positive().max(10_000),
    configuration: templateConfigSchema, ...schemaFields,
    demoContent: z.record(z.string(), z.string()), rendererKey,
  }).strict(),
  z.object({
    action: z.literal('update_version'), versionId: uuid, configuration: templateConfigSchema,
    status: z.enum(['draft', 'archived']), demoContent: z.record(z.string(), z.string()), rendererKey,
  }).strict(),
  z.object({ action: z.literal('save_schema'), versionId: uuid, ...schemaFields }).strict(),
  z.object({ action: z.literal('publish_version'), versionId: uuid, password: passwordSchema }).strict(),
  z.object({ action: z.literal('archive_template'), templateId: uuid, password: passwordSchema }).strict(),
  z.object({ action: z.literal('suspend_user'), userId: uuid, suspended: z.boolean(), reason: z.string().trim().max(500).optional(), password: passwordSchema }).strict(),
  z.object({ action: z.literal('set_user_role'), userId: uuid, role: z.enum(['user', 'admin']), password: passwordSchema }).strict(),
  z.object({ action: z.literal('update_support'), requestId: uuid, status: z.enum(['open', 'in_progress', 'resolved', 'closed']), adminNote: z.string().trim().max(2000).optional() }).strict(),
  z.object({ action: z.literal('moderate_site'), siteId: uuid, status: z.enum(['active', 'disabled']), password: passwordSchema }).strict(),
  z.object({
    action: z.literal('update_design'), projectId: uuid, title: text(120, true),
    content: z.record(z.string(), z.string()), settings: jsonObject,
  }).strict(),
  z.object({
    action: z.literal('update_plan'), planId: z.enum(paymentPlanIds), amountPaise: z.number().int().positive().max(100_000_000),
    durationSeconds: z.number().int().positive().max(31_536_000), active: z.boolean(),
  }).strict(),
]);

type ServiceClient = NonNullable<ReturnType<typeof createSupabaseServiceClient>>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function assertSchemaConsistency(
  contentSchema: Record<string, unknown>,
  fields: { key: string; required: boolean; maxLength: number }[],
) {
  const properties = contentSchema.properties;
  const required = contentSchema.required === undefined ? [] : contentSchema.required;
  if (contentSchema.type !== 'object' || !isRecord(properties) || contentSchema.additionalProperties !== false || !Array.isArray(required)) {
    throw new HttpError(400, 'Content schema must be a strict object schema');
  }
  const expectedRequired = fields.filter((field) => field.required).map((field) => field.key);
  if (new Set(fields.map((field) => field.key)).size !== fields.length
    || Object.keys(properties).length !== fields.length
    || fields.some((field) => !Object.hasOwn(properties, field.key))
    || required.length !== expectedRequired.length
    || expectedRequired.some((key) => !required.includes(key))
    || required.some((key) => typeof key !== 'string' || !expectedRequired.includes(key))) {
    throw new HttpError(400, 'Content schema properties and required fields must match editable fields');
  }
  for (const field of fields) {
    const property = properties[field.key];
    if (!isRecord(property) || property.type !== 'string' || property.maxLength !== field.maxLength) {
      throw new HttpError(400, 'Content schema property constraints must match editable fields');
    }
  }
}

async function mutate(service: ServiceClient, name: string, args: Record<string, unknown>): Promise<unknown> {
  const { data, error } = await service.rpc(name, args);
  if (!error) return data;
  const message = error.message ?? '';
  if (/not found/i.test(message)) throw new HttpError(404, 'The requested record was not found');
  if (/administrator/i.test(message)) throw new HttpError(403, 'Administrator access required');
  throw new HttpError(400, 'The administrative action could not be completed. Check the submitted values.');
}

function templateArgs(input: z.infer<typeof actionSchema> & Record<string, unknown>) {
  return {
    p_actor_id: input.adminId as string,
    p_category_id: input.categoryId as string,
    p_slug: input.slug as string,
    p_name: input.name as string,
    p_description: input.description as string,
    p_short_description: input.shortDescription as string,
    p_thumbnail_path: input.thumbnailPath as string,
    p_preview_image_alt: input.previewImageAlt as string,
    p_featured: input.featured as boolean,
    p_added_order: input.addedOrder as number,
    p_popularity_rank: input.popularityRank as number,
    p_interaction: input.interaction as string,
  };
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const admin = await requireAdmin();
    const input = actionSchema.parse(await readJsonBody(request, 128_000)) as z.infer<typeof actionSchema> & { adminId?: string };
    if ('password' in input) await requireRecentPassword(request, admin, input.password);
    if (input.action === 'suspend_user' && input.suspended && !input.reason?.trim()) {
      throw new HttpError(400, 'Enter a suspension reason');
    }
    const service = createSupabaseServiceClient();
    if (!service) throw new HttpError(503, 'Privileged administration is not configured');
    const actor = { p_actor_id: admin.id };
    let rpcName = '';
    let args: Record<string, unknown> = {};
    let resultId: string | undefined;

    switch (input.action) {
      case 'create_category':
        rpcName = 'admin_create_category';
        args = { ...actor, p_slug: input.slug, p_name: input.name, p_description: input.description, p_sort_order: input.sortOrder, p_is_active: input.isActive };
        break;
      case 'update_category':
        rpcName = 'admin_update_category';
        args = { ...actor, p_category_id: input.categoryId, p_slug: input.slug, p_name: input.name, p_description: input.description, p_sort_order: input.sortOrder, p_is_active: input.isActive };
        break;
      case 'reorder_category':
        rpcName = 'admin_reorder_category';
        args = { ...actor, p_category_id: input.categoryId, p_direction: input.direction };
        break;
      case 'delete_category':
        rpcName = 'admin_delete_category';
        args = { ...actor, p_category_id: input.categoryId };
        break;
      case 'revoke_entitlement':
        rpcName = 'admin_revoke_entitlement';
        args = { ...actor, p_entitlement_id: input.entitlementId };
        break;
      case 'expire_project':
        rpcName = 'admin_queue_project_deletion';
        args = { ...actor, p_project_id: input.projectId, p_reason: 'expiry' };
        break;
      case 'retry_deletion':
        rpcName = 'admin_retry_deletion';
        args = { ...actor, p_job_id: input.jobId };
        break;
      case 'delete_project':
        rpcName = 'admin_queue_project_deletion';
        args = { ...actor, p_project_id: input.projectId, p_reason: 'manual' };
        break;
      case 'delete_account':
        rpcName = 'admin_queue_account_deletion';
        args = { ...actor, p_user_id: input.userId };
        break;
      case 'create_template':
        rpcName = 'admin_create_template';
        args = { ...templateArgs({ ...input, adminId: admin.id }) };
        break;
      case 'update_template':
        rpcName = 'admin_update_template';
        args = { ...templateArgs({ ...input, adminId: admin.id }), p_template_id: input.templateId };
        break;
      case 'create_version':
        assertSchemaConsistency(input.contentSchema, input.editableFields);
        rpcName = 'admin_create_template_version';
        args = {
          ...actor, p_template_id: input.templateId, p_version_number: input.versionNumber,
          p_configuration: input.configuration, p_content_schema: input.contentSchema,
          p_editable_fields: input.editableFields, p_customization_schema: input.customizationSchema,
          p_demo_content: input.demoContent, p_renderer_key: input.rendererKey ?? null,
        };
        break;
      case 'update_version':
        rpcName = 'admin_update_template_version';
        args = {
          ...actor, p_version_id: input.versionId, p_configuration: input.configuration,
          p_status: input.status, p_demo_content: input.demoContent, p_renderer_key: input.rendererKey ?? null,
        };
        break;
      case 'save_schema':
        assertSchemaConsistency(input.contentSchema, input.editableFields);
        rpcName = 'admin_save_template_schema';
        args = { ...actor, p_version_id: input.versionId, p_content_schema: input.contentSchema, p_editable_fields: input.editableFields, p_customization_schema: input.customizationSchema };
        break;
      case 'publish_version':
        rpcName = 'admin_publish_template_version';
        args = { ...actor, p_version_id: input.versionId };
        break;
      case 'archive_template':
        rpcName = 'admin_archive_template';
        args = { ...actor, p_template_id: input.templateId };
        break;
      case 'suspend_user':
        rpcName = 'admin_set_user_suspended';
        args = { ...actor, p_user_id: input.userId, p_suspended: input.suspended, p_reason: input.reason?.trim() || null };
        break;
      case 'set_user_role':
        rpcName = 'admin_set_user_role';
        args = { ...actor, p_user_id: input.userId, p_role: input.role };
        break;
      case 'update_support':
        rpcName = 'admin_update_support_request';
        args = { ...actor, p_request_id: input.requestId, p_status: input.status, p_admin_note: input.adminNote ?? null };
        break;
      case 'moderate_site':
        rpcName = 'admin_moderate_site';
        args = { ...actor, p_site_id: input.siteId, p_status: input.status };
        break;
      case 'update_design':
        rpcName = 'admin_update_design';
        args = { ...actor, p_project_id: input.projectId, p_title: input.title, p_content: input.content, p_settings: input.settings };
        break;
      case 'update_plan':
        rpcName = 'admin_update_plan';
        args = { ...actor, p_plan_id: input.planId, p_amount_paise: input.amountPaise, p_duration_seconds: input.durationSeconds, p_active: input.active };
        break;
    }
    if (!rpcName) throw new HttpError(400, 'Unsupported administrative action');
    const data = await mutate(service, rpcName, args);
    if (typeof data === 'string') resultId = data;
    return noStoreJson({ ok: true, action: input.action, ...(resultId ? { id: resultId } : {}) });
  } catch (error) {
    return routeErrorResponse(error);
  }
}
