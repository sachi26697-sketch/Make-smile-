import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { paymentPlanIds } from '@/lib/payments/plans';
import { passwordSchema } from '@/lib/validation/auth';
import { requireAdmin } from '@/server/authz';
import { requireRecentPassword } from '@/server/reauthentication';
import { assertSameOrigin, HttpError, noStoreJson, readJsonBody, routeErrorResponse } from '@/server/http';
import { createSupabaseServiceClient } from '@/server/supabase/service';

// Compatibility endpoint for the original administrative workflows. New code
// uses /api/admin/manage; both endpoints use the same transactional RPCs.
const actionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('update_plan'), planId: z.enum(paymentPlanIds), amountPaise: z.number().int().positive().max(100_000_000), durationSeconds: z.number().int().positive().max(31_536_000), active: z.boolean() }).strict(),
  z.object({ action: z.literal('revoke_entitlement'), entitlementId: z.string().uuid(), password: passwordSchema }).strict(),
  z.object({ action: z.literal('expire_project'), projectId: z.string().uuid(), password: passwordSchema }).strict(),
  z.object({ action: z.literal('retry_deletion'), jobId: z.string().uuid(), password: passwordSchema }).strict(),
  z.object({ action: z.literal('delete_project'), projectId: z.string().uuid(), password: passwordSchema }).strict(),
  z.object({ action: z.literal('delete_account'), userId: z.string().uuid(), password: passwordSchema }).strict(),
]);

type ServiceClient = NonNullable<ReturnType<typeof createSupabaseServiceClient>>;

async function rpc(service: ServiceClient, name: string, args: Record<string, unknown>): Promise<unknown> {
  const { data, error } = await service.rpc(name, args);
  if (!error) return data;
  const message = error.message ?? '';
  if (/not found/i.test(message)) throw new HttpError(404, 'The requested record was not found');
  if (/administrator/i.test(message)) throw new HttpError(403, 'Administrator access required');
  throw new HttpError(400, 'The administrative action could not be completed. Check the submitted values.');
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const admin = await requireAdmin();
    const input = actionSchema.parse(await readJsonBody(request, 4_096));
    if ('password' in input) await requireRecentPassword(request, admin, input.password);
    const service = createSupabaseServiceClient();
    if (!service) throw new HttpError(503, 'Privileged administration is not configured');
    const actor = { p_actor_id: admin.id };
    switch (input.action) {
      case 'update_plan':
        await rpc(service, 'admin_update_plan', {
          ...actor, p_plan_id: input.planId, p_amount_paise: input.amountPaise,
          p_duration_seconds: input.durationSeconds, p_active: input.active,
        });
        break;
      case 'revoke_entitlement': {
        const data = await rpc(service, 'admin_revoke_entitlement', { ...actor, p_entitlement_id: input.entitlementId });
        if (data !== true) throw new HttpError(404, 'Entitlement not found');
        break;
      }
      case 'expire_project': {
        const data = await rpc(service, 'admin_queue_project_deletion', { ...actor, p_project_id: input.projectId, p_reason: 'expiry' });
        if (!data) throw new HttpError(404, 'Project not found');
        break;
      }
      case 'retry_deletion': {
        const data = await rpc(service, 'admin_retry_deletion', { ...actor, p_job_id: input.jobId });
        if (data !== true) throw new HttpError(404, 'Failed deletion job not found');
        break;
      }
      case 'delete_project': {
        const data = await rpc(service, 'admin_queue_project_deletion', { ...actor, p_project_id: input.projectId, p_reason: 'manual' });
        if (!data) throw new HttpError(404, 'Project not found');
        break;
      }
      case 'delete_account': {
        const data = await rpc(service, 'admin_queue_account_deletion', { ...actor, p_user_id: input.userId });
        if (!data) throw new HttpError(404, 'Account not found');
        break;
      }
    }
    return noStoreJson({ ok: true, action: input.action });
  } catch (error) {
    return routeErrorResponse(error);
  }
}
