'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { useRouter } from 'next/navigation';
import { TemplateDemo } from '@/components/templates/template-demo';
import { ButtonLink } from '@/components/ui/button-link';
import { Icon } from '@/components/ui/icon';
import {
  editorFieldErrors,
  getDefaultEditorSettings,
  getEditorLayoutOptions,
  getEditorThemeOptions,
  type EditorDraft,
  type EditorImage,
  type EditorSection,
  type EditorSettings,
} from '@/lib/editor/model';
import type { EditorAsset, EditorProjectPayload, EditorVersion } from '@/lib/editor/types';
import { getTemplateBySlug } from '@/lib/templates/registry';
import type { EditableField } from '@/lib/templates/types';
import { hydrateTemplate, type TemplateClientDefinition } from '@/lib/templates/client';

type Device = 'desktop' | 'tablet' | 'mobile';
type Tab = 'pages' | 'content' | 'media' | 'design' | 'motion' | 'sound' | 'buttons';
type SaveStatus = 'saved' | 'unsaved' | 'saving' | 'error';

const tabs: { id: Tab; label: string }[] = [
  { id: 'pages', label: 'Pages & sections' },
  { id: 'content', label: 'Content' },
  { id: 'media', label: 'Images' },
  { id: 'design', label: 'Theme' },
  { id: 'motion', label: 'Motion' },
  { id: 'sound', label: 'Music' },
  { id: 'buttons', label: 'Buttons' },
];

function FieldEditor({ field, value, error, disabled, onChange }: {
  field: EditableField;
  value: string;
  error?: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  const id = `editor-field-${field.key}`;
  return (
    <div className="editor-field-editor">
      <label htmlFor={id}>{field.label}</label>
      {field.type === 'textarea' ? (
        <textarea id={id} value={value} rows={5} maxLength={field.maxLength} disabled={disabled} onChange={(event) => onChange(event.target.value)} aria-describedby={error ? `${id}-error` : undefined} />
      ) : (
        <input id={id} value={value} maxLength={field.maxLength} disabled={disabled} onChange={(event) => onChange(event.target.value)} aria-describedby={error ? `${id}-error` : undefined} />
      )}
      <div className="editor-field-meta"><span>{value.length}/{field.maxLength}</span>{error ? <span id={`${id}-error`} className="editor-error" role="alert">{error}</span> : <span>{field.required ? 'Required' : 'Optional'}</span>}</div>
    </div>
  );
}

function Toggle({ label, checked, disabled, onChange }: { label: string; checked: boolean; disabled: boolean; onChange: (checked: boolean) => void }) {
  return <label className="editor-toggle"><input type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} /><span>{label}</span></label>;
}

function statusLabel(status: SaveStatus) {
  return { saved: 'All changes saved', unsaved: 'Unsaved changes', saving: 'Saving draft…', error: 'Save needs attention' }[status];
}

function writeDraftLocally(key: string | null, draft: EditorDraft) {
  if (!key) return;
  try { localStorage.setItem(key, JSON.stringify({ draft, savedAt: new Date().toISOString() })); } catch { /* Storage can be disabled. */ }
}

function clearDraftLocally(key: string | null) {
  if (!key) return;
  try { localStorage.removeItem(key); } catch { /* Storage can be disabled. */ }
}

