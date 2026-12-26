'use client';

import { useEffect, type ReactNode } from 'react';
import { Icon } from '@/components/ui/icon';
import type { AdminRow } from '@/lib/admin/types';
import { templatePreviewUrl } from '@/lib/templates/preview';

export function text(value: unknown, fallback = '—') {
  return value === null || value === undefined || value === '' ? fallback : String(value);
}

export function idOf(row: AdminRow, key = 'id') {
  return String(row[key] ?? '');
}

export function formatDate(value: unknown) {
  if (!value) return '—';
  const date = new Date(String(value));
  if (!Number.isFinite(date.getTime())) return text(value);
  return `${date.toLocaleString('en-IN', { timeZone: 'UTC', dateStyle: 'medium', timeStyle: 'short' })} UTC`;
}

export function formatMoney(value: unknown) {
  const amount = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(amount)) return '—';
  return `₹${(amount / 100).toLocaleString('en-IN', { minimumFractionDigits: amount % 100 === 0 ? 0 : 2, maximumFractionDigits: 2 })}`;
}

export function jsonText(value: unknown) {
  try { return JSON.stringify(value ?? {}, null, 2); } catch { return '{}'; }
}

export function previewUrl(path: unknown) {
  return templatePreviewUrl(path);
}

export function StatusBadge({ value }: { value: unknown }) {
  const status = text(value, 'unknown').toLowerCase().replaceAll('_', '-');
  return <span className={`admin-status admin-status-${status}`}><span />{text(value, 'unknown').replaceAll('_', ' ')}</span>;
}

export function Modal({ title, description, children, onClose, wide = false }: {
  title: string;
  description?: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  useEffect(() => {
    function onKey(event: KeyboardEvent) { if (event.key === 'Escape') onClose(); }
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = previous; };
  }, [onClose]);
  return <div className="admin-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className={`admin-modal ${wide ? 'admin-modal-wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby="admin-modal-title">
      <div className="admin-modal-heading"><div><p className="eyebrow">Verified administration</p><h2 id="admin-modal-title">{title}</h2>{description ? <p>{description}</p> : null}</div><button type="button" className="admin-icon-button" onClick={onClose} aria-label="Close dialog"><Icon name="close" /></button></div>
      {children}
    </section>
  </div>;
}

export function Pagination({ page, pageCount, total, onPage }: { page: number; pageCount: number; total: number; onPage: (page: number) => void }) {
  return <nav className="admin-pagination" aria-label="Administrative results pages">
    <span>{total} {total === 1 ? 'record' : 'records'} · page {page} of {pageCount}</span>
    <div><button type="button" className="button button-secondary button-sm" disabled={page <= 1} onClick={() => onPage(page - 1)}><Icon name="chevron-left" /> Previous</button><button type="button" className="button button-secondary button-sm" disabled={page >= pageCount} onClick={() => onPage(page + 1)}>Next <Icon name="chevron-right" /></button></div>
  </nav>;
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return <div className="admin-empty"><span><Icon name="sparkles" /></span><h3>{title}</h3><p>{description}</p>{action}</div>;
}

export function LoadingRows({ columns = 5 }: { columns?: number }) {
  return <div className="admin-loading" role="status" aria-live="polite"><span className="admin-spinner" /><div>{Array.from({ length: 4 }, (_, row) => <div className="admin-skeleton-row" key={row}>{Array.from({ length: columns }, (_, column) => <i key={column} />)}</div>)}</div><span className="sr-only">Loading administrative records</span></div>;
}

export const statusOptions: Record<string, { value: string; label: string }[]> = {
  users: [{ value: '', label: 'All users' }, { value: 'active', label: 'Active' }, { value: 'suspended', label: 'Suspended' }, { value: 'admin', label: 'Administrators' }],
  templates: [{ value: '', label: 'All statuses' }, { value: 'draft', label: 'Draft' }, { value: 'published', label: 'Published' }, { value: 'archived', label: 'Archived' }],
  categories: [{ value: '', label: 'All categories' }, { value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }],
  versions: [{ value: '', label: 'All statuses' }, { value: 'draft', label: 'Draft' }, { value: 'published', label: 'Published' }, { value: 'archived', label: 'Archived' }],
  projects: [{ value: '', label: 'All projects' }, { value: 'draft', label: 'Draft' }, { value: 'published', label: 'Published' }, { value: 'expired', label: 'Expired' }, { value: 'deletion_pending', label: 'Deletion pending' }],
  designs: [{ value: '', label: 'All designs' }, { value: 'draft', label: 'Draft' }, { value: 'published', label: 'Published' }, { value: 'expired', label: 'Expired' }, { value: 'deletion_pending', label: 'Deletion pending' }],
  websites: [{ value: '', label: 'All websites' }, { value: 'active', label: 'Active' }, { value: 'disabled', label: 'Disabled' }, { value: 'deleted', label: 'Deleted' }],
  payments: [{ value: '', label: 'All payments' }, ...['created', 'pending', 'verified', 'captured', 'failed', 'refunded'].map((value) => ({ value, label: value[0]!.toUpperCase() + value.slice(1) }))],
  orders: [{ value: '', label: 'All orders' }, ...['pending', 'paid', 'failed', 'cancelled', 'refunded'].map((value) => ({ value, label: value[0]!.toUpperCase() + value.slice(1) }))],
  entitlements: [{ value: '', label: 'All entitlements' }, ...['pending', 'active', 'expired', 'revoked'].map((value) => ({ value, label: value[0]!.toUpperCase() + value.slice(1) }))],
  plans: [{ value: '', label: 'All plans' }, { value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }],
  support: [{ value: '', label: 'All requests' }, ...['open', 'in_progress', 'resolved', 'closed'].map((value) => ({ value, label: value.replaceAll('_', ' ') }))],
  security: [{ value: '', label: 'All events' }, ...['processing', 'processed', 'failed', 'ignored'].map((value) => ({ value, label: value[0]!.toUpperCase() + value.slice(1) }))],
  logs: [{ value: '', label: 'All logs' }, ...['started', 'completed', 'failed'].map((value) => ({ value, label: value[0]!.toUpperCase() + value.slice(1) }))],
  deletions: [{ value: '', label: 'All jobs' }, ...['pending', 'claimed', 'deleting_media', 'deleting_rows', 'completed', 'failed'].map((value) => ({ value, label: value.replaceAll('_', ' ') }))],
};
