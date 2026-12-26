'use client';

import { useEffect, useState, type FormEvent, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react';
import { Icon } from '@/components/ui/icon';
import type { AdminPage, AdminRow } from '@/lib/admin/types';
import { templateLayouts } from '@/lib/templates/types';
import { EmptyState, Modal, jsonText, previewUrl as toPreviewUrl, text } from './admin-shared';

export type AdminEditor =
  | { kind: 'template'; row?: AdminRow }
  | { kind: 'category'; row?: AdminRow }
  | { kind: 'version'; row?: AdminRow }
  | { kind: 'schema'; row: AdminRow }
  | { kind: 'design'; row: AdminRow }
  | { kind: 'plan'; row: AdminRow }
  | { kind: 'support'; row: AdminRow }
  | { kind: 'detail'; row: AdminRow; title: string };

type Save = (action: string, payload: Record<string, unknown>) => Promise<void>;
type EditorProps = { editor: AdminEditor; categories: AdminRow[]; onClose: () => void; onSave: Save };

function errorMessage(error: unknown) { return error instanceof Error ? error.message : 'The administrative action failed'; }
function field(label: string, children: ReactNode, hint?: string) {
  return <label className="admin-field"><span>{label}</span>{children}{hint ? <small>{hint}</small> : null}</label>;
}
function FormFooter({ saving, error, label, onCancel, secondary }: { saving: boolean; error: string; label: string; onCancel: () => void; secondary?: ReactNode }) {
  return <><div className="admin-form-footer">{secondary}<div><button type="button" className="button button-ghost" onClick={onCancel} disabled={saving}>Cancel</button><button type="submit" className="button button-primary" disabled={saving}>{saving ? 'Saving…' : label} {!saving ? <Icon name="check" /> : null}</button></div></div>{error ? <p className="admin-form-error" role="alert">{error}</p> : null}</>;
}
function useFormState() {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  return { saving, error, setSaving, setError };
}
function parseObject(value: string, label: string): Record<string, unknown> {
  let parsed: unknown;
  try { parsed = JSON.parse(value); } catch { throw new Error(`${label} must be valid JSON`); }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error(`${label} must be a JSON object`);
  return parsed as Record<string, unknown>;
}
function parseFields(value: string) {
  let parsed: unknown;
  try { parsed = JSON.parse(value); } catch { throw new Error('Editable fields must be valid JSON'); }
  if (!Array.isArray(parsed)) throw new Error('Editable fields must be a JSON array');
  return parsed as Record<string, unknown>[];
}
function numberValue(data: FormData, key: string) { return Number(data.get(key)); }
function stringValue(data: FormData, key: string) { return String(data.get(key) ?? '').trim(); }

const defaultEditableFields = [
  { key: 'recipient', label: 'Recipient', type: 'text', required: true, maxLength: 60 },
  { key: 'message', label: 'Message', type: 'textarea', required: true, maxLength: 280 },
];
const defaultContentSchema = {
  type: 'object', required: ['recipient', 'message'],
  properties: { recipient: { type: 'string', maxLength: 60 }, message: { type: 'string', maxLength: 280 } }, additionalProperties: false,
};
const defaultCustomization = {
  allowedFonts: ['display', 'hand'], allowedColors: ['#a43f58', '#f2b84b'],
  allowedMedia: ['image/jpeg', 'image/png', 'image/webp'], allowedLayouts: [...templateLayouts],
  defaultSettings: { theme: 'blush' },
};
const defaultDemo = { recipient: 'Aarav', message: 'A little note for someone who makes every day brighter.' };

function TemplateForm({ row, categories, onClose, onSave }: { row?: AdminRow; categories: AdminRow[]; onClose: () => void; onSave: Save }) {
  const { saving, error, setSaving, setError } = useFormState();
  const [thumbnailPath, setThumbnailPath] = useState(String(row?.thumbnail_path ?? '/images/template-placeholder.svg'));
  const [imageUrl, setImageUrl] = useState(toPreviewUrl(row?.thumbnail_path));
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  async function upload(file: File | undefined) {
    if (!file) return;
    setUploading(true); setUploadError('');
    try {
      const body = new FormData(); body.append('file', file);
      const response = await fetch('/api/admin/preview', { method: 'POST', body, cache: 'no-store' });
      const result = await response.json().catch(() => null) as { thumbnailPath?: string; previewUrl?: string; error?: string } | null;
      if (!response.ok || !result?.thumbnailPath) throw new Error(result?.error ?? 'Preview upload failed');
      setThumbnailPath(result.thumbnailPath); setImageUrl(result.previewUrl ?? toPreviewUrl(result.thumbnailPath));
    } catch (uploadFailure) { setUploadError(errorMessage(uploadFailure)); }
    finally { setUploading(false); }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError('');
    try {
      const data = new FormData(event.currentTarget);
      const payload = {
        categoryId: stringValue(data, 'categoryId'), slug: row ? String(row.slug) : stringValue(data, 'slug'),
        name: stringValue(data, 'name'), description: stringValue(data, 'description'), shortDescription: stringValue(data, 'shortDescription'),
        thumbnailPath, previewImageAlt: stringValue(data, 'previewImageAlt'), featured: data.get('featured') === 'on',
        addedOrder: numberValue(data, 'addedOrder'), popularityRank: numberValue(data, 'popularityRank'), interaction: stringValue(data, 'interaction'),
        ...(row ? { templateId: String(row.id) } : {}),
      };
      await onSave(row ? 'update_template' : 'create_template', payload);
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setSaving(false); }
  }

  return <Modal title={row ? 'Edit template' : 'Create a template'} description="Catalog metadata stays separate from version schemas and demo content." onClose={onClose} wide>
    <form onSubmit={submit} className="admin-editor-form">
      <div className="admin-preview-upload"><img src={imageUrl} alt="Template preview" /><div><strong>Preview image</strong><p>JPEG, PNG, or WebP · up to 5 MB. Uploads are authorized and audited on the server.</p><label className="button button-secondary button-sm">{uploading ? 'Uploading…' : 'Choose image'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading || saving} onChange={(event) => void upload(event.target.files?.[0])} /></label>{uploadError ? <p className="admin-form-error" role="alert">{uploadError}</p> : null}</div></div>
      <div className="admin-form-grid">
        {field('Category', <select name="categoryId" defaultValue={String(row?.category_id ?? categories[0]?.id ?? '')} required>{categories.length ? categories.map((category) => <option key={String(category.id)} value={String(category.id)}>{text(category.name)}</option>) : <option value="">Create a category first</option>}</select>)}
        {field('URL slug', <input name="slug" defaultValue={text(row?.slug, '')} disabled={Boolean(row)} pattern="[a-z0-9]+(-[a-z0-9]+)*" required placeholder="birthday-bloom" />, row ? 'Slugs are immutable after creation.' : undefined)}
        {field('Template name', <input name="name" defaultValue={text(row?.name, '')} maxLength={120} required />)}
        {field('Preview alt text', <input name="previewImageAlt" defaultValue={text(row?.preview_image_alt, '')} maxLength={240} />)}
      </div>
      {field('Description', <textarea name="description" defaultValue={text(row?.description, '')} maxLength={1000} rows={3} required />)}
      {field('Short description', <textarea name="shortDescription" defaultValue={text(row?.short_description, '')} maxLength={300} rows={2} />)}
      {field('Interaction', <input name="interaction" defaultValue={text(row?.interaction, '')} maxLength={500} placeholder="Open a wish and watch a small celebration." />)}
      <div className="admin-form-grid admin-form-grid-three">
        {field('Added order', <input name="addedOrder" type="number" min="0" defaultValue={Number(row?.added_order ?? 0)} required />)}
        {field('Popularity rank', <input name="popularityRank" type="number" min="0" defaultValue={Number(row?.popularity_rank ?? 0)} required />)}
        <label className="admin-checkbox admin-field-checkbox"><input name="featured" type="checkbox" defaultChecked={row?.featured === true} /><span>Featured in collections</span></label>
      </div>
      <input type="hidden" name="thumbnailPath" value={thumbnailPath} />
      <FormFooter saving={saving || uploading} error={error} label={row ? 'Save template' : 'Create template'} onCancel={onClose} />
    </form>
  </Modal>;
}

function CategoryForm({ row, onClose, onSave }: { row?: AdminRow; onClose: () => void; onSave: Save }) {
  const { saving, error, setSaving, setError } = useFormState();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError('');
    try {
      const data = new FormData(event.currentTarget);
      const payload = { slug: row ? String(row.slug) : stringValue(data, 'slug'), name: stringValue(data, 'name'), description: stringValue(data, 'description'), sortOrder: numberValue(data, 'sortOrder'), isActive: data.get('isActive') === 'on', ...(row ? { categoryId: String(row.id) } : {}) };
      await onSave(row ? 'update_category' : 'create_category', payload);
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setSaving(false); }
  }
  return <Modal title={row ? 'Edit category' : 'Create category'} description="Categories control marketplace grouping and safe reordering." onClose={onClose}>
    <form onSubmit={submit} className="admin-editor-form">
      {field('Category name', <input name="name" defaultValue={text(row?.name, '')} maxLength={80} required />)}
      {field('URL slug', <input name="slug" defaultValue={text(row?.slug, '')} disabled={Boolean(row)} pattern="[a-z0-9]+(-[a-z0-9]+)*" required />)}
      {field('Description', <textarea name="description" defaultValue={text(row?.description, '')} maxLength={500} rows={3} />)}
      <div className="admin-form-grid">{field('Sort order', <input name="sortOrder" type="number" min="0" defaultValue={Number(row?.sort_order ?? 0)} required />)}<label className="admin-checkbox admin-field-checkbox"><input name="isActive" type="checkbox" defaultChecked={row?.is_active !== false} /><span>Active for catalog use</span></label></div>
      <FormFooter saving={saving} error={error} label={row ? 'Save category' : 'Create category'} onCancel={onClose} />
    </form>
  </Modal>;
}

