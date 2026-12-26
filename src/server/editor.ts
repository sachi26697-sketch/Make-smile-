import { z } from 'zod';
import {
  validateEditorDraft,
  type EditorDraft,
  type EditorSettings,
} from '@/lib/editor/model';
import { getPublicTemplateBySlug } from '@/server/template-catalog';
import { toClientTemplate } from '@/lib/templates/client';
import type { DemoContent, TemplateDefinition } from '@/lib/templates/types';
import type { EditorAsset, EditorProjectPayload } from '@/lib/editor/types';
import { getOwnedProject, requireActiveEntitlement, requireUser } from '@/server/authz';
import { HttpError } from '@/server/http';
import { createSupabaseServerClient } from '@/server/supabase/server';

export type EditorProjectRecord = {
  id: string;
  owner_id: string;
  template_slug: string;
  template_version_number: number;
  title: string;
  content: DemoContent;
  settings: unknown;
  status: string;
  access_expires_at: string | null;
  updated_at: string;
};

export type EditorAssetRecord = {
  id: string;
  storage_path: string;
  media_type: string;
  byte_size: number;
  created_at: string;
};

export type EditorProjectContext = Omit<EditorProjectRecord, 'content' | 'settings'> & {
  content: DemoContent;
  settings: EditorSettings;
  template: TemplateDefinition;
  canEdit: boolean;
};

function firstRow<T>(value: T | T[] | null): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value;
}

/** Owner-only project context. This function never grants editor access by itself. */
export async function getEditorProject(projectId: string): Promise<EditorProjectContext> {
  await requireUser();
  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new HttpError(503, 'Authentication is not configured');
  const { data, error } = await supabase.rpc('get_editor_project', { p_project_id: projectId });
  if (error) throw new HttpError(503, 'Project access is unavailable');
  const row = firstRow(data as EditorProjectRecord | EditorProjectRecord[] | null);
  if (!row) throw new HttpError(404, 'Project not found');
  const template = await getPublicTemplateBySlug(row.template_slug, row.template_version_number);
  if (!template || template.version !== row.template_version_number) {
    throw new HttpError(503, 'This project template version is unavailable');
  }
  const draft = validateEditorDraft(template, { title: row.title, content: row.content, settings: row.settings });
  if (!draft.success) throw new HttpError(503, 'The saved draft failed validation');
  const { data: entitled, error: entitlementError } = await supabase.rpc('has_active_entitlement', {
    p_project_id: projectId,
  });
  if (entitlementError) throw new HttpError(503, 'Entitlement verification is unavailable');
  return { ...row, content: draft.data.content, settings: draft.data.settings, template, canEdit: entitled === true };
}

/** Recheck both ownership and the current entitlement before every mutation. */
export async function requireEditorProject(projectId: string) {
  await getOwnedProject(projectId);
  await requireActiveEntitlement(projectId);
  const project = await getEditorProject(projectId);
  if (!project.canEdit) throw new HttpError(403, 'Active editing access required');
  return project;
}

export async function listEditorAssets(project: EditorProjectContext): Promise<EditorAssetRecord[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new HttpError(503, 'Authentication is not configured');
  const { data, error } = await supabase
    .from('project_assets')
    .select('id, storage_path, media_type, byte_size, created_at')
    .eq('project_id', project.id)
    .eq('uploaded_by', project.owner_id)
    .order('created_at', { ascending: false });
  if (error) throw new HttpError(503, 'Asset access is unavailable');
  return (data ?? []) as EditorAssetRecord[];
}

async function assertAssetOwnership(project: EditorProjectContext, settings: EditorSettings) {
  const references = [
    ...settings.images.map((image) => ({ id: image.assetId, path: image.storagePath, type: image.mediaType })),
    ...(settings.audio.asset ? [{
      id: settings.audio.asset.assetId,
      path: settings.audio.asset.storagePath,
      type: settings.audio.asset.mediaType,
    }] : []),
  ];
  if (references.length === 0) return;
  const ids = [...new Set(references.map((reference) => reference.id))];
  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new HttpError(503, 'Authentication is not configured');
  const { data, error } = await supabase
    .from('project_assets')
    .select('id, storage_path, media_type')
    .eq('project_id', project.id)
    .eq('uploaded_by', project.owner_id)
    .in('id', ids);
  if (error) throw new HttpError(503, 'Asset authorization is unavailable');
  const assets = (data ?? []) as { id: string; storage_path: string; media_type: string }[];
  for (const reference of references) {
    const asset = assets.find((candidate) => candidate.id === reference.id);
    if (!asset || asset.storage_path !== reference.path || asset.media_type !== reference.type) {
      throw new HttpError(400, 'Media must belong to this project and match its uploaded asset');
    }
  }
}

/** Validate the complete draft, not just the field that changed. */
export async function authorizeEditorDraft(projectId: string, body: unknown): Promise<{
  project: EditorProjectContext;
  draft: EditorDraft;
}> {
  const project = await requireEditorProject(projectId);
  const result = validateEditorDraft(project.template, body);
  if (!result.success) {
    const message = result.error?.issues[0]?.message ?? 'Please check the submitted draft';
    throw new HttpError(400, message);
  }
  await assertAssetOwnership(project, result.data.settings);
  return { project, draft: result.data };
}

export function parseProjectId(value: string) {
  return z.string().uuid().parse(value);
}

export async function getEditorPageData(projectId: string) {
  const project = await getEditorProject(projectId);
  const assets = await listEditorAssets(project);
  const initialProject: EditorProjectPayload = {
    id: project.id,
    title: project.title,
    templateSlug: project.template_slug,
    templateVersion: project.template_version_number,
    content: project.content,
    settings: project.settings as EditorProjectPayload['settings'],
    status: project.status,
    accessExpiresAt: project.access_expires_at,
    updatedAt: project.updated_at,
    canEdit: project.canEdit,
  };
  const initialAssets: EditorAsset[] = assets.map((asset) => ({
    id: asset.id,
    path: asset.storage_path,
    mediaType: asset.media_type,
    byteSize: asset.byte_size,
    createdAt: asset.created_at,
  }));
  return { initialProject, initialAssets, template: toClientTemplate(project.template) };
}
