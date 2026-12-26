import { createHash } from 'node:crypto';
import type { NextRequest } from 'next/server';

type Bucket = { count: number; resetAt: number };
const globalRateLimit = globalThis as unknown as { makeSmileRateLimits?: Map<string, Bucket> };
const buckets = globalRateLimit.makeSmileRateLimits ?? new Map<string, Bucket>();
globalRateLimit.makeSmileRateLimits = buckets;

function hash(value: string) {
  return createHash('sha256').update(value).digest('hex').slice(0, 24);
}

export function rateLimitKey(request: NextRequest, route: string, identity = 'anonymous') {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0].trim();
  const address = forwarded || request.headers.get('x-real-ip') || 'unknown';
  return hash(`${route}:${address}:${identity}`);
}

export function consumeRateLimit(key: string, limit: number, windowMs: number, now = Date.now()) {
  for (const [existingKey, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(existingKey);
  }
  if (buckets.size >= 5000 && !buckets.has(key)) {
    const oldest = buckets.keys().next().value as string | undefined;
    if (oldest) buckets.delete(oldest);
  }
  const existing = buckets.get(key);
  const bucket = existing && existing.resetAt > now
    ? existing
    : { count: 0, resetAt: now + windowMs };
  bucket.count += 1;
  buckets.set(key, bucket);
  return {
    allowed: bucket.count <= limit,
    limit,
    remaining: Math.max(0, limit - bucket.count),
    resetAt: Math.ceil(bucket.resetAt / 1000),
  };
}

export function rateLimitHeaders(result: ReturnType<typeof consumeRateLimit>) {
  return {
    'X-RateLimit-Limit': String(result.limit),
    'X-RateLimit-Remaining': String(result.remaining),
    'X-RateLimit-Reset': String(result.resetAt),
    ...(result.allowed ? {} : { 'Retry-After': String(Math.max(1, result.resetAt - Math.ceil(Date.now() / 1000))) }),
  };
}

export function withRateLimitHeaders<ResponseType extends Response>(
  response: ResponseType,
  result: ReturnType<typeof consumeRateLimit>,
) {
  Object.entries(rateLimitHeaders(result)).forEach(([name, value]) => response.headers.set(name, value));
  return response;
}