function VersionForm({ row, onClose, onSave }: { row?: AdminRow; onClose: () => void; onSave: Save }) {
  const { saving, error, setSaving, setError } = useFormState();
  const [templates, setTemplates] = useState<AdminRow[]>([]);
  const [optionsError, setOptionsError] = useState('');
  const schema = row?.schema && !Array.isArray(row.schema) ? row.schema as AdminRow : null;
  useEffect(() => {
    if (row) return;
    let active = true;
    void fetch('/api/admin/data?resource=templates&page=1&pageSize=50', { cache: 'no-store' }).then(async (response) => {
      const result = await response.json().catch(() => null) as AdminPage | { error?: string } | null;
      if (!result || !response.ok) {
        const message = result && 'error' in result ? String(result.error) : 'Could not load templates';
        throw new Error(message);
      }
      if (active && 'items' in result) setTemplates(result.items);
    }).catch((failure) => { if (active) setOptionsError(errorMessage(failure)); });
    return () => { active = false; };
  }, [row]);

  async function submit(event: FormEvent<HTMLFormElement> | ReactMouseEvent<HTMLButtonElement>, mode: 'save' | 'schema' = 'save') {
    event.preventDefault();
    const form = event.currentTarget instanceof HTMLFormElement ? event.currentTarget : event.currentTarget.form;
    if (!form) return;
    setSaving(true); setError('');
    try {
      const data = new FormData(form);
      const configuration = parseObject(stringValue(data, 'configuration'), 'Configuration');
      const demoContent = parseObject(stringValue(data, 'demoContent'), 'Demo content');
      const contentSchema = parseObject(stringValue(data, 'contentSchema'), 'Content schema');
      const editableFields = parseFields(stringValue(data, 'editableFields'));
      const customizationSchema = parseObject(stringValue(data, 'customizationSchema'), 'Customization schema');
      const common = { configuration, demoContent, rendererKey: stringValue(data, 'rendererKey') || null };
      if (row && mode === 'schema') {
        await onSave('save_schema', { versionId: String(row.id), contentSchema, editableFields, customizationSchema });
      } else if (row) {
        await onSave('update_version', { versionId: String(row.id), ...common, status: stringValue(data, 'status') });
      } else {
        await onSave('create_version', { templateId: stringValue(data, 'templateId'), versionNumber: numberValue(data, 'versionNumber'), ...common, contentSchema, editableFields, customizationSchema });
      }
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setSaving(false); }
  }

  const templateRecord = row?.template && !Array.isArray(row.template) ? row.template as AdminRow : null;
  return <Modal title={row ? `Template version ${text(row.version_number)}` : 'Create template version'} description="Versions carry configuration, demo content, and an explicit editor schema." onClose={onClose} wide>
    <form onSubmit={(event) => void submit(event)} className="admin-editor-form">
      <div className="admin-form-grid">
        {field('Template', row ? <input value={`${text(templateRecord?.name ?? row?.template_id)} · ${text(templateRecord?.slug ?? '')}`} disabled /> : <select name="templateId" defaultValue="" required><option value="" disabled>Choose a template</option>{templates.map((template) => <option key={String(template.id)} value={String(template.id)}>{text(template.name)} · {text(template.slug)}</option>)}</select>, optionsError || undefined)}
        {field('Version number', <input name="versionNumber" type="number" min="1" defaultValue={Number(row?.version_number ?? 1)} disabled={Boolean(row)} required />)}
        {field('Status', <select name="status" defaultValue={text(row?.status, 'draft')} disabled={Boolean(row && row.status === 'published')}>{['draft', 'archived'].map((status) => <option key={status} value={status}>{status}</option>)}</select>)}
        {field('Renderer key', <input name="rendererKey" defaultValue={row ? text(row.renderer_key, '') : 'generic'} maxLength={80} />, 'Use generic for a new database-only renderer. Leave blank to inherit the existing legacy renderer; all keys are allowlisted.')}
      </div>
      {field('Configuration JSON', <textarea name="configuration" rows={5} defaultValue={jsonText(row?.configuration ?? { theme: 'blush', layout: 'card', accent: '#a43f58' })} required />, 'theme, layout, and a six-digit accent color are required.')}
      {field('Demo content JSON', <textarea name="demoContent" rows={5} defaultValue={jsonText(row?.demo_content ?? defaultDemo)} required />)}
      <details className="admin-json-details" open><summary>Editor schema JSON</summary>
        {field('Content schema', <textarea name="contentSchema" rows={7} defaultValue={jsonText(schema?.content_schema ?? defaultContentSchema)} required />)}
        {field('Editable fields', <textarea name="editableFields" rows={7} defaultValue={jsonText(schema?.editable_fields ?? defaultEditableFields)} required />)}
        {field('Customization schema', <textarea name="customizationSchema" rows={7} defaultValue={jsonText(schema?.customization_schema ?? defaultCustomization)} required />)}
      </details>
      <FormFooter saving={saving} error={error} label={row ? 'Save version' : 'Create version & schema'} onCancel={onClose} secondary={row && row.status !== 'published' ? <button type="button" className="button button-secondary" disabled={saving} onClick={(event) => void submit(event, 'schema')}>Save schema</button> : null} />
    </form>
  </Modal>;
}

