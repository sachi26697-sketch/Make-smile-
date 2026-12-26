import { randomUUID } from 'node:crypto';
import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { isPaymentPlanId } from '@/lib/payments/plans';
import { getOwnedProject, requireUser } from '@/server/authz';
import { assertSameOrigin, HttpError, noStoreJson, readJsonBody, routeErrorResponse } from '@/server/http';
import { createRazorpayOrder, getRazorpayConfig, RazorpayProviderError } from '@/server/payments/razorpay';
import { createSupabaseServiceClient } from '@/server/supabase/service';

export const runtime = 'nodejs';

const orderSchema = z.object({
  projectId: z.string().uuid(),
  planId: z.string().refine(isPaymentPlanId, 'Choose an available plan'),
  idempotencyKey: z.string().regex(/^[A-Za-z0-9_-]{16,128}$/).optional(),
}).strict();

type OrderResult = {
  orderId: string;
  providerOrderId: string | null;
  amountPaise: number;
  currency: string;
  durationSeconds: number;
};

function checkoutResponse(order: OrderResult, keyId: string, email: string | undefined, projectId: string, planId: string) {
  return {
    order: {
      id: order.orderId,
      providerOrderId: order.providerOrderId,
      amountPaise: order.amountPaise,
      currency: order.currency,
      durationSeconds: order.durationSeconds,
    },
    checkout: order.providerOrderId ? {
      key: keyId,
      orderId: order.providerOrderId,
      amount: order.amountPaise,
      currency: order.currency,
      name: 'MAKE SMILE',
      description: 'One-time editing access',
      prefill: { email: email ?? '' },
      notes: { projectId, planId },
      theme: { color: '#633a5d' },
    } : null,
  };
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const user = await requireUser();
    const input = orderSchema.parse(await readJsonBody(request, 4_096));
    const config = getRazorpayConfig();
    if (!config) throw new HttpError(503, 'Payments are not configured yet. No access was granted.');
    const project = await getOwnedProject(input.projectId);
    if (project.status === 'expired' || project.status === 'deletion_pending') {
      throw new HttpError(409, 'This project is not available for checkout');
    }
    const service = createSupabaseServiceClient();
    if (!service) throw new HttpError(503, 'Privileged payment storage is not configured');
    const idempotencyKey = input.idempotencyKey ?? randomUUID();
    const { data, error } = await service.rpc('create_payment_order', {
      p_user_id: user.id,
      p_project_id: input.projectId,
      p_plan_id: input.planId,
      p_idempotency_key: idempotencyKey,
    });
    if (error || !data) throw new HttpError(503, 'The payment order could not be created');
    const order = data as OrderResult;
    const reusingOrder = Boolean(order.providerOrderId);

    if (!order.providerOrderId) {
      let providerOrder;
      try {
        providerOrder = await createRazorpayOrder({
          amountPaise: order.amountPaise,
          currency: order.currency,
          receipt: order.orderId,
          notes: { userId: user.id, projectId: input.projectId, planId: input.planId },
        });
      } catch (providerError) {
        if (providerError instanceof RazorpayProviderError) {
          await service.from('orders').update({ status: 'failed', updated_at: new Date().toISOString() }).eq('id', order.orderId);
          throw new HttpError(502, 'Razorpay could not create the order. Please try again.');
        }
        throw providerError;
      }
      if (providerOrder.amount !== order.amountPaise || providerOrder.currency !== order.currency) {
        throw new HttpError(502, 'Razorpay returned an unexpected order');
      }
      const { data: attached, error: attachError } = await service.rpc('attach_razorpay_order', {
        p_order_id: order.orderId,
        p_provider_order_id: providerOrder.id,
      });
      if (attachError || !attached) throw new HttpError(502, 'The payment order could not be attached');
      order.providerOrderId = providerOrder.id;
    }

    const { data: stored, error: storedError } = await service
      .from('orders')
      .select('status')
      .eq('id', order.orderId)
      .maybeSingle();
    if (storedError) throw new HttpError(503, 'The payment order could not be checked');
    if (stored?.status === 'paid') {
      return noStoreJson({
        order: checkoutResponse(order, config.keyId, user.email, input.projectId, input.planId).order,
        checkout: null,
        alreadyPaid: true,
      });
    }
    return noStoreJson({
      ...checkoutResponse(order, config.keyId, user.email, input.projectId, input.planId),
      idempotencyKey,
    }, { status: reusingOrder ? 200 : 201 });
  } catch (error) {
    return routeErrorResponse(error);
  }
}
