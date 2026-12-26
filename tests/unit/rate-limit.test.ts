import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { consumeRateLimit, rateLimitHeaders } from '@/server/rate-limit';

describe('rate limiting', () => {
  it('allows bounded requests and then returns 429 metadata', () => {
    const key = randomUUID();
    const now = 1_000_000;
    expect(consumeRateLimit(key, 2, 1000, now).allowed).toBe(true);
    expect(consumeRateLimit(key, 2, 1000, now).allowed).toBe(true);
    const limited = consumeRateLimit(key, 2, 1000, now);
    expect(limited.allowed).toBe(false);
    expect(limited.remaining).toBe(0);
    expect(rateLimitHeaders(limited)['Retry-After']).toBeDefined();
  });

  it('starts a fresh window after expiry', () => {
    const key = randomUUID();
    consumeRateLimit(key, 1, 1000, 0);
    expect(consumeRateLimit(key, 1, 1000, 1001).allowed).toBe(true);
  });
});
