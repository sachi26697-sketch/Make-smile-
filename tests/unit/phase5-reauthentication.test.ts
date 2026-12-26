import type { User } from '@supabase/supabase-js';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { createClient, signInWithPassword } = vi.hoisted(() => ({
  createClient: vi.fn(),
  signInWithPassword: vi.fn(),
}));

vi.mock('@supabase/supabase-js', () => ({ createClient }));

import { requireRecentPassword } from '@/server/reauthentication';

const request = () => new NextRequest('http://localhost:3000/api/account/deletion', {
  headers: { 'x-forwarded-for': '192.0.2.44' },
});
const user = (id: string, email = 'owner@example.com') => ({ id, email }) as User;

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'publishable-test-key');
  createClient.mockReturnValue({ auth: { signInWithPassword } });
  signInWithPassword.mockResolvedValue({ data: { user: { id: '10000000-0000-4000-8000-000000000991' } }, error: null });
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('destructive-action reauthentication', () => {
  it('verifies the current password in a non-persisting client and matches the user ID', async () => {
    const account = user('10000000-0000-4000-8000-000000000991');
    await expect(requireRecentPassword(request(), account, 'correct-password')).resolves.toBeUndefined();
    expect(signInWithPassword).toHaveBeenCalledWith({ email: account.email, password: 'correct-password' });
    expect(createClient).toHaveBeenCalledWith('https://example.supabase.co', 'publishable-test-key', {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  });

  it('rejects a password for a different account', async () => {
    signInWithPassword.mockResolvedValue({ data: { user: { id: '10000000-0000-4000-8000-000000000992' } }, error: null });
    await expect(requireRecentPassword(request(), user('10000000-0000-4000-8000-000000000993'), 'correct-password'))
      .rejects.toMatchObject({ status: 401 });
  });

  it('rejects invalid credentials without leaking the provider error', async () => {
    signInWithPassword.mockResolvedValue({ data: { user: null }, error: { message: 'private auth detail' } });
    await expect(requireRecentPassword(request(), user('10000000-0000-4000-8000-000000000994'), 'wrong-password'))
      .rejects.toMatchObject({ status: 401, message: 'Password reauthentication failed' });
  });

  it('rate-limits repeated password attempts', async () => {
    const account = user('10000000-0000-4000-8000-000000000995');
    signInWithPassword.mockResolvedValue({ data: { user: { id: account.id } }, error: null });
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await requireRecentPassword(request(), account, 'correct-password');
    }
    await expect(requireRecentPassword(request(), account, 'correct-password')).rejects.toMatchObject({ status: 429 });
    expect(signInWithPassword).toHaveBeenCalledTimes(5);
  });
});
