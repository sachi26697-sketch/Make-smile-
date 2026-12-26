'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { Icon } from '@/components/ui/icon';
import type { AdminPage, AdminResourceName, AdminRow } from '@/lib/admin/types';
import { EmptyState, LoadingRows, Pagination, StatusBadge, formatDate, formatMoney, idOf, jsonText, statusOptions, text } from './admin-shared';
import type { AdminEditor } from './admin-editors';

export type ActionRequest = {
  action: string;
  payload: Record<string, unknown>;
  title: string;
  description: string;
  password?: boolean;
  reason?: boolean;
  confirmLabel?: string;
};

type Props = {
  resource: AdminResourceName;
  refreshKey: number;
  busy: boolean;
  onEdit: (editor: AdminEditor) => void;
  onAction: (request: ActionRequest) => void;
  onCreate: () => void;
};

type Column = { key: string; label: string };
const meta: Record<AdminResourceName, { title: string; description: string; search: string; create?: string }> = {
  users: { title: 'Users & access', description: 'Auth-backed accounts, roles, sign-in security, and suspension.', search: 'Search email or display name' },
  templates: { title: 'Template catalog', description: 'Create, edit, feature, publish, and archive real catalog records.', search: 'Search name, slug, or description', create: 'New template' },
  categories: { title: 'Categories', description: 'Safe ordering, activation, and deletion with template dependency checks.', search: 'Search category name or slug', create: 'New category' },
  versions: { title: 'Versions & schemas', description: 'Draft configuration, demo content, renderer allowlists, and publication.', search: 'Search is available from the template catalog', create: 'New version' },
  schemas: { title: 'Schema library', description: 'Inspect and edit draft content, editable-field, and customization schemas.', search: '' },
  projects: { title: 'Projects & lifecycle', description: 'Owners, access windows, expiry, and safe project deletion.', search: 'Search project title' },
  designs: { title: 'Design moderation', description: 'Review and moderate complete editor content with schema revalidation.', search: 'Search design title' },
  websites: { title: 'Published websites', description: 'Moderate public snapshots without changing their payment history.', search: 'Search public slug' },
  payments: { title: 'Payments', description: 'Read-only provider and capture audit records. Never edit captured payment data here.', search: 'Search provider payment ID' },
  orders: { title: 'Orders', description: 'Order snapshots and provider references, preserved for financial audit.', search: 'Search provider order ID' },
  entitlements: { title: 'Entitlements', description: 'Review access windows and revoke active access when necessary.', search: 'Search plan ID' },
  plans: { title: 'Plans & pricing', description: 'Change defaults for new orders only; paid entitlements remain unchanged.', search: 'Search plan ID or name' },
  support: { title: 'Support requests', description: 'Assign, annotate, resolve, and close real support conversations.', search: 'Search subject or message' },
  security: { title: 'Payment security', description: 'Webhook processing metadata only—never raw signatures, card data, or credentials.', search: 'Search event or provider payment ID' },
  logs: { title: 'Deletion logs', description: 'Operational cleanup outcomes and failure evidence.', search: 'Search log action' },
  audit: { title: 'Audit trail', description: 'Append-only administrative actions and their entity references.', search: 'Search action, entity, or actor' },
  assets: { title: 'Design assets', description: 'Registered media metadata and ownership references for moderation.', search: 'Search storage path or media type' },
  deletions: { title: 'Deletion jobs', description: 'Retry failed cleanup jobs without touching payment audit rows.', search: '' },
};

