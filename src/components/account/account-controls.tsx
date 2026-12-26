'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { DeleteProjectButton } from './delete-project-button';
import { Icon } from '@/components/ui/icon';

export type AccountProject = { id: string; title: string; status: string };
export type AccountNotification = { id: string; type: string; title: string; body: string; read_at: string | null; created_at: string };

export function AccountControls({ projects, notifications }: { projects: AccountProject[]; notifications: AccountNotification[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function deleteScope(scope: 'projects' | 'account') {
    const account = scope === 'account';
    const confirmation = account
      ? 'Permanently queue deletion of your Auth account, every project, and owned Storage objects? Payment audit records required for accounting will be retained. Provider-retained backups may follow the provider’s retention policy.'
      : 'Queue deletion of every project you own? Your Auth account will remain. Access and public URLs will be disabled first.';
    if (!window.confirm(confirmation)) return;
    const password = window.prompt('Enter your current password to confirm this destructive action.');
    if (!password) return;
    setBusy(true); setMessage('');
    try {
      const response = await fetch('/api/account/deletion', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scope, confirmation: account ? 'DELETE_ACCOUNT' : 'DELETE_ALL_PROJECTS', password }), cache: 'no-store',
      });
      const payload = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) throw new Error(payload?.error ?? 'Deletion could not be queued');
      setMessage(account ? 'Account deletion queued. Cleanup runs in stages and retries failures.' : 'All project deletion jobs were queued. Your account remains active.');
      router.refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Deletion could not be queued'); }
    finally { setBusy(false); }
  }

  async function markRead(id: string) {
    const response = await fetch('/api/account/notifications', {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }), cache: 'no-store',
    });
    if (response.ok) router.refresh();
  }

  return <div className="account-controls">
    <section className="account-panel"><div className="admin-section-heading"><h2>Notifications</h2><p>Payment, expiry, and deletion updates appear here in your account.</p></div>{notifications.length ? <ul className="notification-list">{notifications.map((notification) => <li key={notification.id} className={notification.read_at ? '' : 'unread'}><div><strong>{notification.title}</strong><p>{notification.body}</p><time dateTime={notification.created_at}>{new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(new Date(notification.created_at))} UTC</time></div>{!notification.read_at ? <button className="button button-secondary button-sm" onClick={() => void markRead(notification.id)}>Mark read</button> : null}</li>)}</ul> : <p>No notifications yet.</p>}</section>
    <section className="account-panel"><div className="admin-section-heading"><h2>Delete one project</h2><p>Each deletion requires confirmation, revokes access, and disables the public URL before cleanup.</p></div>{projects.length ? <ul className="account-project-list">{projects.map((project) => <li key={project.id}><div><strong>{project.title}</strong><small>{project.status.replaceAll('_', ' ')}</small></div><DeleteProjectButton projectId={project.id} title={project.title} /></li>)}</ul> : <p>You have no projects to delete.</p>}</section>
    <section className="account-panel account-danger"><div className="admin-section-heading"><h2>Delete all project data</h2><p>Keep your Auth account while queuing every owned project for two-stage cleanup.</p></div><button className="button button-secondary" disabled={busy} onClick={() => void deleteScope('projects')}><Icon name="close" /> Delete all project data</button></section>
    <section className="account-panel account-danger"><div className="admin-section-heading"><h2>Delete account</h2><p>This also queues Auth deletion after project and Storage cleanup. Required payment audit records are retained; provider-retained backups are not promised to disappear immediately.</p></div><button className="button button-danger" disabled={busy} onClick={() => void deleteScope('account')}><Icon name="close" /> Delete my account</button></section>
    {message ? <p className="account-message" role="status">{message}</p> : null}
  </div>;
}
