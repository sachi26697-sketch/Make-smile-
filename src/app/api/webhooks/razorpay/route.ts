import { createHash } from 'node:crypto';
import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { HttpError, noStoreJson, routeErrorResponse } from '@/server/http';
import { processVerifiedPayment } from '@/server/payments/processing';
import {
  databasePaymentStatus,
  fetchRazorpayPayment,
  getRazorpayConfig,
  RazorpayProviderError,
  verifyWebhookSignature,
} from '@/server/payments/razorpay';
import { createSupabaseServiceClient } from '@/server/supabase/service';

export const runtime = 'nodejs';

const supportedEvents = new Set(['payment.captured', 'payment.failed', 'payment.cancelled', 'payment.authorized']);
const envelopeSchema = z.object({
  id: z.string().min(1).max(255),
  event: z.string().min(1).max(120),
  payload: z.object({
    payment: z.object({ entity: z.object({ id: z.string().min(1).max(255) }).passthrough() }).optional(),
  }).passthrough().optional(),
}).passthrough();

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    if (new TextEncoder().encode(rawBody).byteLength > 1_048_576) throw new HttpError(413, 'Webhook body is too large');
    const config = getRazorpayConfig();
    const signature = request.headers.get('x-razorpay-signature') ?? '';
    if (!config?.webhookSecret) throw new HttpError(503, 'Razorpay webhooks are not configured');
    if (!verifyWebhookSignature(rawBody, signature, config.webhookSecret)) throw new HttpError(400, 'Invalid webhook signature');
    let envelope: z.infer<typeof envelopeSchema>;
    try {
      envelope = envelopeSchema.parse(JSON.parse(rawBody) as unknown);
    } catch {
      throw new HttpError(400, 'Invalid webhook payload');
    }
    if (!supportedEvents.has(envelope.event)) return noStoreJson({ received: true, ignored: true });
    const paymentId = envelope.payload?.payment?.entity.id;
    if (!paymentId) throw new HttpError(400, 'Webhook payment is missing');

    const service = createSupabaseServiceClient();
    if (!service) throw new HttpError(503, 'Privileged payment storage is not configured');
    const payloadHash = createHash('sha256').update(rawBody, 'utf8').digest('hex');
    const { data: existing, error: existingError } = await service
      .from('razorpay_webhook_events')
      .select('processing_status, payload_hash')
      .eq('id', envelope.id)
      .maybeSingle();
    if (existingError) throw new HttpError(503, 'Webhook idempotency could not be checked');
    if (existing && existing.payload_hash && existing.payload_hash !== payloadHash) {
      throw new HttpError(400, 'Webhook event ID was reused');
    }
    if (existing && (existing.processing_status === 'processed' || existing.processing_status === 'ignored')) {
      return noStoreJson({ received: true, duplicate: true });
    }

    let payment;
    try {
      payment = await fetchRazorpayPayment(paymentId);
    } catch (error) {
      if (error instanceof RazorpayProviderError) throw new HttpError(502, 'Razorpay could not verify the webhook payment');
      throw error;
    }
    // The provider entity, not the browser or an unsigned webhook field, is
    // authoritative for capture state, amount, currency, and order ID.
    const status = databasePaymentStatus(payment.status);
    const result = await processVerifiedPayment(service, {
      eventId: envelope.id,
      eventType: envelope.event,
      payment,
      status,
    });
    if (!result.ok) throw new HttpError(502, 'Payment processing could not be completed; retry the webhook');
    const { error: hashError } = await service
      .from('razorpay_webhook_events')
      .update({ payload_hash: payloadHash })
      .eq('id', envelope.id);
    if (hashError) throw new HttpError(503, 'Webhook metadata could not be saved');
    return noStoreJson({ received: true, duplicate: false, accessGranted: result.accessGranted === true });
  } catch (error) {
    return routeErrorResponse(error);
  }
}
