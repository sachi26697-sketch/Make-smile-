import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { assertSameOrigin, getRequestOrigin, HttpError } from '@/server/http';

function request(url: string, headers: Record<string, string>) {
  return new NextRequest(url, { headers });
}

describe('same-origin request protection', () => {
  it('uses the actual host instead of the internal Next.js URL', () => {
    const req = request('http://localhost:3000/api/auth/login', {
      host: '127.0.0.1:3000',
      origin: 'http://127.0.0.1:3000',
    });
    expect(getRequestOrigin(req)).toBe('http://127.0.0.1:3000');
    expect(() => assertSameOrigin(req)).not.toThrow();
  });

  it('rejects a cross-origin request even when forwarded headers name the attacker', () => {
    const req = request('http://127.0.0.1:3000/api/auth/login', {
      host: '127.0.0.1:3000',
      origin: 'https://attacker.example',
      'x-forwarded-host': 'attacker.example',
      'x-forwarded-proto': 'https',
    });
    expect(() => assertSameOrigin(req)).toThrowError(HttpError);
  });

  it('does not trust a forwarded host to change the expected origin', () => {
    const req = request('http://127.0.0.1:3000/api/auth/login', {
      host: '127.0.0.1:3000',
      origin: 'http://127.0.0.1:3000',
      'x-forwarded-host': 'attacker.example',
    });
    expect(getRequestOrigin(req)).toBe('http://127.0.0.1:3000');
    expect(() => assertSameOrigin(req)).not.toThrow();
  });

  it('rejects missing, malformed, and non-canonical origins', () => {
    for (const origin of [undefined, 'null', 'https://attacker.example/path']) {
      const req = request('http://127.0.0.1:3000/api/auth/login', {
        host: '127.0.0.1:3000',
        ...(origin ? { origin } : {}),
      });
      expect(() => assertSameOrigin(req)).toThrowError(HttpError);
    }
  });
});