const columns: Record<AdminResourceName, Column[]> = {
  users: [{ key: 'email', label: 'User' }, { key: 'roles', label: 'Roles' }, { key: 'last_sign_in_at', label: 'Last sign in' }, { key: 'suspended_at', label: 'Suspension' }, { key: 'created_at', label: 'Joined' }],
  templates: [{ key: 'name', label: 'Template' }, { key: 'category', label: 'Category' }, { key: 'status', label: 'Status' }, { key: 'current_version_id', label: 'Current version' }, { key: 'updated_at', label: 'Updated' }],
  categories: [{ key: 'name', label: 'Category' }, { key: 'sort_order', label: 'Order' }, { key: 'is_active', label: 'Status' }, { key: 'updated_at', label: 'Updated' }],
  versions: [{ key: 'version_number', label: 'Version' }, { key: 'status', label: 'Status' }, { key: 'configuration', label: 'Configuration' }, { key: 'demo_content', label: 'Demo fields' }, { key: 'updated_at', label: 'Updated' }],
  schemas: [{ key: 'template_version_id', label: 'Version ID' }, { key: 'editable_fields', label: 'Editable fields' }, { key: 'content_schema', label: 'Content schema' }, { key: 'updated_at', label: 'Updated' }],
  projects: [{ key: 'title', label: 'Project' }, { key: 'owner_id', label: 'Owner' }, { key: 'status', label: 'Status' }, { key: 'access_expires_at', label: 'Access expires' }, { key: 'updated_at', label: 'Updated' }],
  designs: [{ key: 'title', label: 'Design' }, { key: 'owner_id', label: 'Owner' }, { key: 'status', label: 'Status' }, { key: 'template_version_id', label: 'Template version' }, { key: 'updated_at', label: 'Updated' }],
  websites: [{ key: 'slug', label: 'Public slug' }, { key: 'project_id', label: 'Project' }, { key: 'status', label: 'Status' }, { key: 'access_expires_at', label: 'Access expires' }, { key: 'published_at', label: 'Published' }],
  payments: [{ key: 'provider_payment_id', label: 'Provider payment' }, { key: 'amount_paise', label: 'Amount' }, { key: 'status', label: 'Status' }, { key: 'captured_at', label: 'Captured' }, { key: 'created_at', label: 'Created' }],
  orders: [{ key: 'provider_order_id', label: 'Provider order' }, { key: 'plan_id', label: 'Plan' }, { key: 'amount_paise', label: 'Amount' }, { key: 'status', label: 'Status' }, { key: 'paid_at', label: 'Paid' }],
  entitlements: [{ key: 'id', label: 'Entitlement' }, { key: 'plan_id', label: 'Plan' }, { key: 'project_id', label: 'Project' }, { key: 'status', label: 'Status' }, { key: 'expires_at', label: 'Expires' }],
  plans: [{ key: 'name', label: 'Plan' }, { key: 'amount_paise', label: 'Amount' }, { key: 'duration_seconds', label: 'Duration' }, { key: 'active', label: 'Status' }],
  support: [{ key: 'subject', label: 'Request' }, { key: 'user_id', label: 'User' }, { key: 'status', label: 'Status' }, { key: 'assigned_admin_id', label: 'Assigned admin' }, { key: 'created_at', label: 'Created' }],
  security: [{ key: 'id', label: 'Event' }, { key: 'event_type', label: 'Type' }, { key: 'processing_status', label: 'Processing' }, { key: 'provider_payment_id', label: 'Provider payment' }, { key: 'processed_at', label: 'Processed' }],
  logs: [{ key: 'action', label: 'Action' }, { key: 'project_id', label: 'Project' }, { key: 'status', label: 'Status' }, { key: 'details', label: 'Details' }, { key: 'created_at', label: 'Created' }],
  audit: [{ key: 'action', label: 'Action' }, { key: 'entity_type', label: 'Entity' }, { key: 'entity_id', label: 'Entity ID' }, { key: 'actor_id', label: 'Actor' }, { key: 'created_at', label: 'Created' }],
  assets: [{ key: 'storage_path', label: 'Storage path' }, { key: 'media_type', label: 'Media' }, { key: 'byte_size', label: 'Size' }, { key: 'project_id', label: 'Project' }, { key: 'created_at', label: 'Created' }],
  deletions: [{ key: 'id', label: 'Job' }, { key: 'reason', label: 'Reason' }, { key: 'status', label: 'Status' }, { key: 'attempts', label: 'Attempts' }, { key: 'last_error', label: 'Last error' }],
};

