import { HttpError } from '@/server/http';
import { createSupabaseServiceClient } from '@/server/supabase/service';
import { databasePaymentStatus, paymentCapturedAt, type RazorpayPaymentEntity } from './razorpay';

type ServiceClient = NonNullable<ReturnType<typeof createSupabaseServiceClient>>;

export type PaymentProcessingResult = {
  ok: boolean;
  duplicate?: boolean;
  accessGranted?: boolean;
  orderId?: string;
  paymentId?: string;
  entitlementId?: string | null;
  projectId?: string | null;
  error?: string;
};

export async function processVerifiedPayment(
  service: ServiceClient,
  input: {
    eventId: string;
    eventType: string;
    payment: RazorpayPaymentEntity;
    status?: string;
  },
) {
  const { data, error } = await service.rpc('process_razorpay_payment', {
    p_event_id: input.eventId,
    p_event_type: input.eventType,
    p_provider_payment_id: input.payment.id,
    p_provider_order_id: input.payment.order_id,
    p_status: input.status ?? databasePaymentStatus(input.payment.status),
    p_amount_paise: input.payment.amount,
    p_currency: input.payment.currency,
    p_captured_at: paymentCapturedAt(input.payment),
  });
  if (error) throw new HttpError(503, 'Payment verification is temporarily unavailable');
  const result = data as PaymentProcessingResult | null;
  if (!result || result.ok !== true) throw new HttpError(502, 'Payment verification could not be completed');
  return result;
}
