import { describe, expect, it, vi } from 'vitest';
import { getAdminResource } from '@/server/admin-resources';
import { HttpError } from '@/server/http';

function fakeService(result: { data?: unknown[]; count?: number | null; error?: unknown } = {}) {
  const chain: any = {};
  for (const method of ['or', 'eq', 'not', 'is', 'order']) chain[method] = vi.fn(() => chain);
  chain.range = vi.fn().mockResolvedValue({ data: result.data ?? [], count: result.count === null ? null : result.count ?? 0, error: result.error ?? null });
  const select = vi.fn(() => chain);
  const from = vi.fn(() => ({ select }));
  return { service: { from } as any, chain, select, from };
}

describe('Phase 7 administrative resource queries', () => {
  it('uses exact counts, allowlisted filters, ordering, and range pagination', async () => {
    const { service, chain, select, from } = fakeService({ data: [{ id: 'row' }], count: 42 });
    const result = await getAdminResource(service, 'templates', { page: 2, pageSize: 10, search: 'love', status: 'published' });
    expect(from).toHaveBeenCalledWith('templates');
    expect(select).toHaveBeenCalledWith(expect.stringContaining('category:categories'), { count: 'exact' });
    expect(chain.or).toHaveBeenCalledWith('name.ilike.%love%,slug.ilike.%love%,description.ilike.%love%');
    expect(chain.eq).toHaveBeenCalledWith('status', 'published');
    expect(chain.order).toHaveBeenCalledWith('updated_at', { ascending: false });
    expect(chain.range).toHaveBeenCalledWith(10, 19);
    expect(result).toMatchObject({ total: 42, page: 2, pageSize: 10, pageCount: 5 });
  });

  it('normalizes one-to-one PostgREST relations and suspended-user filters', async () => {
    const { service, chain } = fakeService({ data: [{ id: 'u1', category: [{ slug: 'birthday' }] }], count: 1 });
    const result = await getAdminResource(service, 'users', { page: 1, pageSize: 10, search: '', status: 'suspended' });
    expect(chain.not).toHaveBeenCalledWith('suspended_at', 'is', null);
    expect(result.items[0]?.category).toEqual({ slug: 'birthday' });
  });

  it('uses the correct boolean status column for categories and plans', async () => {
    const categories = fakeService();
    await getAdminResource(categories.service, 'categories', { page: 1, pageSize: 10, search: '', status: 'inactive' });
    expect(categories.chain.eq).toHaveBeenCalledWith('is_active', false);
    const plans = fakeService();
    await getAdminResource(plans.service, 'plans', { page: 1, pageSize: 10, search: '', status: 'active' });
    expect(plans.chain.eq).toHaveBeenCalledWith('active', true);
  });

  it('fails closed instead of treating a missing exact count as zero', async () => {
    const { service } = fakeService({ data: [{ id: 'row' }], count: null });
    await expect(getAdminResource(service, 'templates', { page: 1, pageSize: 10, search: '', status: '' })).rejects.toMatchObject({ status: 503 });
  });

  it('fails closed when the administrative query fails', async () => {
    const { service } = fakeService({ error: { message: 'private database detail' } });
    await expect(getAdminResource(service, 'audit', { page: 1, pageSize: 10, search: '', status: '' })).rejects.toMatchObject({ status: 503 });
  });
});

describe('Phase 7 administrative error boundary', () => {
  it('does not expose provider error messages', async () => {
    const { service } = fakeService({ error: { message: 'secret provider detail' } });
    try {
      await getAdminResource(service, 'payments', { page: 1, pageSize: 10, search: '', status: '' });
      throw new Error('Expected query to fail');
    } catch (error) {
      expect(error).toBeInstanceOf(HttpError);
      expect((error as HttpError).message).not.toContain('secret');
    }
  });
});
