import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AccountControls, type AccountNotification, type AccountProject } from '@/components/account/account-controls';
import { createSupabaseServerClient } from '@/server/supabase/server';
import { requireUser } from '@/server/authz';

export const metadata: Metadata = { title: 'Account & notifications', robots: { index: false, follow: false } };

export default async function AccountPage() {
  const user = await requireUser().catch(() => null);
  if (!user) redirect('/login?next=/account');
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect('/login?next=/account');
  const [projectsResult, notificationsResult] = await Promise.all([
    supabase.from('user_projects').select('id, title, status').eq('owner_id', user.id).order('updated_at', { ascending: false }),
    supabase.from('notifications').select('id, type, title, body, read_at, created_at').eq('user_id', user.id).order('created_at', { ascending: false }).limit(50),
  ]);
  const projects: AccountProject[] = (projectsResult.data ?? []) as AccountProject[];
  const notifications: AccountNotification[] = (notificationsResult.data ?? []) as AccountNotification[];
  return <main className="dashboard-page account-page"><div className="site-container account-container"><p className="eyebrow">Your account</p><h1>Access, notifications & deletion</h1><p className="account-intro">Signed in as <strong>{user.email}</strong>. Destructive actions always require confirmation and run through server-side lifecycle checks.</p>{projectsResult.error || notificationsResult.error ? <p role="alert">Some account information could not be loaded. No deletion action was performed.</p> : <AccountControls projects={projects} notifications={notifications} />}</div></main>;
}
