import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ getCurrentUser: vi.fn(), createSupabaseServerClient: vi.fn(), from: vi.fn(), select: vi.fn(), eq: vi.fn(), maybeSingle: vi.fn() }));
vi.mock('@/server/supabase/server', () => ({ getCurrentUser: mocks.getCurrentUser, createSupabaseServerClient: mocks.createSupabaseServerClient }));
vi.mock('@/server/supabase/service', () => ({ createSupabaseServiceClient: vi.fn() }));

import { requireUser } from '@/server/authz';

const user = { id: '10000000-0000-4000-8000-000000000001', email: 'owner@example.com' };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getCurrentUser.mockResolvedValue({ user, configured: true });
  mocks.maybeSingle.mockResolvedValue({ data: { suspended_at: null }, error: null });
  mocks.eq.mockReturnValue({ maybeSingle: mocks.maybeSingle });
  mocks.select.mockReturnValue({ eq: mocks.eq });
  mocks.from.mockReturnValue({ select: mocks.select });
  mocks.createSupabaseServerClient.mockResolvedValue({ from: mocks.from });
});

describe('Phase 7 suspended-session enforcement', () => {
  it('rejects an already-issued session when the protected profile is suspended', async () => {
    mocks.maybeSingle.mockResolvedValueOnce({ data: { suspended_at: '2026-12-25T00:00:00Z' }, error: null });
    await expect(requireUser()).rejects.toMatchObject({ status: 403 });
  });

  it('keeps the legacy schema usable before the Phase 7 column is deployed', async () => {
    mocks.maybeSingle.mockResolvedValueOnce({ data: null, error: { code: 'PGRST204', message: 'column not found' } });
    await expect(requireUser()).resolves.toEqual(user);
  });

  it('fails closed for other profile-status database errors', async () => {
    mocks.maybeSingle.mockResolvedValueOnce({ data: null, error: { code: 'PGRST500', message: 'private detail' } });
    await expect(requireUser()).rejects.toMatchObject({ status: 503 });
  });

  it('allows an account without a profile row when Auth is otherwise valid', async () => {
    mocks.maybeSingle.mockResolvedValueOnce({ data: null, error: null });
    await expect(requireUser()).resolves.toEqual(user);
  });
});
