import type { NextRequest } from 'next/server';
import { HttpError, noStoreJson, routeErrorResponse } from '@/server/http';
import { runLifecycleCleanup } from '@/server/payments/lifecycle';
import { secureCompare } from '@/server/payments/razorpay';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function authorize(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) throw new HttpError(503, 'Scheduled cleanup is not configured');
  const authorization = request.headers.get('authorization');
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7).trim() : request.headers.get('x-cron-secret')?.trim();
  if (!token || !secureCompare(token, secret)) throw new HttpError(401, 'Invalid cleanup authorization');
}

async function handler(request: NextRequest) {
  try {
    authorize(request);
    return noStoreJson({ ok: true, ...(await runLifecycleCleanup()) });
  } catch (error) {
    return routeErrorResponse(error);
  }
}

export { handler as GET, handler as POST };