function SchemaForm({ row, onClose, onSave }: { row: AdminRow; onClose: () => void; onSave: Save }) {
  const { saving, error, setSaving, setError } = useFormState();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError('');
    try {
      const data = new FormData(event.currentTarget);
      await onSave('save_schema', { versionId: String(row.template_version_id), contentSchema: parseObject(stringValue(data, 'contentSchema'), 'Content schema'), editableFields: parseFields(stringValue(data, 'editableFields')), customizationSchema: parseObject(stringValue(data, 'customizationSchema'), 'Customization schema') });
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setSaving(false); }
  }
  return <Modal title="Edit template schema" description="Changes apply only to a draft version. Publish it explicitly after validation." onClose={onClose} wide><form onSubmit={submit} className="admin-editor-form">
    {field('Content schema', <textarea name="contentSchema" rows={8} defaultValue={jsonText(row.content_schema)} required />)}
    {field('Editable fields', <textarea name="editableFields" rows={8} defaultValue={jsonText(row.editable_fields)} required />)}
    {field('Customization schema', <textarea name="customizationSchema" rows={8} defaultValue={jsonText(row.customization_schema)} required />)}
    <FormFooter saving={saving} error={error} label="Save schema" onCancel={onClose} />
  </form></Modal>;
}

function DesignForm({ row, onClose, onSave }: { row: AdminRow; onClose: () => void; onSave: Save }) {
  const { saving, error, setSaving, setError } = useFormState();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError('');
    try {
      const data = new FormData(event.currentTarget);
      await onSave('update_design', { projectId: String(row.id), title: stringValue(data, 'title'), content: parseObject(stringValue(data, 'content'), 'Design content'), settings: parseObject(stringValue(data, 'settings'), 'Design settings') });
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setSaving(false); }
  }
  return <Modal title="Moderate design" description="The existing template-schema trigger revalidates the complete design before saving. Payment records are untouched." onClose={onClose} wide><form onSubmit={submit} className="admin-editor-form">
    {field('Project title', <input name="title" defaultValue={text(row.title, '')} maxLength={120} required />)}
    {field('Content JSON', <textarea name="content" rows={9} defaultValue={jsonText(row.content)} required />)}
    {field('Settings JSON', <textarea name="settings" rows={12} defaultValue={jsonText(row.settings)} required />)}
    <FormFooter saving={saving} error={error} label="Save moderated design" onCancel={onClose} />
  </form></Modal>;
}