function nested(row: AdminRow, key: string) {
  const value = row[key];
  if (Array.isArray(value)) return value[0] as AdminRow | undefined;
  return value && typeof value === 'object' ? value as AdminRow : undefined;
}
function shortId(value: unknown) { const string = text(value, ''); return string.length > 18 ? `${string.slice(0, 8)}…${string.slice(-4)}` : string; }
function cell(row: AdminRow, column: Column): ReactNode {
  const value = row[column.key];
  if (column.key === 'status' || column.key === 'processing_status') return <StatusBadge value={value} />;
  if (column.key === 'is_active' || column.key === 'active') return <StatusBadge value={value === true ? 'active' : 'inactive'} />;
  if (column.key === 'amount_paise') return <strong>{formatMoney(value)} <small>{text(row.currency, 'INR')}</small></strong>;
  if (column.key === 'duration_seconds') return text(Number(value) >= 86400 ? `${Math.round(Number(value) / 86400)} days` : `${Math.round(Number(value) / 3600)} hours`);
  if (column.key === 'byte_size') return `${Math.round(Number(value) / 1024)} KB`;
  if (column.key === 'roles') return Array.isArray(value) ? value.map((role) => <StatusBadge key={String(role)} value={role} />) : text(value);
  if (column.key === 'email') return <><strong>{text(value)}</strong><small>{text(row.display_name, 'No display name')}</small></>;
  if (column.key === 'name') {
    const category = nested(row, 'category');
    return <><strong>{text(value)}</strong><small>{text(row.slug ?? category?.slug ?? row.id)}</small></>;
  }
  if (column.key === 'category' || column.key === 'template') {
    const relation = nested(row, column.key);
    return <><strong>{text(relation?.name ?? value)}</strong><small>{text(relation?.slug ?? '')}</small></>;
  }
  if (column.key === 'version_number') {
    const template = nested(row, 'template');
    return <><strong>Version {text(value)}</strong><small>{text(template?.name ?? row.template_id)}</small></>;
  }
  if (column.key === 'title' || column.key === 'subject' || column.key === 'slug' || column.key === 'action' || column.key === 'provider_payment_id' || column.key === 'provider_order_id' || column.key === 'storage_path') {
    return <><strong>{text(value)}</strong><small>{shortId(column.key === 'title' || column.key === 'subject' ? row.id : row.project_id ?? row.order_id ?? row.template_version_id)}</small></>;
  }
  if (column.key === 'configuration' || column.key === 'content_schema' || column.key === 'details' || column.key === 'demo_content' || column.key === 'editable_fields') {
    const length = (column.key === 'demo_content' || column.key === 'editable_fields') && Array.isArray(value) ? value.length : undefined;
    return length !== undefined ? <span>{length} fields</span> : <span className="admin-cell-json">{jsonText(value).slice(0, 100)}</span>;
  }
  if (column.key.endsWith('_at')) return formatDate(value);
  if (column.key === 'suspended_at') return value ? <><StatusBadge value="suspended" /><small>{formatDate(value)}</small></> : <StatusBadge value="active" />;
  if (column.key === 'current_version_id' || column.key === 'template_version_id' || column.key === 'project_id' || column.key === 'owner_id' || column.key === 'user_id' || column.key === 'assigned_admin_id' || column.key === 'actor_id' || column.key === 'entity_id' || column.key === 'id' || column.key === 'template_version_id') return <span className="admin-mono">{shortId(value)}</span>;
  return text(value);
}

