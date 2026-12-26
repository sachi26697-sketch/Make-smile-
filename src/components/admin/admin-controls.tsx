'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Icon, type IconName } from '@/components/ui/icon';
import type { AdminOverview, AdminResourceName } from '@/lib/admin/types';
import { AdminEditorDialog, type AdminEditor } from './admin-editors';
import { ResourceBrowser, type ActionRequest } from './admin-resource';
import { EmptyState, Modal, StatusBadge, formatDate, formatMoney, text } from './admin-shared';

type Section = 'overview' | AdminResourceName;
type NavItem = { id: Section; label: string; icon: IconName };
const navGroups: { label: string; items: NavItem[] }[] = [
  { label: 'Workspace', items: [
    { id: 'overview', label: 'Overview', icon: 'sparkles' }, { id: 'templates', label: 'Templates', icon: 'image' },
    { id: 'categories', label: 'Categories', icon: 'gift' }, { id: 'versions', label: 'Versions', icon: 'palette' },
    { id: 'schemas', label: 'Schemas', icon: 'lock' }, { id: 'users', label: 'Users & access', icon: 'users' },
  ] },
  { label: 'Content & access', items: [
    { id: 'projects', label: 'Projects', icon: 'palette' }, { id: 'designs', label: 'Design moderation', icon: 'palette' },
    { id: 'websites', label: 'Websites', icon: 'share' }, { id: 'support', label: 'Support', icon: 'mail' },
  ] },
  { label: 'Commerce', items: [
    { id: 'payments', label: 'Payments', icon: 'lock' }, { id: 'orders', label: 'Orders', icon: 'calendar' },
    { id: 'entitlements', label: 'Entitlements', icon: 'shield' }, { id: 'plans', label: 'Plans & pricing', icon: 'star' },
  ] },
  { label: 'Trust & safety', items: [
    { id: 'security', label: 'Payment security', icon: 'lock' }, { id: 'logs', label: 'Deletion logs', icon: 'clock' },
    { id: 'deletions', label: 'Deletion jobs', icon: 'refresh' }, { id: 'assets', label: 'Design assets', icon: 'image' },
    { id: 'audit', label: 'Audit trail', icon: 'shield' },
  ] },
];
const legacyActions = new Set(['revoke_entitlement', 'expire_project', 'retry_deletion', 'delete_project', 'delete_account']);

function MetricCard({ label, value, detail, icon, tone = '' }: { label: string; value: string | number; detail: string; icon: IconName; tone?: string }) {
  return <article className={`admin-metric ${tone}`}><div className="admin-metric-icon"><Icon name={icon} /></div><div><p>{label}</p><strong>{value}</strong><span>{detail}</span></div></article>;
}

