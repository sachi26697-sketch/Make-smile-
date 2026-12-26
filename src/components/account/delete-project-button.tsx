'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Icon } from '@/components/ui/icon';

export function DeleteProjectButton({ projectId, title }: { projectId: string; title: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function remove() {
    if (!window.confirm(`Delete “${title}”? Access and the public URL will be disabled first. This cannot be undone.`)) return;
    const password = window.prompt('Enter your current password to confirm project deletion.');
    if (!password) return;
    setBusy(true); setMessage('');
    try {
      const response = await fetch(`/api/projects/${projectId}/deletion`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ confirmation: 'DELETE_PROJECT', password }), cache: 'no-store',
      });
      const payload = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) throw new Error(payload?.error ?? 'Project deletion could not be queued');
      setMessage('Deletion queued. Access and public access were revoked first.');
      router.refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Project deletion could not be queued'); }
    finally { setBusy(false); }
  }
  return <span className="delete-project-control"><button type="button" className="button button-secondary button-sm" disabled={busy} onClick={() => void remove()}><Icon name="close" />{busy ? 'Queueing…' : 'Delete project'}</button>{message ? <small role="status">{message}</small> : null}</span>;
}
