import { z } from 'zod';
import type { EditorSettings } from '@/lib/editor/model';
import { validateEditorDraft } from '@/lib/editor/model';
import { getPublicTemplateBySlug } from '@/server/template-catalog';
import type { DemoContent, TemplateDefinition } from '@/lib/templates/types';
import { HttpError } from '@/server/http';
import { createSupabaseServiceClient } from '@/server/supabase/service';

export type PublicSiteView = {
  slug: string;
  projectId: string;
  template: TemplateDefinition;
  title: string;
  content: DemoContent;
  settings: EditorSettings;
  accessExpiresAt: string;
};

export type PublicSiteAvailability = 'available' | 'gone' | 'not_found' | 'unconfigured';

type ServiceClient = NonNullable<ReturnType<typeof createSupabaseServiceClient>>;

const publicSiteRecordSchema = z.object({
  slug: z.string().regex(/^[A-Za-z0-9_-]{16,128}$/),
  projectId: z.string().uuid(),
  accessExpiresAt: z.string(),
  snapshot: z.object({
    templateSlug: z.string(),
    templateVersion: z.number().int().positive(),
    title: z.string(),
    content: z.unknown(),
    settings: z.unknown(),
  }).passthrough(),
}).passthrough();

/**
 * Public browser settings retain asset IDs for the expiry-checked asset route,
 * but never retain private Storage paths. The original snapshot is validated
 * before this projection is created.
 */
function publicSafeSettings(settings: EditorSettings): EditorSettings {
  return {
    ...settings,
    images: settings.images.map((image) => ({ ...image, storagePath: 'public' })),
    audio: settings.audio.asset ? {
      ...settings.audio,
      asset: { ...settings.audio.asset, storagePath: 'public' },
    } : settings.audio,
  };
}

async function lookupSnapshot(service: ServiceClient, slug: string): Promise<unknown> {
  const { data, error } = await service.rpc('get_public_site_snapshot', { p_slug: slug });
  if (error) throw new HttpError(503, 'The public page is temporarily unavailable');
  return data ?? null;
}

/** Validate and project a service-only snapshot into a safe public view. */
async function parsePublicSiteRecord(record: unknown): Promise<PublicSiteView> {
  const parsed = publicSiteRecordSchema.safeParse(record);
  if (!parsed.success) throw new HttpError(503, 'The published snapshot is invalid');
  const valid = parsed.data;
  const expires = Date.parse(valid.accessExpiresAt);
  if (!Number.isFinite(expires)) throw new HttpError(503, 'The published snapshot has an invalid expiry');
  if (expires <= Date.now()) throw new HttpError(410, 'This shared memory is no longer available');

  const template = await getPublicTemplateBySlug(valid.snapshot.templateSlug, valid.snapshot.templateVersion);
  if (!template || template.version !== valid.snapshot.templateVersion) {
    throw new HttpError(503, 'The published snapshot is not available');
  }
  const draft = validateEditorDraft(template, {
    title: valid.snapshot.title,
    content: valid.snapshot.content,
    settings: valid.snapshot.settings,
  });
  if (!draft.success) throw new HttpError(503, 'The published snapshot could not be validated');
  return {
    slug: valid.slug,
    projectId: valid.projectId,
    template,
    title: draft.data.title,
    content: draft.data.content,
    settings: publicSafeSettings(draft.data.settings),
    accessExpiresAt: valid.accessExpiresAt,
  };
}

/**
 * Distinguish an existing inaccessible publication (410) from an unknown or
 * deleted one (404) without returning snapshot data to the caller.
 */
async function lookupUnavailableStatus(service: ServiceClient, slug: string): Promise<'gone' | 'not_found'> {
  const { data: site, error: siteError } = await service
    .from('published_sites')
    .select('project_id, status')
    .eq('slug', slug)
    .maybeSingle();
  if (siteError) throw new HttpError(503, 'The public page status is temporarily unavailable');
  if (!site) return 'not_found';

  const { data: project, error: projectError } = await service
    .from('user_projects')
    .select('status')
    .eq('id', site.project_id)
    .maybeSingle();
  if (projectError) throw new HttpError(503, 'The public page status is temporarily unavailable');
  if (!project || project.status === 'deleted' || site.status === 'deleted') return 'not_found';
  return 'gone';
}

/** Lightweight response-boundary check used by the public-site proxy. */
export async function getPublicSiteAvailability(slug: string): Promise<PublicSiteAvailability> {
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(slug)) return 'not_found';
  const service = createSupabaseServiceClient();
  if (!service) return 'unconfigured';
  const record = await lookupSnapshot(service, slug);
  if (record) {
    try {
      await parsePublicSiteRecord(record);
      return 'available';
    } catch (error) {
      if (error instanceof HttpError && error.status === 410) return 'gone';
      throw error;
    }
  }
  return lookupUnavailableStatus(service, slug);
}

/** Service-only snapshot lookup with request-time expiry and template checks. */
export async function getPublicSite(slug: string): Promise<PublicSiteView | null> {
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(slug)) return null;
  const service = createSupabaseServiceClient();
  if (!service) throw new HttpError(503, 'Public publishing is not configured');
  const record = await lookupSnapshot(service, slug);
  if (record) return await parsePublicSiteRecord(record);
  const status = await lookupUnavailableStatus(service, slug);
  if (status === 'gone') throw new HttpError(410, 'This shared memory is no longer available');
  return null;
}
