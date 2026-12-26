import type { Metadata } from 'next';
import Link from 'next/link';
import { AdminControls } from '@/components/admin/admin-controls';
import { requireAdmin } from '@/server/authz';
import { HttpError } from '@/server/http';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Super Admin', robots: { index: false, follow: false } };

function adminFallback(error: unknown) {
  const status = error instanceof HttpError ? error.status : null;
  if (status === 401) {
    return {
      title: 'Sign in to continue.',
      message: 'Please sign in with an authorized admin account. No administrative data or controls were exposed.',
      href: '/login?next=/admin',
      label: 'Sign in',
    };
  }
  if (status === 403) {
    return {
      title: 'This area is restricted.',
      message: 'Your account does not have an authorized admin role. No administrative data or controls were exposed.',
      href: '/dashboard',
      label: 'Return to dashboard',
    };
  }
  return {
    title: 'Administration is unavailable.',
    message: 'Authentication or privileged administration is not configured, or the service is temporarily unavailable. No administrative action was performed.',
    href: '/dashboard',
    label: 'Return to dashboard',
  };
}

export default async function AdminPage() {
  try {
    await requireAdmin();
    return <main className="dashboard-page admin-page"><AdminControls /></main>;
  } catch (error) {
    const fallback = adminFallback(error);
    return <main className="dashboard-page"><div className="site-container dashboard-empty" role="alert"><p className="eyebrow">Administrator access required</p><h1>{fallback.title}</h1><p>{fallback.message}</p><Link className="button button-secondary" href={fallback.href}>{fallback.label}</Link></div></main>;
  }
}
