import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ requireAdmin: vi.fn() }));
vi.mock('@/server/authz', () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock('@/components/admin/admin-controls', () => ({ AdminControls: () => null }));

import AdminPage from '@/app/(admin)/admin/page';
import { HttpError } from '@/server/http';

async function renderFallback(error: unknown) {
  mocks.requireAdmin.mockRejectedValueOnce(error);
  return renderToStaticMarkup(await AdminPage());
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('Phase 7 admin page access states', () => {
  it('offers an admin login link to an anonymous visitor', async () => {
    const markup = await renderFallback(new HttpError(401, 'Authentication required'));
    expect(markup).toContain('Sign in to continue.');
    expect(markup).toContain('/login?next=/admin');
    expect(markup).not.toContain('Your account does not have an authorized admin role');
  });

  it('keeps the restricted state for an authenticated non-admin', async () => {
    const markup = await renderFallback(new HttpError(403, 'Administrator access required'));
    expect(markup).toContain('This area is restricted.');
    expect(markup).toContain('Your account does not have an authorized admin role');
    expect(markup).toContain('/dashboard');
  });

  it('does not blame the admin role when configuration is unavailable', async () => {
    const markup = await renderFallback(new HttpError(503, 'Authentication is not configured'));
    expect(markup).toContain('Administration is unavailable.');
    expect(markup).toContain('Authentication or privileged administration is not configured');
    expect(markup).not.toContain('Sign in to continue.');
  });

  it('renders the workspace after the admin guard succeeds', async () => {
    mocks.requireAdmin.mockResolvedValueOnce({ id: '10000000-0000-4000-8000-000000000001' });
    const markup = renderToStaticMarkup(await AdminPage());
    expect(markup).toContain('admin-page');
    expect(markup).not.toContain('Administration is unavailable.');
  });
});