function PlanForm({ row, onClose, onSave }: { row: AdminRow; onClose: () => void; onSave: Save }) {
  const { saving, error, setSaving, setError } = useFormState();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError('');
    try {
      const data = new FormData(event.currentTarget);
      await onSave('update_plan', { planId: String(row.id), amountPaise: numberValue(data, 'amountPaise'), durationSeconds: numberValue(data, 'durationSeconds'), active: data.get('active') === 'on' });
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setSaving(false); }
  }
  return <Modal title={`Edit ${text(row.name)} plan`} description="New orders use these values. Existing orders and paid entitlements keep their snapshots." onClose={onClose}><form onSubmit={submit} className="admin-editor-form">
    {field('Amount (paise)', <input name="amountPaise" type="number" min="1" defaultValue={Number(row.amount_paise)} required />)}
    {field('Duration (seconds)', <input name="durationSeconds" type="number" min="1" defaultValue={Number(row.duration_seconds)} required />)}
    <label className="admin-checkbox"><input name="active" type="checkbox" defaultChecked={row.active === true} /> Active for checkout</label>
    <FormFooter saving={saving} error={error} label="Save plan" onCancel={onClose} />
  </form></Modal>;
}

function SupportForm({ row, onClose, onSave }: { row: AdminRow; onClose: () => void; onSave: Save }) {
  const { saving, error, setSaving, setError } = useFormState();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError('');
    try {
      const data = new FormData(event.currentTarget);
      await onSave('update_support', { requestId: String(row.id), status: stringValue(data, 'status'), adminNote: stringValue(data, 'adminNote') });
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setSaving(false); }
  }
  return <Modal title="Manage support request" description={text(row.message)} onClose={onClose}><form onSubmit={submit} className="admin-editor-form">
    {field('Status', <select name="status" defaultValue={text(row.status, 'open')}>{['open', 'in_progress', 'resolved', 'closed'].map((status) => <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>)}</select>)}
    {field('Private admin note', <textarea name="adminNote" rows={5} maxLength={2000} defaultValue={text(row.admin_note, '')} />)}
    <FormFooter saving={saving} error={error} label="Save support request" onCancel={onClose} />
  </form></Modal>;
}