function Overview({ data, onNavigate, onRefresh, loading, error }: { data: AdminOverview | null; onNavigate: (section: Section) => void; onRefresh: () => void; loading: boolean; error: string }) {
  if (loading && !data) return <div className="admin-overview-loading"><span className="admin-spinner" /><h2>Reading live operations…</h2><p>Verified administrator session · no cached statistics.</p></div>;
  if (error && !data) return <EmptyState title="Administration is unavailable" description={error} action={<button type="button" className="button button-secondary" onClick={onRefresh}><Icon name="refresh" />Try again</button>} />;
  if (!data) return null;
  const { metrics } = data;
  return <div className="admin-overview">
    <div className="admin-overview-heading"><div><p className="eyebrow">Super Admin · live operations</p><h1>Everything in one calm place.</h1><p>Real database counts, recent activity, and guarded controls for the entire MAKE SMILE platform.</p></div><button type="button" className="button button-secondary" onClick={onRefresh}><Icon name="refresh" />Refresh data</button></div>
    {error ? <p className="admin-error" role="alert">{error}</p> : null}
    <div className="admin-metrics-grid">
      <MetricCard label="Registered users" value={metrics.users} detail="Auth-backed profiles" icon="users" />
      <MetricCard label="Projects" value={metrics.projects} detail="Private and published designs" icon="palette" />
      <MetricCard label="Active websites" value={metrics.publishedSites} detail="Currently published snapshots" icon="share" />
      <MetricCard label="Templates" value={metrics.templates} detail="Catalog records" icon="image" />
      <MetricCard label="Captured value" value={formatMoney(metrics.capturedRevenuePaise)} detail={`${metrics.payments} payment records`} icon="lock" tone="metric-dark" />
      <MetricCard label="Orders" value={metrics.orders} detail="Immutable order snapshots" icon="calendar" />
      <MetricCard label="Open support" value={metrics.support} detail="Open or in progress" icon="mail" />
      <MetricCard label="Audit events" value={metrics.auditEvents} detail="Administrative history" icon="shield" />
    </div>
    <div className="admin-overview-grid">
      <section className="admin-panel"><div className="admin-panel-heading"><div><p className="eyebrow">Recent activity</p><h2>Audit trail</h2></div><button type="button" className="admin-text-button" onClick={() => onNavigate('audit')}>Open audit <Icon name="arrow-right" /></button></div>
        {data.recentActivity.length ? <div className="admin-activity-list">{data.recentActivity.slice(0, 8).map((row) => <div className="admin-activity-row" key={String(row.id)}><span className="admin-activity-icon"><Icon name="shield" /></span><div><strong>{text(row.action).replaceAll('_', ' ')}</strong><p>{text(row.entity_type)} · {text(row.entity_id)}</p></div><time>{formatDate(row.created_at)}</time></div>)}</div> : <EmptyState title="No administrative events yet" description="Audit entries will appear here after the first guarded operation." />}
      </section>
      <section className="admin-panel"><div className="admin-panel-heading"><div><p className="eyebrow">Needs attention</p><h2>Recent support</h2></div><button type="button" className="admin-text-button" onClick={() => onNavigate('support')}>Open support <Icon name="arrow-right" /></button></div>
        {data.recentSupport.length ? <div className="admin-activity-list">{data.recentSupport.slice(0, 6).map((row) => <div className="admin-activity-row" key={String(row.id)}><span className="admin-activity-icon"><Icon name="mail" /></span><div><strong>{text(row.subject)}</strong><p>{text(row.user_id)}</p></div><StatusBadge value={row.status} /></div>)}</div> : <EmptyState title="Inbox zero" description="There are no support requests in the connected database." />}
      </section>
    </div>
    <section className="admin-panel admin-recent-projects"><div className="admin-panel-heading"><div><p className="eyebrow">Operational snapshot</p><h2>Recent projects</h2></div><button type="button" className="admin-text-button" onClick={() => onNavigate('projects')}>View projects <Icon name="arrow-right" /></button></div>{data.recentProjects.length ? <div className="admin-mini-grid">{data.recentProjects.slice(0, 4).map((row) => <button type="button" key={String(row.id)} onClick={() => onNavigate('projects')}><strong>{text(row.title)}</strong><span>{text(row.status).replaceAll('_', ' ')}</span><small>Updated {formatDate(row.updated_at)}</small></button>)}</div> : <EmptyState title="No projects yet" description="Projects created by users will appear here with their real lifecycle state." />}</section>
    <p className="admin-freshness">Last verified database read · {formatDate(data.generatedAt)}</p>
  </div>;
}

function ActionDialog({ request, onClose, onSubmit }: { request: ActionRequest; onClose: () => void; onSubmit: (action: string, payload: Record<string, unknown>) => Promise<void> }) {
  const [password, setPassword] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError('');
    try {
      await onSubmit(request.action, { ...request.payload, ...(request.password ? { password } : {}), ...(request.reason ? { reason } : {}) });
      onClose();
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'The administrative action failed'); }
    finally { setSaving(false); }
  }
  return <Modal title={request.title} description={request.description} onClose={onClose}><form onSubmit={submit} className="admin-editor-form">
    {request.reason ? <label className="admin-field"><span>Suspension reason</span><textarea value={reason} onChange={(event) => setReason(event.target.value)} rows={3} maxLength={500} required placeholder="Explain why access is being suspended" /></label> : null}
    {request.password ? <label className="admin-field"><span>Current password</span><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" minLength={8} maxLength={128} required placeholder="Reauthenticate to continue" /><small>Your password is sent only to the same-origin server for fresh verification and is never stored.</small></label> : null}
    <p className="admin-confirmation-note"><Icon name="shield" />This operation requires a verified admin session and will be written to the audit trail.</p>
    <div className="admin-form-footer"><button type="button" className="button button-ghost" onClick={onClose} disabled={saving}>Cancel</button><button type="submit" className="button button-primary" disabled={saving}>{saving ? 'Working…' : request.confirmLabel ?? request.title} {!saving ? <Icon name="check" /> : null}</button></div>
    {error ? <p className="admin-form-error" role="alert">{error}</p> : null}
  </form></Modal>;
}

