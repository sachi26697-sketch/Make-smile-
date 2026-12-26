import type { Metadata } from 'next';
import Link from 'next/link';
import { AdminControls } from '@/components/admin/admin-controls';
import { requireAdmin } from '@/server/authz';
import { HttpError } from '@/server/http';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Super Admin', robots: { index: false, follow: false } };

export default async function AdminPage() {
  try {
    await requireAdmin();
    return <main className="dashboard-page admin-page"><AdminControls /></main>;
  } catch (error) {
    const denied = error instanceof HttpError && (error.status === 401 || error.status === 403);
    return <main className="dashboard-page"><div className="site-container dashboard-empty" role="alert"><p className="eyebrow">Administrator access required</p><h1>{denied ? 'This area is restricted.' : 'Administration is unavailable.'}</h1><p>{denied ? 'Your account does not have an authorized admin role. No administrative data or controls were exposed.' : 'Please try again later. No administrative action was performed.'}</p><Link className="button button-secondary" href="/dashboard">Return to dashboard</Link></div></main>;
  }
}
