import { createHmac } from 'node:crypto';
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { requireUser, createSupabaseServiceClient, processVerifiedPayment } = vi.hoisted(() => ({
  requireUser: vi.fn(),
  createSupabaseServiceClient: vi.fn(),
  processVerifiedPayment: vi.fn(),
}));

vi.mock('@/server/authz', () => ({ requireUser }));
vi.mock('@/server/supabase/service', () => ({ createSupabaseServiceClient }));
vi.mock('@/server/payments/processing', () => ({ processVerifiedPayment }));

import { POST as verifyPayment } from '@/app/api/payments/verify/route';
import { POST as receiveWebhook } from '@/app/api/webhooks/razorpay/route';

const origin = 'http://localhost:3000';
const user = { id: '10000000-0000-4000-8000-000000000960', email: 'owner@example.com' };
const order = {
  id: '40000000-0000-4000-8000-000000000960',
  user_id: user.id,
  project_id: '50000000-0000-4000-8000-000000000960',
  amount_paise: 29900,
  currency: 'INR',
  status: 'pending',
};
const payment = {
  id: 'pay_phase5_route',
  order_id: 'order_phase5_route',
  amount: 29900,
  currency: 'INR',
  status: 'captured',
  created_at: 1_700_000_000,
};

function request(path: string, body: unknown, signature?: string) {
  return new NextRequest(`${origin}${path}`, {
    method: 'POST',
    headers: {
      host: 'localhost:3000',
      origin,
      'content-type': 'application/json',
      ...(signature ? { 'x-razorpay-signature': signature } : {}),
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

function mockOrderLookup(result: { data: unknown; error: unknown } = { data: order, error: null }) {
  const maybeSingle = vi.fn().mockResolvedValue(result);
  const eq = vi.fn().mockReturnValue({ maybeSingle });
  const select = vi.fn().mockReturnValue({ eq });
  const from = vi.fn().mockReturnValue({ select });
  createSupabaseServiceClient.mockReturnValue({ from });
  return { from, maybeSingle };
}

function mockWebhookLookup(existing: unknown = null) {
  const maybeSingle = vi.fn().mockResolvedValue({ data: existing, error: null });
  const selectEq = vi.fn().mockReturnValue({ maybeSingle });
  const select = vi.fn().mockReturnValue({ eq: selectEq });
  const updateEq = vi.fn().mockResolvedValue({ error: null });
  const update = vi.fn().mockReturnValue({ eq: updateEq });
  const from = vi.fn().mockReturnValue({ select, update });
  createSupabaseServiceClient.mockReturnValue({ from });
  return { from, maybeSingle, updateEq };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.stubEnv('RAZORPAY_KEY_ID', 'rzp_test_route');
  vi.stubEnv('RAZORPAY_KEY_SECRET', 'route-secret');
  vi.stubEnv('RAZORPAY_WEBHOOK_SECRET', 'webhook-secret');
  requireUser.mockResolvedValue(user);
  processVerifiedPayment.mockResolvedValue({ ok: true, accessGranted: true, orderId: order.id, paymentId: payment.id, projectId: order.project_id });
});

describe('Phase 5 payment route application tests', () => {
  it('verifies Checkout HMAC and looks up the captured provider entity before processing', async () => {
    mockOrderLookup();
    const signature = createHmac('sha256', 'route-secret').update(`${payment.order_id}|${payment.id}`).digest('hex');
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(payment), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const response = await verifyPayment(request('/api/payments/verify', {
      razorpay_order_id: payment.order_id,
      razorpay_payment_id: payment.id,
      razorpay_signature: signature,
    }));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ verified: true, accessGranted: true });
    expect(fetchMock).toHaveBeenCalledWith(`https://api.razorpay.com/v1/payments/${payment.id}`, expect.objectContaining({ method: 'GET' }));
    expect(processVerifiedPayment).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
      eventId: `verify:${payment.id}:captured`,
      payment: expect.objectContaining({ id: payment.id, status: 'captured' }),
      status: 'captured',
    }));
  });

  it('rejects a bad Checkout signature without contacting the provider', async () => {
    mockOrderLookup();
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const response = await verifyPayment(request('/api/payments/verify', {
      razorpay_order_id: payment.order_id,
      razorpay_payment_id: payment.id,
      razorpay_signature: '0'.repeat(64),
    }));
    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(processVerifiedPayment).not.toHaveBeenCalled();
  });

  it('rejects a provider payment whose amount does not match the server order', async () => {
    mockOrderLookup();
    const signature = createHmac('sha256', 'route-secret').update(`${payment.order_id}|${payment.id}`).digest('hex');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ ...payment, amount: 1 }), { status: 200 })));
    const response = await verifyPayment(request('/api/payments/verify', {
      razorpay_order_id: payment.order_id,
      razorpay_payment_id: payment.id,
      razorpay_signature: signature,
    }));
    expect(response.status).toBe(400);
    expect(processVerifiedPayment).not.toHaveBeenCalled();
  });

  it('verifies the exact raw webhook body and stores its payload hash', async () => {
    const lookup = mockWebhookLookup();
    const raw = JSON.stringify({ id: 'evt_phase5_route', event: 'payment.captured', payload: { payment: { entity: { id: payment.id } } } });
    const signature = createHmac('sha256', 'webhook-secret').update(raw).digest('hex');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(payment), { status: 200 })));
    const response = await receiveWebhook(request('/api/webhooks/razorpay', raw, signature));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ received: true, accessGranted: true });
    expect(processVerifiedPayment).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ eventId: 'evt_phase5_route', status: 'captured' }));
    expect(lookup.updateEq).toHaveBeenCalled();
  });

  it('rejects webhook tampering before provider lookup', async () => {
    mockWebhookLookup();
    const raw = JSON.stringify({ id: 'evt_phase5_route', event: 'payment.captured', payload: { payment: { entity: { id: payment.id } } } });
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const response = await receiveWebhook(request('/api/webhooks/razorpay', raw, '1'.repeat(64)));
    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(processVerifiedPayment).not.toHaveBeenCalled();
  });

  it('returns a retryable error when database payment processing fails', async () => {
    const lookup = mockWebhookLookup();
    processVerifiedPayment.mockResolvedValue({ ok: false, error: 'Payment processing failed' });
    const raw = JSON.stringify({ id: 'evt_phase5_route', event: 'payment.captured', payload: { payment: { entity: { id: payment.id } } } });
    const signature = createHmac('sha256', 'webhook-secret').update(raw).digest('hex');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(payment), { status: 200 })));
    const response = await receiveWebhook(request('/api/webhooks/razorpay', raw, signature));
    expect(response.status).toBe(502);
    expect(lookup.updateEq).not.toHaveBeenCalled();
  });
});