export function EditorStudio({ initialProject, initialAssets = [], locked = false, previewOnly = false, template: providedTemplate }: {
  initialProject: EditorProjectPayload;
  initialAssets?: EditorAsset[];
  locked?: boolean;
  previewOnly?: boolean;
  template?: TemplateClientDefinition;
}) {
  const router = useRouter();
  const template = providedTemplate ? hydrateTemplate(providedTemplate) : getTemplateBySlug(initialProject.templateSlug);
  const [accessDenied, setAccessDenied] = useState(false);
  const canEdit = !locked && initialProject.canEdit && !accessDenied && Boolean(initialProject.id);
  const projectId = initialProject.id;
  const [draft, setDraft] = useState<EditorDraft>(() => ({ title: initialProject.title, content: initialProject.content, settings: initialProject.settings }));
  const draftRef = useRef(draft);
  const [assets, setAssets] = useState<EditorAsset[]>(initialAssets);
  const [device, setDevice] = useState<Device>('desktop');
  const [activeTab, setActiveTab] = useState<Tab>('content');
  const [selectedField, setSelectedField] = useState<string>(template?.editableFields[0]?.key ?? '');
  const [selectedImage, setSelectedImage] = useState<number | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');
  const [saveError, setSaveError] = useState('');
  const [dirty, setDirty] = useState(false);
  const [transitionKey, setTransitionKey] = useState(0);
  const [recovery, setRecovery] = useState<EditorDraft | null>(null);
  const [uploadStatus, setUploadStatus] = useState('');
  const [replaceImage, setReplaceImage] = useState<number | null>(null);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [versions, setVersions] = useState<EditorVersion[]>([]);
  const [versionStatus, setVersionStatus] = useState('');
  const [publishStatus, setPublishStatus] = useState('');
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishedUrl, setPublishedUrl] = useState('');
  const pastRef = useRef<EditorDraft[]>([]);
  const futureRef = useRef<EditorDraft[]>([]);
  const revisionRef = useRef(0);
  const saveInFlightRef = useRef(false);
  const publishInFlightRef = useRef(false);
  const queuedModeRef = useRef<'autosave' | 'manual' | null>(null);
  const saveDraftRef = useRef<(mode: 'autosave' | 'manual') => Promise<void>>(async () => {});
  const [, setHistoryVersion] = useState(0);

  const validationErrors = useMemo(() => template ? editorFieldErrors(template, draft) : {}, [draft, template]);
  const selectedFieldDefinition = template?.editableFields.find((field) => field.key === selectedField);
  const selectedImageDefinition = selectedImage === null ? null : draft.settings.images[selectedImage] ?? null;
  const imageAssets = assets.filter((asset) => asset.mediaType.startsWith('image/'));
  const audioAssets = assets.filter((asset) => asset.mediaType.startsWith('audio/'));
  const draftKey = projectId ? `make-smile:draft:${projectId}` : null;

  const commit = useCallback((next: EditorDraft | ((current: EditorDraft) => EditorDraft)) => {
    const current = draftRef.current;
    const value = typeof next === 'function' ? (next as (current: EditorDraft) => EditorDraft)(current) : next;
    pastRef.current = [...pastRef.current.slice(-49), current];
    futureRef.current = [];
    revisionRef.current += 1;
    draftRef.current = value;
    setDraft(value);
    setDirty(true);
    setSaveStatus('unsaved');
    setSaveError('');
    setHistoryVersion((version) => version + 1);
  }, []);

  const applyExternalDraft = useCallback((next: EditorDraft) => {
    pastRef.current = [...pastRef.current.slice(-49), draftRef.current];
    futureRef.current = [];
    revisionRef.current += 1;
    draftRef.current = next;
    setDraft(next);
    setDirty(false);
    setSaveStatus('saved');
    setSaveError('');
    setHistoryVersion((version) => version + 1);
  }, []);

  const undo = useCallback(() => {
    const previous = pastRef.current.pop();
    if (!previous) return;
    futureRef.current.push(draftRef.current);
    revisionRef.current += 1;
    draftRef.current = previous;
    setDraft(previous);
    setDirty(true);
    setSaveStatus('unsaved');
    setHistoryVersion((version) => version + 1);
  }, []);

  const redo = useCallback(() => {
    const next = futureRef.current.pop();
    if (!next) return;
    pastRef.current.push(draftRef.current);
    revisionRef.current += 1;
    draftRef.current = next;
    setDraft(next);
    setDirty(true);
    setSaveStatus('unsaved');
    setHistoryVersion((version) => version + 1);
  }, []);

  const saveDraft = useCallback(async (mode: 'autosave' | 'manual') => {
    if (!canEdit || !projectId || publishInFlightRef.current) return;
    if (saveInFlightRef.current) {
      queuedModeRef.current = mode === 'manual' ? 'manual' : queuedModeRef.current ?? 'autosave';
      return;
    }
    const revision = revisionRef.current;
    let saveFailed = false;
    saveInFlightRef.current = true;
    setSaveStatus('saving');
    setSaveError('');
    try {
      const response = await fetch(`/api/projects/${projectId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ draft: draftRef.current, mode }),
        cache: 'no-store',
      });
      const payload = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) setAccessDenied(true);
        throw new Error(payload?.error ?? 'The draft could not be saved');
      }
      if (revisionRef.current === revision) {
        setDirty(false);
        setSaveStatus('saved');
        clearDraftLocally(draftKey);
      } else {
        setSaveStatus('unsaved');
      }
    } catch (error) {
      saveFailed = true;
      setSaveStatus('error');
      setSaveError(error instanceof Error ? error.message : 'The draft could not be saved');
      writeDraftLocally(draftKey, draftRef.current);
    } finally {
      saveInFlightRef.current = false;
      const queued = queuedModeRef.current;
      queuedModeRef.current = null;
      // A failed autosave stays in the error state; do not automatically retry
      // a queued autosave. An explicit manual save still runs because the user
      // requested it while the earlier request was in flight.
      if (queued === 'manual' || (queued && !saveFailed)) void saveDraftRef.current(queued);
      else if (!saveFailed && revisionRef.current !== revision) setSaveStatus('unsaved');
    }
  }, [canEdit, draftKey, projectId]);
  saveDraftRef.current = saveDraft;

  useEffect(() => {
    if (!canEdit || !projectId || !dirty || saveStatus === 'saving' || saveStatus === 'error') return;
    const timer = window.setTimeout(() => void saveDraft('autosave'), 850);
    return () => window.clearTimeout(timer);
  }, [canEdit, dirty, projectId, saveDraft, saveStatus, draft]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'z') return;
      const target = event.target as HTMLElement | null;
      if (target?.matches('input, textarea, select')) return;
      event.preventDefault();
      if (event.shiftKey) redo(); else undo();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [redo, undo]);

  useEffect(() => {
    if (!draftKey || !canEdit) return;
    try {
      const raw = localStorage.getItem(draftKey);
      if (!raw) return;
      const recovered = JSON.parse(raw) as { draft?: EditorDraft };
      if (recovered.draft && JSON.stringify(recovered.draft) !== JSON.stringify({ title: initialProject.title, content: initialProject.content, settings: initialProject.settings })) {
        setRecovery(recovered.draft);
      }
    } catch {
      clearDraftLocally(draftKey);
    }
  }, [canEdit, draftKey, initialProject.content, initialProject.settings, initialProject.title]);

  useEffect(() => {
    if (!draftKey || !canEdit || !dirty) return;
    writeDraftLocally(draftKey, draft);
  }, [canEdit, draft, draftKey, dirty]);

  useEffect(() => {
    if (!versionsOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setVersionsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [versionsOpen]);

  useEffect(() => {
    setTransitionKey((key) => key + 1);
  }, [device]);

  if (!template) return <main className="editor-studio"><p role="alert">This template is not available.</p></main>;

  function updateSettings(patch: Partial<EditorSettings>) {
    commit((current) => ({ ...current, settings: { ...current.settings, ...patch } }));
  }

  function updateField(key: string, value: string) {
    commit((current) => ({ ...current, content: { ...current.content, [key]: value } }));
  }

  function updateSection(id: string, patch: Partial<EditorSection>) {
    updateSettings({ sections: draft.settings.sections.map((section) => section.id === id ? { ...section, ...patch } : section) });
  }

  function moveSection(id: string, direction: -1 | 1) {
    const sections = [...draft.settings.sections];
    const index = sections.findIndex((section) => section.id === id);
    const destination = index + direction;
    if (index < 0 || destination < 0 || destination >= sections.length) return;
    [sections[index], sections[destination]] = [sections[destination]!, sections[index]!];
    updateSettings({ sections });
  }

  function moveImage(index: number, direction: -1 | 1) {
    const images = [...draft.settings.images];
    const destination = index + direction;
    if (destination < 0 || destination >= images.length) return;
    [images[index], images[destination]] = [images[destination]!, images[index]!];
    updateSettings({ images });
    setSelectedImage(destination);
  }

  function removeImage(index: number) {
    updateSettings({ images: draft.settings.images.filter((_, imageIndex) => imageIndex !== index) });
    setSelectedImage(null);
  }

  async function deleteAsset(assetId: string, nextDraft: EditorDraft) {
    if (!canEdit || !projectId) return;
    commit(nextDraft);
    const revision = revisionRef.current;
    setUploadStatus('Deleting asset…');
    try {
      const response = await fetch(`/api/projects/${projectId}/assets/${assetId}`, {
        method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ draft: nextDraft }), cache: 'no-store',
      });
      const payload = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) throw new Error(payload?.error ?? 'Asset deletion failed');
      setAssets((current) => current.filter((asset) => asset.id !== assetId));
      if (revisionRef.current === revision) {
        setDirty(false);
        setSaveStatus('saved');
        clearDraftLocally(draftKey);
      }
      setUploadStatus('Asset deleted.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Asset deletion failed';
      setSaveStatus('error');
      setSaveError(message);
      setUploadStatus(message);
    }
  }

  function deleteImage(index: number) {
    const image = draft.settings.images[index];
    if (!image) return;
    const current = draftRef.current;
    const nextDraft: EditorDraft = { ...current, settings: { ...current.settings, images: current.settings.images.filter((_, imageIndex) => imageIndex !== index) } };
    setSelectedImage(null);
    void deleteAsset(image.assetId, nextDraft);
  }

  function deleteAudio() {
    const asset = draft.settings.audio.asset;
    if (!asset) return;
    const current = draftRef.current;
    void deleteAsset(asset.assetId, { ...current, settings: { ...current.settings, audio: { enabled: false, volume: current.settings.audio.volume, asset: null } } });
  }

  function patchImage(index: number, patch: Partial<EditorImage>) {
    updateSettings({ images: draft.settings.images.map((image, imageIndex) => imageIndex === index ? { ...image, ...patch } : image) });
  }

  async function uploadFile(event: ChangeEvent<HTMLInputElement>, kind: 'image' | 'audio') {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !canEdit || !projectId) return;
    setUploadStatus(`Uploading ${file.name}…`);
    try {
      const form = new FormData();
      form.append('file', file);
      const response = await fetch(`/api/projects/${projectId}/assets`, { method: 'POST', body: form, cache: 'no-store' });
      const payload = await response.json().catch(() => null) as { error?: string; asset?: EditorAsset } | null;
      if (!response.ok || !payload?.asset) throw new Error(payload?.error ?? 'Upload failed');
      const asset = payload.asset;
      setAssets((current) => [asset, ...current.filter((item) => item.id !== asset.id)]);
      if (kind === 'image') {
        const image: EditorImage = {
          assetId: asset.id,
          storagePath: asset.path,
          mediaType: asset.mediaType as EditorImage['mediaType'],
          alt: `${template?.name ?? 'MAKE SMILE'} memory`,
          crop: { x: 0.5, y: 0.5, zoom: 1 },
        };
        if (replaceImage !== null) {
          commit((current) => ({ ...current, settings: { ...current.settings, images: current.settings.images.map((item, index) => index === replaceImage ? image : item) } }));
          setReplaceImage(null);
        } else {
          commit((current) => ({ ...current, settings: { ...current.settings, images: [...current.settings.images, image].slice(0, 8) } }));
          setSelectedImage(draft.settings.images.length);
        }
      } else {
        commit((current) => ({ ...current, settings: { ...current.settings, audio: { enabled: true, volume: current.settings.audio.volume, asset: { assetId: asset.id, storagePath: asset.path, mediaType: asset.mediaType as NonNullable<EditorSettings['audio']['asset']>['mediaType'], name: file.name } } } }));
      }
      setUploadStatus('Upload complete. Save the draft to keep this change.');
    } catch (error) {
      setUploadStatus(error instanceof Error ? error.message : 'Upload failed');
    }
  }

  async function openVersions() {
    if (!projectId || !canEdit) return;
    setVersionsOpen(true);
    setVersionStatus('Loading version history…');
    try {
      const response = await fetch(`/api/projects/${projectId}/versions`, { cache: 'no-store' });
      const payload = await response.json().catch(() => null) as { error?: string; versions?: EditorVersion[] } | null;
      if (!response.ok || !payload) throw new Error(payload?.error ?? 'Version history is unavailable');
      setVersions(payload.versions ?? []);
      setVersionStatus(payload.versions?.length ? '' : 'Manual saves will appear here.');
    } catch (error) {
      setVersionStatus(error instanceof Error ? error.message : 'Version history is unavailable');
    }
  }

  async function restoreVersion(versionId: string) {
    if (!projectId || !canEdit) return;
    setVersionStatus('Restoring version…');
    try {
      const response = await fetch(`/api/projects/${projectId}/versions`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ versionId }), cache: 'no-store',
      });
      const payload = await response.json().catch(() => null) as { error?: string; project?: EditorProjectPayload; assets?: EditorAsset[] } | null;
      if (!response.ok || !payload?.project) throw new Error(payload?.error ?? 'Version could not be restored');
      applyExternalDraft({ title: payload.project.title, content: payload.project.content, settings: payload.project.settings });
      clearDraftLocally(draftKey);
      if (payload.assets) setAssets(payload.assets);
      setVersionsOpen(false);
      setVersionStatus('');
    } catch (error) {
      setVersionStatus(error instanceof Error ? error.message : 'Version could not be restored');
    }
  }

  async function publishDraft() {
    if (!canEdit || !projectId || previewOnly || publishInFlightRef.current) return;
    if (saveInFlightRef.current || saveStatus === 'saving') {
      setPublishStatus('Wait for the draft save to finish before publishing.');
      return;
    }
    if (Object.keys(validationErrors).length > 0) {
      setPublishStatus('Fix the highlighted draft fields before publishing.');
      return;
    }
    const revision = revisionRef.current;
    publishInFlightRef.current = true;
    setIsPublishing(true);
    setPublishStatus('Publishing…');
    try {
      const response = await fetch(`/api/projects/${projectId}/publish`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ draft: draftRef.current }), cache: 'no-store',
      });
      const payload = await response.json().catch(() => null) as { error?: string; url?: string; publicUrl?: string; shareUrl?: string } | null;
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) setAccessDenied(true);
        throw new Error(payload?.error ?? 'The project could not be published');
      }
      setPublishedUrl(payload?.publicUrl ?? payload?.url ?? '');
      if (revisionRef.current === revision) {
        setDirty(false);
        setSaveStatus('saved');
        clearDraftLocally(draftKey);
      } else {
        setSaveStatus('unsaved');
      }
      setPublishStatus('Published. Opening your share page…');
      if (payload?.shareUrl) router.push(payload.shareUrl);
    } catch (error) {
      setPublishStatus(error instanceof Error ? error.message : 'The project could not be published');
    } finally {
      publishInFlightRef.current = false;
      setIsPublishing(false);
    }
  }

  const deviceLabel = device === 'desktop' ? 'Desktop' : device === 'tablet' ? 'Tablet' : 'Mobile';
  const saveDisabled = !canEdit || saveStatus === 'saving' || isPublishing;

  return (
    <main className={`editor-studio ${locked || !canEdit ? 'editor-studio-locked' : ''} ${previewOnly ? 'editor-studio-preview-only' : ''}`}>
      <header className="editor-topbar">
        <div className="editor-brand"><span className="editor-brand-mark"><Icon name="smile" /></span><div><strong>MAKE SMILE</strong><span>Visual studio</span></div></div>
        <label className="editor-project-title"><span className="sr-only">Project title</span><input value={draft.title} maxLength={120} disabled={!canEdit || previewOnly} onChange={(event) => commit((current) => ({ ...current, title: event.target.value }))} /></label>
        <div className="editor-topbar-actions">
          <span className={`editor-save-status editor-save-${saveStatus}`} role="status"><span />{statusLabel(saveStatus)}</span>
          {!previewOnly ? <><button type="button" className="editor-icon-button" aria-label="Undo" title="Undo" disabled={!canEdit || pastRef.current.length === 0} onClick={undo}><Icon name="chevron-left" /></button><button type="button" className="editor-icon-button" aria-label="Redo" title="Redo" disabled={!canEdit || futureRef.current.length === 0} onClick={redo}><Icon name="chevron-right" /></button><button type="button" className="editor-text-button" disabled={!canEdit} onClick={() => void openVersions()}><Icon name="clock" /> History</button></> : null}
          {projectId && canEdit && !previewOnly ? <ButtonLink href={`/dashboard/projects/${projectId}/preview`} variant="secondary" size="sm" icon="external">Preview</ButtonLink> : null}
          {!previewOnly ? <><button type="button" className="button button-secondary button-sm" disabled={!canEdit || saveStatus === 'saving' || isPublishing} onClick={() => void publishDraft()}><Icon name="share" /> {isPublishing ? 'Publishing…' : 'Publish'}</button><button type="button" className="button button-primary button-sm editor-save-button" disabled={saveDisabled} onClick={() => void saveDraft('manual')}>{saveStatus === 'saving' ? 'Saving…' : 'Save draft'}</button></> : null}
          {!canEdit ? <ButtonLink href={`/pricing?template=${template.slug}`} size="sm" icon="lock">Unlock editing</ButtonLink> : null}
        </div>
      </header>

      {!canEdit ? <div className="editor-lock-banner" role="status"><Icon name="lock" /><div><strong>This is a private locked preview.</strong><p>Verify an active editing entitlement to change and save this project. No payment or access is granted by this preview.</p></div><ButtonLink href={`/pricing?template=${template.slug}`} variant="secondary" size="sm">View editing plans</ButtonLink></div> : null}
      {publishStatus ? <div className="editor-publish-status" role="status"><Icon name="share" /><span>{publishStatus}</span>{publishedUrl ? <a href={publishedUrl} target="_blank" rel="noreferrer">Open public page <Icon name="external" /></a> : null}</div> : null}
      {saveError ? <div className="editor-save-error" role="alert"><Icon name="refresh" /><span>{saveError} Your edits are still here.</span><button type="button" onClick={() => void saveDraft('manual')}>Retry save</button></div> : null}
      {recovery ? <div className="editor-recovery" role="status"><Icon name="refresh" /><div><strong>A recovered draft is available</strong><p>Your browser has a newer local draft. Recover it or discard it; the saved project has not been overwritten.</p></div><button type="button" className="button button-primary button-sm" onClick={() => { commit(recovery); setRecovery(null); }}>Recover draft</button><button type="button" className="editor-text-button" onClick={() => { clearDraftLocally(draftKey); setRecovery(null); }}>Discard</button></div> : null}

      <div className="editor-workspace">
        {!previewOnly ? <aside className="editor-left-panel" aria-label="Editor tools">
          <div className="editor-panel-heading"><p className="eyebrow">Build your memory</p><h2>Make it yours.</h2></div>
          <div className="editor-tabs" role="tablist" aria-label="Editor sections">
            {tabs.map((tab) => <button key={tab.id} type="button" role="tab" aria-selected={activeTab === tab.id} className={activeTab === tab.id ? 'active' : ''} onClick={() => setActiveTab(tab.id)}>{tab.label}</button>)}
          </div>
          <div className="editor-tab-panel" role="tabpanel">
            {activeTab === 'pages' ? <div className="editor-section-manager">
              <p className="editor-panel-help">Enable, rename, or reorder the story sections. Changes appear immediately in the preview.</p>
              {draft.settings.sections.map((section, index) => <div className="editor-section-row" key={section.id}>
                <button type="button" className="editor-section-name" onClick={() => { setSelectedField(section.fieldKey); setSelectedImage(null); }}><span>{index + 1}</span><strong>{section.label}</strong></button>
                <input aria-label={`${section.label} section name`} value={section.label} maxLength={80} disabled={!canEdit} onChange={(event) => updateSection(section.id, { label: event.target.value })} />
                <div className="editor-row-actions"><Toggle label="Enabled" checked={section.enabled} disabled={!canEdit} onChange={(enabled) => updateSection(section.id, { enabled })} /><button type="button" aria-label={`Move ${section.label} up`} disabled={!canEdit || index === 0} onClick={() => moveSection(section.id, -1)}><Icon name="chevron-left" /></button><button type="button" aria-label={`Move ${section.label} down`} disabled={!canEdit || index === draft.settings.sections.length - 1} onClick={() => moveSection(section.id, 1)}><Icon name="chevron-right" /></button></div>
              </div>)}
              <button type="button" className="editor-text-button" disabled={!canEdit} onClick={() => updateSettings({ sections: getDefaultEditorSettings(template).sections })}><Icon name="refresh" /> Reset sections</button>
            </div> : null}

            {activeTab === 'content' ? <div className="editor-content-list"><p className="editor-panel-help">Choose a field, then edit it in the inspector. Every field is validated before saving.</p>{template.editableFields.map((field) => <button type="button" key={field.key} className={`editor-content-row ${selectedField === field.key ? 'active' : ''}`} onClick={() => { setSelectedField(field.key); setSelectedImage(null); }}><span>{field.label}</span><small>{draft.content[field.key]?.slice(0, 54) || 'Add some words'}</small></button>)}</div> : null}

            {activeTab === 'media' ? <div className="editor-media-panel">
              <p className="editor-panel-help">Upload JPEG, PNG, WebP, or AVIF images up to 10 MB. Replace, crop, reorder, or remove them from the page.</p>
              <label className="editor-upload-button"><Icon name="plus" /> Add an image<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={!canEdit} onChange={(event) => void uploadFile(event, 'image')} /></label>
              {replaceImage !== null ? <p className="editor-replace-note">Choose a replacement for image {replaceImage + 1}. <button type="button" onClick={() => setReplaceImage(null)}>Cancel</button></p> : null}
              {imageAssets.length === 0 && draft.settings.images.length === 0 ? <p className="editor-empty">No uploaded images yet. The approved template image will stay in place.</p> : null}
              <div className="editor-media-list">{draft.settings.images.map((image, index) => <div className="editor-media-row" key={image.assetId}>
                <button type="button" className="editor-media-select" onClick={() => { setSelectedImage(index); setSelectedField(''); }}><span className="editor-media-thumb">{projectId ? <img src={`/api/projects/${projectId}/assets/${image.assetId}`} alt="" /> : <Icon name="image" />}</span><span><strong>{image.alt}</strong><small>Image {index + 1}</small></span></button>
                <div className="editor-row-actions"><button type="button" aria-label={`Move image ${index + 1} up`} disabled={!canEdit || index === 0} onClick={() => moveImage(index, -1)}><Icon name="chevron-left" /></button><button type="button" aria-label={`Move image ${index + 1} down`} disabled={!canEdit || index === draft.settings.images.length - 1} onClick={() => moveImage(index, 1)}><Icon name="chevron-right" /></button><button type="button" disabled={!canEdit} onClick={() => { setReplaceImage(index); setActiveTab('media'); }}>Replace</button><button type="button" aria-label={`Delete image ${index + 1}`} disabled={!canEdit} onClick={() => deleteImage(index)}><Icon name="close" /></button></div>
              </div>)}</div>
              {imageAssets.length > draft.settings.images.length ? <p className="editor-panel-help">Uploaded images remain in your private library when removed from the page.</p> : null}
              {uploadStatus ? <p className="editor-upload-status" role="status">{uploadStatus}</p> : null}
            </div> : null}

            {activeTab === 'design' ? <div className="editor-design-panel"><p className="editor-panel-help">Choose an approved palette, typography, and layout. The inspector also has these controls.</p><div className="editor-swatches">{template.customizationSettings.allowedColors.map((color) => <button type="button" key={color} className={draft.settings.accent.toLowerCase() === color.toLowerCase() ? 'active' : ''} style={{ background: color }} aria-label={`Use accent ${color}`} disabled={!canEdit} onClick={() => updateSettings({ accent: color })} />)}</div><button type="button" className="editor-text-button" disabled={!canEdit} onClick={() => { const defaults = getDefaultEditorSettings(template); updateSettings({ theme: defaults.theme, layout: defaults.layout, accent: defaults.accent, font: defaults.font }); }}>Reset design</button></div> : null}

            {activeTab === 'motion' ? <div className="editor-motion-panel"><p className="editor-panel-help">Motion is optional and respects reduced-motion preferences.</p><label className="editor-label">Entrance<select value={draft.settings.effects.entrance} disabled={!canEdit} onChange={(event) => updateSettings({ effects: { ...draft.settings.effects, entrance: event.target.value as EditorSettings['effects']['entrance'] } })}><option value="none">None</option><option value="fade">Fade</option><option value="rise">Rise</option><option value="scale">Scale</option></select></label><Toggle label="Floating hearts" checked={draft.settings.effects.floatingHearts} disabled={!canEdit} onChange={(floatingHearts) => updateSettings({ effects: { ...draft.settings.effects, floatingHearts } })} /><Toggle label="Confetti celebration" checked={draft.settings.effects.confetti} disabled={!canEdit} onChange={(confetti) => updateSettings({ effects: { ...draft.settings.effects, confetti } })} /><Toggle label="Scroll reveal" checked={draft.settings.effects.scrollReveal} disabled={!canEdit} onChange={(scrollReveal) => updateSettings({ effects: { ...draft.settings.effects, scrollReveal } })} /><label className="editor-label">Page transition<select value={draft.settings.effects.pageTransition} disabled={!canEdit} onChange={(event) => updateSettings({ effects: { ...draft.settings.effects, pageTransition: event.target.value as EditorSettings['effects']['pageTransition'] } })}><option value="none">None</option><option value="fade">Fade</option><option value="slide">Slide</option></select></label></div> : null}

            {activeTab === 'sound' ? <div className="editor-sound-panel"><p className="editor-panel-help">Music never autoplays. Add an MP3, WAV, or OGG file up to 10 MB and control playback yourself.</p><Toggle label="Enable music" checked={draft.settings.audio.enabled} disabled={!canEdit || !draft.settings.audio.asset} onChange={(enabled) => updateSettings({ audio: { ...draft.settings.audio, enabled } })} /><label className="editor-upload-button"><Icon name="plus" /> Add music<input type="file" accept="audio/mpeg,audio/wav,audio/ogg" disabled={!canEdit} onChange={(event) => void uploadFile(event, 'audio')} /></label>{draft.settings.audio.asset ? <div className="editor-audio-controls"><strong>{draft.settings.audio.asset.name}</strong><audio controls preload="none" src={`/api/projects/${projectId}/assets/${draft.settings.audio.asset.assetId}`} /><label className="editor-label">Volume <input type="range" min="0" max="1" step="0.05" value={draft.settings.audio.volume} disabled={!canEdit} onChange={(event) => updateSettings({ audio: { ...draft.settings.audio, volume: Number(event.target.value) } })} /></label><button type="button" className="editor-text-button" disabled={!canEdit} onClick={deleteAudio}>Delete music</button></div> : <p className="editor-empty">No music selected.</p>}{audioAssets.length > 1 ? <p className="editor-panel-help">Your other uploaded audio files remain in the private library.</p> : null}{uploadStatus ? <p className="editor-upload-status" role="status">{uploadStatus}</p> : null}</div> : null}

            {activeTab === 'buttons' ? <div className="editor-button-panel"><p className="editor-panel-help">Add a safe local action to the preview. No arbitrary links or scripts are accepted.</p><Toggle label="Show button" checked={draft.settings.button.enabled} disabled={!canEdit} onChange={(enabled) => updateSettings({ button: { ...draft.settings.button, enabled } })} /><label className="editor-label">Button label<input value={draft.settings.button.label} maxLength={80} disabled={!canEdit} onChange={(event) => updateSettings({ button: { ...draft.settings.button, label: event.target.value } })} /></label><label className="editor-label">Action<select value={draft.settings.button.action} disabled={!canEdit} onChange={(event) => updateSettings({ button: { ...draft.settings.button, action: event.target.value as EditorSettings['button']['action'] } })}><option value="copy">Copy the memory</option><option value="top">Back to the top</option></select></label></div> : null}
          </div>
        </aside> : null}

        <section className="editor-center-panel" aria-label="Live preview">
          <div className="editor-preview-toolbar"><div><p className="eyebrow">Live private preview</p><span>{deviceLabel} · draft only</span></div><div className="editor-device-switch" role="group" aria-label="Preview size">{(['desktop', 'tablet', 'mobile'] as Device[]).map((item) => <button type="button" key={item} aria-pressed={device === item} className={device === item ? 'active' : ''} onClick={() => setDevice(item)}>{item === 'desktop' ? 'Desktop' : item === 'tablet' ? 'Tablet' : 'Mobile'}</button>)}</div></div>
          <div className={`editor-preview-scroll editor-device-${device}`}><div className="editor-preview-frame"><TemplateDemo template={template} templateId={template.id} version={template.version} content={draft.content} accent={draft.settings.accent} settings={draft.settings} projectId={canEdit ? projectId : undefined} transitionKey={transitionKey} /></div></div>
          <p className="editor-preview-footnote"><Icon name="shield" /> Private draft · nothing is published</p>
        </section>

        {!previewOnly ? <aside className="editor-right-panel" aria-label="Selected element properties">
          <div className="editor-panel-heading"><p className="eyebrow">Inspector</p><h2>{selectedImageDefinition ? `Image ${selectedImage! + 1}` : selectedFieldDefinition?.label ?? 'Page design'}</h2></div>
          {selectedFieldDefinition ? <FieldEditor field={selectedFieldDefinition} value={draft.content[selectedFieldDefinition.key] ?? ''} error={validationErrors[selectedFieldDefinition.key]} disabled={!canEdit} onChange={(value) => updateField(selectedFieldDefinition.key, value)} /> : selectedImageDefinition && selectedImage !== null ? <div className="editor-image-inspector"><label htmlFor="editor-image-alt">Image alt text</label><input id="editor-image-alt" value={selectedImageDefinition.alt} maxLength={160} disabled={!canEdit} onChange={(event) => patchImage(selectedImage, { alt: event.target.value })} />{(['x', 'y', 'zoom'] as const).map((axis) => <label className="editor-label" key={axis}>{axis === 'zoom' ? 'Zoom' : axis === 'x' ? 'Horizontal position' : 'Vertical position'}<input type="range" min={axis === 'zoom' ? 1 : 0} max={axis === 'zoom' ? 3 : 1} step={axis === 'zoom' ? 0.05 : 0.01} value={selectedImageDefinition.crop[axis]} disabled={!canEdit} onChange={(event) => patchImage(selectedImage, { crop: { ...selectedImageDefinition.crop, [axis]: Number(event.target.value) } })} /></label>)}<button type="button" className="editor-text-button" disabled={!canEdit} onClick={() => removeImage(selectedImage)}><Icon name="close" /> Remove from page</button><button type="button" className="editor-text-button" disabled={!canEdit} onClick={() => deleteImage(selectedImage)}>Delete upload</button></div> : <p className="editor-empty">Select a content field or image to edit its properties.</p>}
          {validationErrors.form ? <p className="editor-error" role="alert">{validationErrors.form}</p> : null}
          <div className="editor-inspector-design"><h3>Design controls</h3><label className="editor-label">Theme<select value={draft.settings.theme} disabled={!canEdit} onChange={(event) => updateSettings({ theme: event.target.value })}>{getEditorThemeOptions(template).map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}</select></label><label className="editor-label">Layout<select value={draft.settings.layout} disabled={!canEdit} onChange={(event) => updateSettings({ layout: event.target.value as EditorSettings['layout'] })}>{getEditorLayoutOptions(template).map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}</select></label><label className="editor-label">Font<select value={draft.settings.font} disabled={!canEdit} onChange={(event) => updateSettings({ font: event.target.value as EditorSettings['font'] })}>{template.customizationSettings.allowedFonts.map((font) => <option key={font} value={font}>{font === 'hand' ? 'Handwritten' : font === 'editorial' ? 'Editorial' : 'Display'}</option>)}</select></label><div className="editor-label"><span>Accent</span><div className="editor-swatches">{template.customizationSettings.allowedColors.map((color) => <button type="button" key={color} className={draft.settings.accent.toLowerCase() === color.toLowerCase() ? 'active' : ''} style={{ background: color }} aria-label={`Use accent ${color}`} disabled={!canEdit} onClick={() => updateSettings({ accent: color })} />)}</div></div></div>
        </aside> : null}
      </div>

      {versionsOpen ? <div className="editor-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setVersionsOpen(false); }}><section className="editor-modal" role="dialog" aria-modal="true" aria-labelledby="versions-title"><div className="editor-modal-heading"><div><p className="eyebrow">Draft snapshots</p><h2 id="versions-title">Version history</h2></div><button type="button" aria-label="Close version history" autoFocus onClick={() => setVersionsOpen(false)}><Icon name="close" /></button></div><p>Manual saves create immutable snapshots. Restoring creates a new draft version and never erases history.</p>{versionStatus ? <p role="status">{versionStatus}</p> : null}<ul className="editor-version-list">{versions.map((version) => <li key={version.id}><div><strong>Version {version.versionNumber}</strong>{version.title ? <small>{version.title}</small> : null}<time dateTime={version.createdAt}>{new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(version.createdAt))}</time></div><button type="button" className="button button-secondary button-sm" disabled={!canEdit} onClick={() => void restoreVersion(version.id)}>Restore</button></li>)}</ul><button type="button" className="button button-secondary" onClick={() => setVersionsOpen(false)}>Close</button></section></div> : null}
    </main>
  );
}
