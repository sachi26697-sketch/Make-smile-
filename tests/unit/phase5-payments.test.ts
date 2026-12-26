import { createHmac } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  databasePaymentStatus,
  createRazorpayOrder,
  fetchRazorpayPayment,
  getRazorpayConfig,
  parseRazorpayPayment,
  paymentCapturedAt,
  verifyCheckoutSignature,
  verifyWebhookSignature,
  RazorpayProviderError,
} from '@/server/payments/razorpay';
import { fallbackPaymentPlans, formatPaymentDuration, formatPaymentPrice, isPaymentPlanId, planFromRecord } from '@/lib/payments/plans';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Phase 5 plan catalog', () => {
  it('keeps the requested one-time prices and UTC durations exact', () => {
    expect(fallbackPaymentPlans.map((plan) => [plan.id, plan.amountPaise, plan.durationSeconds])).toEqual([
      ['1_day', 29_900, 86_400],
      ['7_days', 49_900, 604_800],
      ['1_month', 99_900, 2_592_000],
    ]);
    expect(fallbackPaymentPlans.map((plan) => plan.price)).toEqual(['₹299', '₹499', '₹999']);
    expect(isPaymentPlanId('1_day')).toBe(true);
    expect(isPaymentPlanId('year')).toBe(false);
    expect(formatPaymentDuration(86_400)).toBe('24 hours');
    expect(formatPaymentDuration(604_800)).toBe('168 hours');
    expect(formatPaymentDuration(2_592_000)).toBe('30 days');
  });

  it('builds display plans only from valid server records', () => {
    expect(planFromRecord({ id: '1_day', name: '1 Day', amount_paise: 29_900, currency: 'INR', duration_seconds: 86_400 })?.price).toBe('₹299');
    expect(planFromRecord({ id: '1_day', name: '1 Day', amount_paise: 0, currency: 'INR', duration_seconds: 86_400 })).toBeNull();
    expect(planFromRecord({ id: '1_day', name: '1 Day', amount_paise: 29_900, currency: 'USD', duration_seconds: 86_400 })).toBeNull();
    expect(formatPaymentPrice(12_345)).toBe('₹123.45');
  });
});

describe('Razorpay signature verification', () => {
  const secret = 'test-secret';
  it('accepts a valid Checkout signature and rejects tampering', () => {
    const signature = createHmac('sha256', secret).update('order_123|pay_123').digest('hex');
    expect(verifyCheckoutSignature('order_123', 'pay_123', signature, secret)).toBe(true);
    expect(verifyCheckoutSignature('order_123', 'pay_123', signature, 'wrong-secret')).toBe(false);
    expect(verifyCheckoutSignature('order_123', 'pay_other', signature, secret)).toBe(false);
    expect(verifyCheckoutSignature('order_123', 'pay_123', 'not-a-signature', secret)).toBe(false);
  });

  it('signs the exact raw webhook body rather than reserialized JSON', () => {
    const raw = '{ "id": "evt_1", "event": "payment.captured" }';
    const signature = createHmac('sha256', secret).update(raw).digest('hex');
    expect(verifyWebhookSignature(raw, signature, secret)).toBe(true);
    expect(verifyWebhookSignature(JSON.stringify(JSON.parse(raw)), signature, secret)).toBe(false);
    expect(verifyWebhookSignature(`${raw} `, signature, secret)).toBe(false);
  });
});

describe('Razorpay provider boundary', () => {
  it('validates provider entities and converts timestamps to UTC ISO strings', () => {
    const payment = parseRazorpayPayment({ id: 'pay_1', order_id: 'order_1', amount: 29900, currency: 'INR', status: 'captured', created_at: 1_700_000_000 });
    expect(paymentCapturedAt(payment)).toBe('2023-11-14T22:13:20.000Z');
    expect(databasePaymentStatus('authorized')).toBe('authorized');
    expect(databasePaymentStatus('created')).toBe('pending');
    expect(() => parseRazorpayPayment({ id: 'pay_1', order_id: 'order_1', amount: -1, currency: 'INR', status: 'captured' })).toThrow(RazorpayProviderError);
    expect(() => parseRazorpayPayment({ id: 'pay_1', order_id: '', amount: 1, currency: 'INR', status: 'captured' })).toThrow(RazorpayProviderError);
  });

  it('creates orders with server credentials and the exact paise amount', async () => {
    vi.stubEnv('RAZORPAY_KEY_ID', 'rzp_test_123');
    vi.stubEnv('RAZORPAY_KEY_SECRET', 'secret_123');
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: 'order_123', amount: 29900, currency: 'INR', status: 'created' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const order = await createRazorpayOrder({ amountPaise: 29900, currency: 'INR', receipt: 'internal-order', notes: { projectId: 'project-1' } });
    expect(order.id).toBe('order_123');
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.razorpay.com/v1/orders');
    expect(init.method).toBe('POST');
    expect(new Headers(init.headers).get('authorization')).toBe(`Basic ${Buffer.from('rzp_test_123:secret_123').toString('base64')}`);
    expect(JSON.parse(String(init.body))).toMatchObject({ amount: 29900, currency: 'INR', receipt: 'internal-order', notes: { projectId: 'project-1' } });
  });

  it('fetches the authoritative payment entity and fails closed on provider errors', async () => {
    vi.stubEnv('RAZORPAY_KEY_ID', 'rzp_test_123');
    vi.stubEnv('RAZORPAY_KEY_SECRET', 'secret_123');
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: 'pay_1', order_id: 'order_1', amount: 29900, currency: 'INR', status: 'captured' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(fetchRazorpayPayment('pay_1')).resolves.toMatchObject({ id: 'pay_1', status: 'captured' });
    expect(fetchMock.mock.calls[0]?.[0]).toBe('https://api.razorpay.com/v1/payments/pay_1');
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ error: { description: 'private provider detail' } }), { status: 400 }));
    await expect(fetchRazorpayPayment('pay_1')).rejects.toThrow('Razorpay request failed (400)');
  });

  it('does not attempt provider calls when credentials are absent', async () => {
    vi.stubEnv('RAZORPAY_KEY_ID', '');
    vi.stubEnv('RAZORPAY_KEY_SECRET', '');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect(getRazorpayConfig()).toBeNull();
    await expect(fetchRazorpayPayment('pay_1')).rejects.toThrow('Razorpay is not configured');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
