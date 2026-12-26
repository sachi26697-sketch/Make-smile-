import { createHmac, timingSafeEqual } from 'node:crypto';

export type RazorpayPaymentEntity = {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: string;
  created_at?: number;
  captured_at?: number;
};

export type RazorpayOrderEntity = {
  id: string;
  amount: number;
  currency: string;
  status?: string;
};

export class RazorpayProviderError extends Error {
  constructor(message = 'Razorpay request failed') {
    super(message);
    this.name = 'RazorpayProviderError';
  }
}

export function getRazorpayConfig() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!keyId || !keySecret) return null;
  return { keyId, keySecret, webhookSecret: webhookSecret ?? null };
}

export function secureCompare(value: string, expected: string) {
  const left = Buffer.from(value);
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}

function validHexSignature(signature: string) {
  return /^[a-f\d]{64}$/i.test(signature);
}

/** Razorpay Checkout signature: HMAC-SHA256 of order_id|payment_id. */
export function verifyCheckoutSignature(orderId: string, paymentId: string, signature: string, secret: string) {
  if (!validHexSignature(signature)) return false;
  const expected = createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
  return secureCompare(signature.toLowerCase(), expected);
}

/** Razorpay webhooks sign the exact raw request body, not a parsed JSON copy. */
export function verifyWebhookSignature(rawBody: string, signature: string, secret: string) {
  if (!validHexSignature(signature)) return false;
  const expected = createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex');
  return secureCompare(signature.toLowerCase(), expected);
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new RazorpayProviderError('Invalid provider response');
  return value as Record<string, unknown>;
}

function text(value: unknown, field: string) {
  if (typeof value !== 'string' || value.length === 0 || value.length > 255) throw new RazorpayProviderError(`Invalid provider ${field}`);
  return value;
}

function amount(value: unknown) {
  const parsed = typeof value === 'string' ? Number(value) : value;
  if (typeof parsed !== 'number' || !Number.isSafeInteger(parsed) || parsed <= 0) throw new RazorpayProviderError('Invalid provider amount');
  return parsed;
}

function optionalUnix(value: unknown) {
  if (value === undefined || value === null) return undefined;
  const parsed = typeof value === 'string' ? Number(value) : value;
  if (typeof parsed !== 'number' || !Number.isSafeInteger(parsed) || parsed < 0) throw new RazorpayProviderError('Invalid provider timestamp');
  return parsed;
}

export function parseRazorpayPayment(value: unknown): RazorpayPaymentEntity {
  const entity = record(value);
  return {
    id: text(entity.id, 'payment id'),
    order_id: text(entity.order_id, 'order id'),
    amount: amount(entity.amount),
    currency: text(entity.currency, 'currency'),
    status: text(entity.status, 'status'),
    created_at: optionalUnix(entity.created_at),
    captured_at: optionalUnix(entity.captured_at),
  };
}

export function parseRazorpayOrder(value: unknown): RazorpayOrderEntity {
  const entity = record(value);
  return {
    id: text(entity.id, 'order id'),
    amount: amount(entity.amount),
    currency: text(entity.currency, 'currency'),
    status: typeof entity.status === 'string' ? entity.status : undefined,
  };
}

async function providerRequest<T>(path: string, init: RequestInit, parse: (value: unknown) => T): Promise<T> {
  const config = getRazorpayConfig();
  if (!config) throw new RazorpayProviderError('Razorpay is not configured');
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Basic ${Buffer.from(`${config.keyId}:${config.keySecret}`).toString('base64')}`);
  headers.set('Content-Type', 'application/json');
  let response: Response;
  try {
    response = await fetch(`https://api.razorpay.com/v1${path}`, {
      ...init,
      cache: 'no-store',
      headers,
    });
  } catch {
    throw new RazorpayProviderError('Razorpay is unreachable');
  }
  const raw = await response.text();
  if (!response.ok) throw new RazorpayProviderError(`Razorpay request failed (${response.status})`);
  try {
    return parse(JSON.parse(raw) as unknown);
  } catch (error) {
    if (error instanceof RazorpayProviderError) throw error;
    throw new RazorpayProviderError('Invalid provider response');
  }
}

export function createRazorpayOrder(input: { amountPaise: number; currency: string; receipt: string; notes: Record<string, string> }) {
  return providerRequest('/orders', {
    method: 'POST',
    body: JSON.stringify({ amount: input.amountPaise, currency: input.currency, receipt: input.receipt, notes: input.notes }),
  }, parseRazorpayOrder);
}

export function fetchRazorpayPayment(paymentId: string) {
  return providerRequest(`/payments/${encodeURIComponent(paymentId)}`, { method: 'GET' }, parseRazorpayPayment);
}

export function captureRazorpayPayment(paymentId: string, amountPaise: number, currency: string) {
  return providerRequest(`/payments/${encodeURIComponent(paymentId)}/capture`, {
    method: 'POST',
    body: JSON.stringify({ amount: amountPaise, currency }),
  }, parseRazorpayPayment);
}

export function paymentCapturedAt(payment: RazorpayPaymentEntity) {
  const unix = payment.captured_at ?? payment.created_at ?? Math.floor(Date.now() / 1000);
  return new Date(unix * 1000).toISOString();
}

export function databasePaymentStatus(status: string) {
  if (status === 'captured' || status === 'authorized' || status === 'failed' || status === 'cancelled') return status;
  return 'pending';
}