export function AdminEditorDialog(props: EditorProps) {
  const { editor, categories, onClose, onSave } = props;
  if (editor.kind === 'template') return <TemplateForm row={editor.row} categories={categories} onClose={onClose} onSave={onSave} />;
  if (editor.kind === 'category') return <CategoryForm row={editor.row} onClose={onClose} onSave={onSave} />;
  if (editor.kind === 'version') return <VersionForm row={editor.row} onClose={onClose} onSave={onSave} />;
  if (editor.kind === 'schema') return <SchemaForm row={editor.row} onClose={onClose} onSave={onSave} />;
  if (editor.kind === 'design') return <DesignForm row={editor.row} onClose={onClose} onSave={onSave} />;
  if (editor.kind === 'plan') return <PlanForm row={editor.row} onClose={onClose} onSave={onSave} />;
  if (editor.kind === 'support') return <SupportForm row={editor.row} onClose={onClose} onSave={onSave} />;
  return <Modal title={editor.title} description="Server-returned record · no browser-supplied data is executed." onClose={onClose} wide><pre className="admin-json-view">{jsonText(editor.row)}</pre><div className="admin-form-footer"><button type="button" className="button button-secondary" onClick={onClose}>Close</button></div></Modal>;
}

export function EditorEmpty({ title = 'No records to edit', description = 'Create a record first, then return here.' }: { title?: string; description?: string }) {
  return <EmptyState title={title} description={description} />;
}
