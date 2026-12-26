import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { requireUser, requireAdmin, getOwnedProject, requireRecentPassword, createSupabaseServiceClient, rpc, from } = vi.hoisted(() => ({
  requireUser: vi.fn(),
  requireAdmin: vi.fn(),
  getOwnedProject: vi.fn(),
  requireRecentPassword: vi.fn(),
  createSupabaseServiceClient: vi.fn(),
  rpc: vi.fn(),
  from: vi.fn(),
}));

vi.mock('@/server/authz', () => ({ requireUser, requireAdmin, getOwnedProject }));
vi.mock('@/server/reauthentication', () => ({ requireRecentPassword }));
vi.mock('@/server/supabase/service', () => ({ createSupabaseServiceClient }));

import { POST as deleteAccountScope } from '@/app/api/account/deletion/route';
import { POST as deleteProject } from '@/app/api/projects/[projectId]/deletion/route';
import { POST as adminAction } from '@/app/api/admin/actions/route';
import { HttpError } from '@/server/http';

const origin = 'http://localhost:3000';
const user = { id: '10000000-0000-4000-8000-000000000996', email: 'owner@example.com' };
const projectId = '50000000-0000-4000-8000-000000000996';
const jobId = '90000000-0000-4000-8000-000000000996';
const password = 'correct-password';

function request(path: string, body: unknown) {
  return new NextRequest(`${origin}${path}`, {
    method: 'POST',
    headers: { host: 'localhost:3000', origin, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  rpc.mockReset();
  from.mockReset();
  requireUser.mockResolvedValue(user);
  requireAdmin.mockResolvedValue(user);
  getOwnedProject.mockResolvedValue({ id: projectId, owner_id: user.id });
  requireRecentPassword.mockResolvedValue(undefined);
  rpc.mockResolvedValue({ data: jobId, error: null });
  createSupabaseServiceClient.mockReturnValue({ rpc, from });
  from.mockImplementation((table: string) => {
    if (table === 'user_projects') {
      return { select: vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ data: [], error: null }) }) };
    }
    if (table === 'admin_audit_logs') return { insert: vi.fn().mockResolvedValue({ error: null }) };
    if (table === 'plans') {
      const maybeSingle = vi.fn().mockResolvedValue({ data: { id: '1_day' }, error: null });
      const select = vi.fn().mockReturnValue({ maybeSingle });
      const eq = vi.fn().mockReturnValue({ select });
      return { update: vi.fn().mockReturnValue({ eq }) };
    }
    throw new Error(`Unexpected table: ${table}`);
  });
});

describe('destructive route reauthentication guards', () => {
  it('rejects account deletion without a password before reading deletion storage', async () => {
    const response = await deleteAccountScope(request('/api/account/deletion', { scope: 'account', confirmation: 'DELETE_ACCOUNT' }));
    expect(response.status).toBe(400);
    expect(requireRecentPassword).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('rejects project deletion without a password before ownership or deletion work', async () => {
    const response = await deleteProject(request(`/api/projects/${projectId}/deletion`, { confirmation: 'DELETE_PROJECT' }), { params: Promise.resolve({ projectId }) });
    expect(response.status).toBe(400);
    expect(getOwnedProject).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('rejects destructive admin actions without a password', async () => {
    const response = await adminAction(request('/api/admin/actions', { action: 'delete_account', userId: user.id }));
    expect(response.status).toBe(400);
    expect(requireRecentPassword).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('queues account deletion only after matching recent password verification', async () => {
    const response = await deleteAccountScope(request('/api/account/deletion', { scope: 'account', confirmation: 'DELETE_ACCOUNT', password }));
    expect(response.status).toBe(202);
    expect(requireRecentPassword).toHaveBeenCalledWith(expect.any(NextRequest), user, password);
    expect(rpc).toHaveBeenCalledWith('queue_account_deletion', { p_user_id: user.id });
  });

  it('queues an owned project deletion after reauthentication and ownership checks', async () => {
    const response = await deleteProject(request(`/api/projects/${projectId}/deletion`, { confirmation: 'DELETE_PROJECT', password }), { params: Promise.resolve({ projectId }) });
    expect(response.status).toBe(202);
    expect(requireRecentPassword).toHaveBeenCalledWith(expect.any(NextRequest), user, password);
    expect(getOwnedProject).toHaveBeenCalledWith(projectId);
    expect(rpc).toHaveBeenCalledWith('queue_project_deletion', { p_project_id: projectId, p_reason: 'manual', p_user_id: user.id });
  });

  it('stops the deletion RPC when recent password verification fails', async () => {
    requireRecentPassword.mockRejectedValue(new HttpError(401, 'Password reauthentication failed'));
    const response = await deleteAccountScope(request('/api/account/deletion', { scope: 'account', confirmation: 'DELETE_ACCOUNT', password }));
    expect(response.status).toBe(401);
    expect(rpc).not.toHaveBeenCalled();
  });

  it('allows a non-destructive plan update without a password prompt', async () => {
    const response = await adminAction(request('/api/admin/actions', {
      action: 'update_plan', planId: '1_day', amountPaise: 29900, durationSeconds: 86400, active: true,
    }));
    expect(response.status).toBe(200);
    expect(requireRecentPassword).not.toHaveBeenCalled();
  });
});