export function AdminControls() {
  const [active, setActive] = useState<Section>('overview');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [editor, setEditor] = useState<AdminEditor | null>(null);
  const [actionRequest, setActionRequest] = useState<ActionRequest | null>(null);
  const [busy, setBusy] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await fetch('/api/admin/overview', { cache: 'no-store' });
      const result = await response.json().catch(() => null) as AdminOverview | { error?: string } | null;
      if (!response.ok || !result || !('metrics' in result)) throw new Error(result && 'error' in result ? result.error : 'Could not load the administrative overview');
      setOverview(result);
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not load the administrative overview'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void loadOverview(); }, [loadOverview]);

  async function executeAction(action: string, payload: Record<string, unknown>) {
    setBusy(true); setNotice('');
    try {
      const response = await fetch(legacyActions.has(action) ? '/api/admin/actions' : '/api/admin/manage', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...payload }), cache: 'no-store',
      });
      const result = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) throw new Error(result?.error ?? 'The administrative action failed');
      setNotice(`${action.replaceAll('_', ' ')} completed. The database and audit trail were updated.`);
      setRefreshKey((value) => value + 1);
      await loadOverview();
    } finally { setBusy(false); }
  }

  async function saveEditor(action: string, payload: Record<string, unknown>) {
    await executeAction(action, payload);
    setEditor(null);
  }
  function navigate(section: Section) { setActive(section); setMobileNav(false); }
  function createRecord() {
    if (active === 'templates') setEditor({ kind: 'template' });
    else if (active === 'categories') setEditor({ kind: 'category' });
    else if (active === 'versions') setEditor({ kind: 'version' });
  }

  return <div className="admin-workspace">
    <aside className={`admin-sidebar ${mobileNav ? 'admin-sidebar-open' : ''}`}>
      <div className="admin-brand"><span className="admin-brand-mark"><Icon name="smile" /></span><div><strong>MAKE SMILE</strong><span>Super Admin</span></div></div>
      <div className="admin-admin-badge"><Icon name="shield" /><span>Verified admin<br /><small>Server-checked role</small></span></div>
      <nav className="admin-nav" aria-label="Administration">{navGroups.map((group) => <div className="admin-nav-group" key={group.label}><p>{group.label}</p>{group.items.map((item) => <button type="button" key={item.id} className={active === item.id ? 'active' : ''} aria-current={active === item.id ? 'page' : undefined} onClick={() => navigate(item.id)}><Icon name={item.icon} /><span>{item.label}</span>{active === item.id ? <Icon name="chevron-right" /> : null}</button>)}</div>)}</nav>
      <div className="admin-sidebar-footer"><Link href="/dashboard"><Icon name="arrow-right" />Back to dashboard</Link><span>Secure operations · audit enabled</span></div>
    </aside>
    {mobileNav ? <button type="button" className="admin-nav-scrim" aria-label="Close navigation" onClick={() => setMobileNav(false)} /> : null}
    <div className="admin-main">
      <header className="admin-topbar"><button type="button" className="admin-icon-button admin-mobile-menu" aria-label="Open administration navigation" onClick={() => setMobileNav(true)}><Icon name="menu" /></button><div><span className="admin-live-dot" />Live database <span className="admin-topbar-separator">/</span> {active === 'overview' ? 'Overview' : navGroups.flatMap((group) => group.items).find((item) => item.id === active)?.label}</div><div className="admin-topbar-actions"><span>UTC · server verified</span><button type="button" className="admin-icon-button" aria-label="Refresh current view" onClick={() => { setRefreshKey((value) => value + 1); if (active === 'overview') void loadOverview(); }}><Icon name="refresh" /></button></div></header>
      {notice ? <div className="admin-notice" role="status"><Icon name="check" /><span>{notice}</span><button type="button" aria-label="Dismiss message" onClick={() => setNotice('')}><Icon name="close" /></button></div> : null}
      <div className="admin-content">{active === 'overview' ? <Overview data={overview} onNavigate={navigate} onRefresh={() => void loadOverview()} loading={loading} error={error} /> : <ResourceBrowser key={active} resource={active} refreshKey={refreshKey} busy={busy} onEdit={setEditor} onAction={setActionRequest} onCreate={createRecord} />}</div>
    </div>
    {editor ? <AdminEditorDialog editor={editor} categories={overview?.categories ?? []} onClose={() => setEditor(null)} onSave={saveEditor} /> : null}
    {actionRequest ? <ActionDialog request={actionRequest} onClose={() => setActionRequest(null)} onSubmit={executeAction} /> : null}
  </div>;
}
