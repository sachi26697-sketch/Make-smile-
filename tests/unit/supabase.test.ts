import { afterEach, describe, expect, it, vi } from 'vitest';
import { createBrowserSupabase, isSupabaseConfigured } from '@/lib/supabase/browser';
import { getSupabaseCookieOptions } from '@/lib/supabase/config';

afterEach(() => vi.unstubAllEnvs());

describe('Supabase browser configuration', () => {
  it('returns no client and reports unconfigured when values are absent', () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', '');

    expect(isSupabaseConfigured()).toBe(false);
    expect(createBrowserSupabase()).toBeNull();
  });

  it('requires both the URL and publishable key', () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', '');
    expect(isSupabaseConfigured()).toBe(false);

    vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'test-publishable-key');
    expect(isSupabaseConfigured()).toBe(true);
  });
});

describe('Supabase cookie security', () => {
  it('allows non-Secure cookies only for explicit loopback HTTP development URLs', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000');
    expect(getSupabaseCookieOptions()).toMatchObject({ httpOnly: true, secure: false, sameSite: 'lax', path: '/' });

    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://example.com');
    expect(getSupabaseCookieOptions().secure).toBe(true);
  });

  it('uses Secure HTTP-only cookies for an HTTPS production origin', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://example.com');
    expect(getSupabaseCookieOptions()).toMatchObject({ httpOnly: true, secure: true, sameSite: 'lax' });
    expect(getSupabaseCookieOptions(false).httpOnly).toBe(false);
  });
});
