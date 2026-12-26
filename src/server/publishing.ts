import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { canonicalPublicationUrl, getConfiguredAppOrigin, publicationSlugSchema } from '@/lib/publishing';
import { requireActiveEntitlement, requireUser } from '@/server/authz';
import { HttpError } from '@/server/http';
import { getPublicSite } from '@/server/public-site';
import { createSupabaseServiceClient } from '@/server/supabase/service';

export const websiteOverviewSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  templateSlug: z.string(),
  templateName: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  projectStatus: z.string(),
  accessExpiresAt: z.string().nullable(),
  canEdit: z.boolean(),
  slug: z.string().nullable(),
  publicationStatus: z.string().nullable(),
  publicationExpiresAt: z.string().nullable(),
  publishedAt: z.string().nullable(),
}).strict();

export type WebsiteOverview = z.infer<typeof websiteOverviewSchema>;

const ownedProjectSchema = z.object({
  id: z.string().uuid(),
  owner_id: z.string().uuid(),
  title: z.string(),
  status: z.string(),
  access_expires_at: z.string().nullable(),
  template: z.union([
    z.object({ slug: z.string(), name: z.string() }),
    z.array(z.object({ slug: z.string(), name: z.string() })),
  ]).nullable(),
}).passthrough();

const ownedSiteSchema = z.object({
  project_id: z.string().uuid(),
  slug: z.string(),
  status: z.string(),
  access_expires_at: z.string(),
  published_at: z.string(),
  created_at: z.string(),
}).passthrough();

export type OwnedPublication = {
  project: z.infer<typeof ownedProjectSchema> & { template: { slug: string; name: string } | null };
  publication: z.infer<typeof ownedSiteSchema> | null;
};

function firstTemplate(value: z.infer<typeof ownedProjectSchema>['template']) {
  return Array.isArray(value) ? value[0] ?? null : value;
}

/** Generate 256 bits of randomness; never derive a slug from a project ID. */
export function generatePublicationSlug() {
  return randomBytes(32).toString('base64url');
}

export function isPublicationSlugConflict(error: unknown) {
  if (!error || typeof error !== 'object') return false;
  const candidate = error as { code?: string; message?: string; constraint?: string };
  const isSlugConflict = candidate.constraint === 'published_sites_slug_key'
    || candidate.message?.includes('published_sites_slug_key') === true
    || candidate.message?.includes('Public slug already in use') === true;
  // A version-number or another unique constraint is not a slug collision and
  // must not be hidden by blind retries.
  return candidate.code === '23505' && isSlugConflict;
}

/** Require the configured production origin for absolute share/QR URLs. */
export function requireCanonicalPublicationUrl(slug?: string) {
  const url = slug === undefined ? getConfiguredAppOrigin() : canonicalPublicationUrl(slug);
  if (!url) throw new HttpError(503, 'Set NEXT_PUBLIC_APP_URL to a valid canonical origin before sharing');
  return url;
}

/** Service-only owner overview. The SQL function also restricts execution to service_role. */
export async function listMyWebsites(userId: string): Promise<WebsiteOverview[] | null> {
  const service = createSupabaseServiceClient();
  if (!service) return null;
  const { data, error } = await service.rpc('list_my_websites', { p_user_id: userId });
  if (error) throw new HttpError(503, 'Your publishing dashboard is temporarily unavailable');
  const parsed = z.array(websiteOverviewSchema).safeParse(data ?? []);
  if (!parsed.success) throw new HttpError(503, 'Your publishing dashboard returned an invalid response');
  return parsed.data;
}

/**
 * Read an owned project and its latest publication with explicit owner filters.
 * This is deliberately service-side: RLS bypass is never used without both
 * the verified Auth user ID and an owner predicate.
 */
export async function getOwnedPublication(projectId: string, userId: string): Promise<OwnedPublication> {
  const user = await requireUser();
  if (user.id !== userId) throw new HttpError(404, 'Project not found');
  const service = createSupabaseServiceClient();
  if (!service) throw new HttpError(503, 'Privileged publishing is not configured');

  const { data: projectData, error: projectError } = await service
    .from('user_projects')
    .select('id, owner_id, title, status, access_expires_at, template:templates(slug, name)')
    .eq('id', projectId)
    .eq('owner_id', userId)
    .maybeSingle();
  if (projectError) throw new HttpError(503, 'Project access is unavailable');
  const project = ownedProjectSchema.safeParse(projectData);
  if (!project.success) throw new HttpError(404, 'Project not found');

  const { data: siteData, error: siteError } = await service
    .from('published_sites')
    .select('project_id, slug, status, access_expires_at, published_at, created_at')
    .eq('project_id', projectId)
    .order('published_at', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(1);
  if (siteError) throw new HttpError(503, 'Publication status is unavailable');
  const site = siteData?.[0] ? ownedSiteSchema.safeParse(siteData[0]) : null;
  if (site && !site.success) throw new HttpError(503, 'Publication status is invalid');

  return {
    project: { ...project.data, template: firstTemplate(project.data.template) },
    publication: site?.data ?? null,
  };
}

/**
 * QR generation follows the exact same public availability boundary as /s.
 * This prevents an owner-only QR endpoint from remaining usable after expiry.
 */
export async function requireActiveOwnedPublication(projectId: string, userId: string) {
  const owned = await getOwnedPublication(projectId, userId);
  const publication = owned.publication;
  if (!publication || publication.status === 'deleted') throw new HttpError(404, 'Published website not found');
  if (publication.status !== 'active' || owned.project.status === 'expired' || owned.project.status === 'deletion_pending') {
    throw new HttpError(410, 'This published website is no longer available');
  }
  try {
    await requireActiveEntitlement(projectId);
  } catch (error) {
    if (error instanceof HttpError && error.status === 403) {
      throw new HttpError(410, 'This published website is no longer available');
    }
    throw error;
  }
  const site = await getPublicSite(publication.slug);
  if (!site || site.projectId !== projectId) throw new HttpError(404, 'Published website not found');
  return { ...owned, site };
}

export { publicationSlugSchema };
