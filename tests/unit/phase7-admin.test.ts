import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(), requireRecentPassword: vi.fn(), createSupabaseServiceClient: vi.fn(), rpc: vi.fn(), from: vi.fn(),
}));
vi.mock('@/server/authz', () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock('@/server/reauthentication', () => ({ requireRecentPassword: mocks.requireRecentPassword }));
vi.mock('@/server/supabase/service', () => ({ createSupabaseServiceClient: mocks.createSupabaseServiceClient }));

import { POST as manageAction } from '@/app/api/admin/manage/route';
import { POST as legacyAdminAction } from '@/app/api/admin/actions/route';
import { GET as adminData } from '@/app/api/admin/data/route';
import { parseAdminResourceQuery } from '@/server/admin-resources';
import { HttpError } from '@/server/http';

const origin = 'https://admin.example';
const admin = { id: '10000000-0000-4000-8000-000000000001', email: 'admin@example.com' };
const uuid = (last: string) => `20000000-0000-4000-8000-${last.padStart(12, '0')}`;
const category = { slug: 'testing', name: 'Testing', description: 'Test category', sortOrder: 4, isActive: true };
const template = {
  categoryId: uuid('1'), slug: 'test-template', name: 'Test template', description: 'A complete test template description.',
  shortDescription: 'A test', thumbnailPath: '/images/template-placeholder.svg', previewImageAlt: 'Test preview', featured: false,
  addedOrder: 2, popularityRank: 2, interaction: 'Try the test interaction',
};
const configuration = { theme: 'blush', layout: 'card', accent: '#a43f58' };
const editableFields = [{ key: 'recipient', label: 'Recipient', type: 'text', required: true, maxLength: 60 }];
const contentSchema = { type: 'object', properties: { recipient: { type: 'string', maxLength: 60 } }, required: ['recipient'], additionalProperties: false };
const customizationSchema = { allowedFonts: ['display'], allowedColors: ['#a43f58'], allowedMedia: ['image/png'], allowedLayouts: ['card'] };
const demoContent = { recipient: 'Asha' };
const schema = { contentSchema, editableFields, customizationSchema };

function request(action: string, payload: Record<string, unknown>, requestOrigin = origin) {
  return new NextRequest(`${origin}/api/admin/manage`, {
    method: 'POST', headers: { host: 'admin.example', origin: requestOrigin, 'content-type': 'application/json' },
    body: JSON.stringify({ action, ...payload }),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireAdmin.mockResolvedValue(admin);
  mocks.requireRecentPassword.mockResolvedValue(undefined);
  mocks.rpc.mockReset();
  mocks.rpc.mockResolvedValue({ data: null, error: null });
  mocks.from.mockReset();
  mocks.createSupabaseServiceClient.mockReturnValue({ rpc: mocks.rpc, from: mocks.from });
});

describe('Phase 7 admin route permissions', () => {
  it('rejects a cross-origin mutation before reading the admin role', async () => {
    const response = await manageAction(request('create_category', category, 'https://attacker.example'));
    expect(response.status).toBe(403);
    expect(mocks.requireAdmin).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('rejects traversal-like preview paths before any mutation', async () => {
    const response = await manageAction(request('create_template', { ...template, thumbnailPath: 'template-previews/templates/../secret.png' }));
    expect(response.status).toBe(400);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('rejects a non-admin before any mutation', async () => {
    mocks.requireAdmin.mockRejectedValueOnce(new HttpError(403, 'Administrator access required'));
    const response = await manageAction(request('create_category', category));
    expect(response.status).toBe(403);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('requires fresh password verification before a destructive category deletion', async () => {
    mocks.requireRecentPassword.mockRejectedValueOnce(new HttpError(401, 'Password reauthentication failed'));
    const response = await manageAction(request('delete_category', { categoryId: uuid('2'), password: 'wrong-password' }));
    expect(response.status).toBe(401);
    expect(mocks.requireRecentPassword).toHaveBeenCalledWith(expect.any(NextRequest), admin, 'wrong-password');
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('rejects a content schema that disagrees with editable fields', async () => {
    const response = await manageAction(request('save_schema', {
      versionId: uuid('6'),
      contentSchema: { type: 'object', properties: {}, required: [], additionalProperties: false },
      editableFields,
      customizationSchema,
    }));
    expect(response.status).toBe(400);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('rejects renderer keys outside the explicit allowlist', async () => {
    const response = await manageAction(request('create_version', {
      templateId: uuid('5'), versionNumber: 2, configuration, ...schema, demoContent, rendererKey: 'not-a-renderer',
    }));
    expect(response.status).toBe(400);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('requires a reason before suspending an account', async () => {
    const response = await manageAction(request('suspend_user', { userId: uuid('3'), suspended: true, reason: ' ', password: 'correct-password' }));
    expect(response.status).toBe(400);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('maps a missing RPC record to a safe 404 response', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: null, error: { message: 'Category not found' } });
    const response = await manageAction(request('delete_category', { categoryId: uuid('2'), password: 'correct-password' }));
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'The requested record was not found' });
  });

  it('requires an authenticated admin for the paginated data endpoint', async () => {
    mocks.requireAdmin.mockRejectedValueOnce(new HttpError(403, 'Administrator access required'));
    const response = await adminData(new NextRequest(`${origin}/api/admin/data?resource=users`, { headers: { host: 'admin.example' } }));
    expect(response.status).toBe(403);
    expect(mocks.createSupabaseServiceClient).not.toHaveBeenCalled();
  });
});

describe('Phase 7 administrative operation coverage', () => {
  it.each([
    ['create_category', category, 'admin_create_category'],
    ['update_category', { ...category, categoryId: uuid('4') }, 'admin_update_category'],
    ['reorder_category', { categoryId: uuid('4'), direction: 'up' }, 'admin_reorder_category'],
    ['create_template', template, 'admin_create_template'],
    ['update_template', { ...template, templateId: uuid('5') }, 'admin_update_template'],
    ['create_version', { templateId: uuid('5'), versionNumber: 2, configuration, ...schema, demoContent, rendererKey: 'generic' }, 'admin_create_template_version'],
    ['update_version', { versionId: uuid('6'), configuration, status: 'draft', demoContent, rendererKey: 'generic' }, 'admin_update_template_version'],
    ['save_schema', { versionId: uuid('6'), ...schema }, 'admin_save_template_schema'],
    ['update_support', { requestId: uuid('7'), status: 'in_progress', adminNote: 'Investigating' }, 'admin_update_support_request'],
    ['update_design', { projectId: uuid('8'), title: 'Moderated design', content: demoContent, settings: { theme: 'blush' } }, 'admin_update_design'],
    ['update_plan', { planId: '1_day', amountPaise: 29900, durationSeconds: 86400, active: true }, 'admin_update_plan'],
  ])('%s calls its audited RPC with the verified actor', async (action, payload, rpcName) => {
    const response = await manageAction(request(action, payload));
    expect(response.status).toBe(200);
    expect(mocks.rpc).toHaveBeenCalledWith(rpcName, expect.objectContaining({ p_actor_id: admin.id }));
    expect(mocks.requireRecentPassword).not.toHaveBeenCalled();
  });

  it.each([
    ['delete_category', { categoryId: uuid('2'), password: 'correct-password' }, 'admin_delete_category'],
    ['publish_version', { versionId: uuid('6'), password: 'correct-password' }, 'admin_publish_template_version'],
    ['archive_template', { templateId: uuid('5'), password: 'correct-password' }, 'admin_archive_template'],
    ['suspend_user', { userId: uuid('3'), suspended: true, reason: 'Safety review', password: 'correct-password' }, 'admin_set_user_suspended'],
    ['set_user_role', { userId: uuid('3'), role: 'admin', password: 'correct-password' }, 'admin_set_user_role'],
    ['moderate_site', { siteId: uuid('9'), status: 'disabled', password: 'correct-password' }, 'admin_moderate_site'],
    ['revoke_entitlement', { entitlementId: uuid('10'), password: 'correct-password' }, 'admin_revoke_entitlement'],
    ['expire_project', { projectId: uuid('8'), password: 'correct-password' }, 'admin_queue_project_deletion'],
    ['retry_deletion', { jobId: uuid('11'), password: 'correct-password' }, 'admin_retry_deletion'],
    ['delete_project', { projectId: uuid('8'), password: 'correct-password' }, 'admin_queue_project_deletion'],
    ['delete_account', { userId: uuid('3'), password: 'correct-password' }, 'admin_queue_account_deletion'],
  ])('%s reauthenticates and calls its audited RPC', async (action, payload, rpcName) => {
    const response = await manageAction(request(action, payload));
    expect(response.status).toBe(200);
    expect(mocks.requireRecentPassword).toHaveBeenCalledWith(expect.any(NextRequest), admin, 'correct-password');
    expect(mocks.rpc).toHaveBeenCalledWith(rpcName, expect.objectContaining({ p_actor_id: admin.id }));
  });

  it('does not write orders or entitlements when a plan default changes', async () => {
    const response = await manageAction(request('update_plan', { planId: '1_day', amountPaise: 31900, durationSeconds: 90000, active: true }));
    expect(response.status).toBe(200);
    expect(mocks.rpc).toHaveBeenCalledWith('admin_update_plan', expect.objectContaining({ p_amount_paise: 31900, p_duration_seconds: 90000 }));
    expect(mocks.from).not.toHaveBeenCalled();
  });
});

describe('Phase 7 legacy admin compatibility', () => {
  it('uses the audited plan RPC instead of a direct table update', async () => {
    const response = await legacyAdminAction(request('update_plan', { planId: '1_day', amountPaise: 29900, durationSeconds: 86400, active: true }));
    expect(response.status).toBe(200);
    expect(mocks.rpc).toHaveBeenCalledWith('admin_update_plan', expect.objectContaining({ p_actor_id: admin.id, p_amount_paise: 29900 }));
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it('uses the transactional account-deletion wrapper with reauthentication', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: uuid('12'), error: null });
    const response = await legacyAdminAction(request('delete_account', { userId: uuid('3'), password: 'correct-password' }));
    expect(response.status).toBe(200);
    expect(mocks.requireRecentPassword).toHaveBeenCalled();
    expect(mocks.rpc).toHaveBeenCalledWith('admin_queue_account_deletion', { p_actor_id: admin.id, p_user_id: uuid('3') });
    expect(mocks.from).not.toHaveBeenCalled();
  });
});

describe('Phase 7 resource query allowlists', () => {
  it('accepts bounded pagination and strips PostgREST filter punctuation', () => {
    const parsed = parseAdminResourceQuery(new URLSearchParams('resource=templates&page=2&pageSize=25&search=love%25%28test%29&status=published'));
    expect(parsed.resource).toBe('templates');
    expect(parsed.query).toEqual({ page: 2, pageSize: 25, search: 'lovetest', status: 'published' });
  });

  it.each(['resource=unknown', 'resource=templates&page=0', 'resource=templates&pageSize=51', 'resource=templates&status=deleted'])('rejects invalid input: %s', (query) => {
    expect(() => parseAdminResourceQuery(new URLSearchParams(query))).toThrow(HttpError);
  });

  it('does not allow status filters on resources without a status contract', () => {
    expect(() => parseAdminResourceQuery(new URLSearchParams('resource=audit&status=active'))).toThrow(HttpError);
  });
});
