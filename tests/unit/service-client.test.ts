import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSupabaseServiceClient } from '@/server/supabase/service';

afterEach(() => vi.unstubAllEnvs());

describe('service-only Supabase client', () => {
  it('fails closed without a server secret', () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', '');
    expect(createSupabaseServiceClient()).toBeNull();
  });

  it('rejects a publishable key even if placed in the server variable', () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'sb_publishable_not_a_service_key');
    expect(createSupabaseServiceClient()).toBeNull();
  });
});