export function ResourceBrowser({ resource, refreshKey, busy, onEdit, onAction, onCreate }: Props) {
  const [data, setData] = useState<AdminPage | null>(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const information = meta[resource];

  useEffect(() => { setSearch(''); setStatus(''); setPage(1); setData(null); }, [resource]);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({ resource, page: String(page), pageSize: String(pageSize) });
      if (search.trim()) params.set('search', search.trim());
      if (status) params.set('status', status);
      void fetch(`/api/admin/data?${params}`, { cache: 'no-store', signal: controller.signal }).then(async (response) => {
        const result = await response.json().catch(() => null) as AdminPage | { error?: string } | null;
        if (!response.ok || !result || !('items' in result)) throw new Error(result && 'error' in result ? result.error : 'Could not load administrative records');
        setData(result);
        if (result.pageCount < page) setPage(result.pageCount);
      }).catch((failure) => {
        if (failure instanceof DOMException && failure.name === 'AbortError') return;
        setError(failure instanceof Error ? failure.message : 'Could not load administrative records');
      }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }, search ? 250 : 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [resource, page, pageSize, search, status, refreshKey, reload]);

  function request(action: string, title: string, payload: Record<string, unknown>, options: Partial<ActionRequest> = {}) {
    onAction({ action, payload, title, description: 'This action is authorized and audited on the server.', confirmLabel: title, ...options });
  }
  function view(row: AdminRow) { onEdit({ kind: 'detail', row, title: `${information.title} record` }); }
  function actions(row: AdminRow): ReactNode {
    const id = idOf(row);
    const viewButton = <button type="button" className="admin-text-button" onClick={() => view(row)}>View</button>;
    switch (resource) {
      case 'templates': return <>{row.status !== 'archived' ? <button type="button" className="admin-text-button" onClick={() => onEdit({ kind: 'template', row })}>Edit</button> : null}{row.status !== 'archived' ? <button type="button" className="admin-text-button admin-danger-text" disabled={busy} onClick={() => request('archive_template', 'Archive template', { templateId: id }, { password: true, description: 'Archive this template after active projects and websites are moderated. Project, payment, and publication snapshots are preserved.' })}>Archive</button> : null}{viewButton}</>;
      case 'categories': return <><button type="button" className="admin-text-button" onClick={() => onEdit({ kind: 'category', row })}>Edit</button><button type="button" className="admin-icon-button" aria-label="Move category up" disabled={busy} onClick={() => request('reorder_category', 'Move category up', { categoryId: id, direction: 'up' })}><Icon name="chevron-left" /></button><button type="button" className="admin-icon-button" aria-label="Move category down" disabled={busy} onClick={() => request('reorder_category', 'Move category down', { categoryId: id, direction: 'down' })}><Icon name="chevron-right" /></button><button type="button" className="admin-text-button admin-danger-text" disabled={busy} onClick={() => request('delete_category', 'Delete category', { categoryId: id }, { password: true, description: 'Deletion is blocked while any template references this category.' })}>Delete</button>{viewButton}</>;
      case 'versions': return <>{row.status === 'draft' || row.status === 'archived' ? <button type="button" className="admin-text-button" onClick={() => onEdit({ kind: 'version', row })}>Edit</button> : null}{row.status === 'draft' ? <button type="button" className="admin-text-button" disabled={busy} onClick={() => request('publish_version', 'Publish version', { versionId: id }, { password: true, description: 'Publishing validates demo content and makes this version current for the template.' })}>Publish</button> : null}{viewButton}</>;
      case 'schemas': {
        const version = nested(row, 'version');
        return <>{version?.status === 'draft' ? <button type="button" className="admin-text-button" onClick={() => onEdit({ kind: 'schema', row })}>Edit schema</button> : <span className="admin-mono">{version?.status === 'archived' ? 'Archived schema' : 'Published schema'}</span>}{viewButton}</>;
      }
      case 'users': {
        const suspended = Boolean(row.suspended_at) || String(row.banned_until ?? '') > new Date().toISOString();
        const admin = row.is_admin === true;
        return <>{<button type="button" className="admin-text-button" disabled={busy || admin} onClick={() => request('suspend_user', suspended ? 'Restore user' : 'Suspend user', { userId: id, suspended: !suspended }, { password: true, reason: !suspended, description: suspended ? 'Restore Auth access and clear the suspension marker.' : 'Block Auth access and disable administrative or user access until restored.' })}>{suspended ? 'Restore' : 'Suspend'}</button>}<button type="button" className="admin-text-button" disabled={busy} onClick={() => request('set_user_role', admin ? 'Remove administrator role' : 'Make administrator', { userId: id, role: admin ? 'user' : 'admin' }, { password: true, description: 'The last administrator cannot be demoted.' })}>{admin ? 'Remove admin' : 'Make admin'}</button><button type="button" className="admin-text-button admin-danger-text" disabled={busy} onClick={() => request('delete_account', 'Queue account deletion', { userId: id }, { password: true, description: 'Queues Auth deletion only after owned project cleanup is complete.' })}>Delete account</button>{viewButton}</>;
      }
      case 'projects': return <>{!['expired', 'deletion_pending'].includes(String(row.status)) ? <button type="button" className="admin-text-button" disabled={busy} onClick={() => request('expire_project', 'Expire project', { projectId: id }, { password: true })}>Expire</button> : null}<button type="button" className="admin-text-button admin-danger-text" disabled={busy} onClick={() => request('delete_project', 'Delete project', { projectId: id }, { password: true, description: 'Revoke access and queue media and row cleanup.' })}>Delete</button>{viewButton}</>;
      case 'designs': return <><button type="button" className="admin-text-button" onClick={() => onEdit({ kind: 'design', row })}>Moderate</button>{viewButton}</>;
      case 'websites': return <><button type="button" className="admin-text-button" disabled={busy || row.status === 'deleted'} onClick={() => request(row.status === 'disabled' ? 'moderate_site' : 'moderate_site', row.status === 'disabled' ? 'Enable website' : 'Disable website', { siteId: id, status: row.status === 'disabled' ? 'active' : 'disabled' }, { password: true, description: 'Moderation changes publication state, not the immutable published snapshot or payment records.' })}>{row.status === 'disabled' ? 'Enable' : 'Disable'}</button>{viewButton}</>;
      case 'entitlements': return <>{row.status === 'active' ? <button type="button" className="admin-text-button admin-danger-text" disabled={busy} onClick={() => request('revoke_entitlement', 'Revoke entitlement', { entitlementId: id }, { password: true })}>Revoke</button> : null}{viewButton}</>;
      case 'plans': return <><button type="button" className="admin-text-button" onClick={() => onEdit({ kind: 'plan', row })}>Edit plan</button>{viewButton}</>;
      case 'support': return <><button type="button" className="admin-text-button" onClick={() => onEdit({ kind: 'support', row })}>Manage</button>{viewButton}</>;
      case 'deletions': return <>{row.status === 'failed' ? <button type="button" className="admin-text-button" disabled={busy} onClick={() => request('retry_deletion', 'Retry deletion', { jobId: id }, { password: true })}>Retry</button> : null}{viewButton}</>;
      default: return viewButton;
    }
  }

  const createLabel = information.create;
  return <section className="admin-resource" aria-labelledby="admin-resource-title">
    <div className="admin-resource-heading"><div><p className="eyebrow">Live database records</p><h2 id="admin-resource-title">{information.title}</h2><p>{information.description}</p></div>{createLabel ? <button type="button" className="button button-primary" onClick={onCreate}><Icon name="plus" />{createLabel}</button> : null}</div>
    <div className="admin-toolbar">
      {information.search ? <label className="admin-search"><span className="sr-only">{information.search}</span><Icon name="search" /><input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder={information.search} /></label> : <span />}
      <div className="admin-toolbar-controls">{statusOptions[resource] ? <label><span className="sr-only">Filter by status</span><select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>{statusOptions[resource].map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label> : null}<label><span className="sr-only">Rows per page</span><select value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setPage(1); }}><option value="10">10 rows</option><option value="25">25 rows</option><option value="50">50 rows</option></select></label><button type="button" className="admin-icon-button" aria-label="Refresh records" onClick={() => setReload((value) => value + 1)}><Icon name="refresh" /></button></div>
    </div>
    {error ? <div className="admin-error" role="alert"><span>{error}</span><button type="button" className="button button-secondary button-sm" onClick={() => setReload((value) => value + 1)}>Try again</button></div> : null}
    {loading && !data ? <LoadingRows columns={columns[resource].length} /> : data && data.items.length === 0 && !error ? <EmptyState title="No records found" description={search || status ? 'Try clearing the search or status filter.' : `There are no ${information.title.toLowerCase()} yet. New database records will appear here automatically.`} action={(search || status) ? <button type="button" className="button button-secondary button-sm" onClick={() => { setSearch(''); setStatus(''); setPage(1); }}>Clear filters</button> : createLabel ? <button type="button" className="button button-secondary button-sm" onClick={onCreate}><Icon name="plus" />{createLabel}</button> : undefined} /> : data ? <>
      <div className={`admin-table-wrap ${loading ? 'admin-table-loading' : ''}`}><table className="admin-table"><thead><tr>{columns[resource].map((column) => <th key={column.key}>{column.label}</th>)}<th><span className="sr-only">Actions</span></th></tr></thead><tbody>{data.items.map((row) => <tr key={idOf(row)}>{columns[resource].map((column) => <td key={column.key} data-label={column.label}>{cell(row, column)}</td>)}<td data-label="Actions"><div className="admin-row-actions">{actions(row)}</div></td></tr>)}</tbody></table></div>
      <Pagination page={data.page} pageCount={data.pageCount} total={data.total} onPage={setPage} />
    </> : null}
  </section>;
}
