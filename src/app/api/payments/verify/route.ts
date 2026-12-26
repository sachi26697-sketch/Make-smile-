import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/server/authz';
import { assertSameOrigin, HttpError, noStoreJson, readJsonBody, routeErrorResponse } from '@/server/http';
import { processVerifiedPayment } from '@/server/payments/processing';
import {
  captureRazorpayPayment,
  databasePaymentStatus,
  fetchRazorpayPayment,
  getRazorpayConfig,
  RazorpayProviderError,
  verifyCheckoutSignature,
} from '@/server/payments/razorpay';
import { createSupabaseServiceClient } from '@/server/supabase/service';

export const runtime = 'nodejs';

const verificationSchema = z.object({
  razorpay_order_id: z.string().min(1).max(255),
  razorpay_payment_id: z.string().min(1).max(255),
  razorpay_signature: z.string().min(1).max(128),
}).strict();

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const user = await requireUser();
    const input = verificationSchema.parse(await readJsonBody(request, 4_096));
    const config = getRazorpayConfig();
    if (!config) throw new HttpError(503, 'Payments are not configured yet. No access was granted.');
    if (!verifyCheckoutSignature(input.razorpay_order_id, input.razorpay_payment_id, input.razorpay_signature, config.keySecret)) {
      throw new HttpError(400, 'Invalid payment signature');
    }
    const service = createSupabaseServiceClient();
    if (!service) throw new HttpError(503, 'Privileged payment storage is not configured');
    const { data: order, error: orderError } = await service
      .from('orders')
      .select('id, user_id, project_id, amount_paise, currency, status')
      .eq('provider_order_id', input.razorpay_order_id)
      .maybeSingle();
    if (orderError) throw new HttpError(503, 'The payment order could not be checked');
    if (!order || order.user_id !== user.id) throw new HttpError(404, 'Payment order not found');

    let payment;
    try {
      payment = await fetchRazorpayPayment(input.razorpay_payment_id);
    } catch (error) {
      if (error instanceof RazorpayProviderError) throw new HttpError(502, 'Razorpay could not verify the payment');
      throw error;
    }
    if (payment.order_id !== input.razorpay_order_id || payment.amount !== order.amount_paise || payment.currency !== order.currency) {
      throw new HttpError(400, 'Payment details do not match the order');
    }
    if (payment.status === 'authorized') {
      try {
        payment = await captureRazorpayPayment(payment.id, order.amount_paise, order.currency);
      } catch (error) {
        if (error instanceof RazorpayProviderError) throw new HttpError(502, 'Razorpay could not capture the payment');
        throw error;
      }
    }

    const status = databasePaymentStatus(payment.status);
    const result = await processVerifiedPayment(service, {
      eventId: `verify:${payment.id}:${status}`,
      eventType: `payment.${status}`,
      payment,
      status,
    });
    if (payment.status !== 'captured') {
      return noStoreJson({ verified: false, accessGranted: false, status: payment.status }, { status: 402 });
    }
    return noStoreJson({
      verified: true,
      accessGranted: result.accessGranted === true,
      orderId: result.orderId,
      paymentId: result.paymentId,
      projectId: result.projectId,
    });
  } catch (error) {
    return routeErrorResponse(error);
  }
}
