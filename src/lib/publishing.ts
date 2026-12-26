import { z } from 'zod';

/** Public slugs are random capabilities, not project IDs or sequential names. */
export const publicationSlugSchema = z.string().regex(/^[A-Za-z0-9_-]{16,128}$/, 'Invalid public slug');

export type PublicationStatus = 'draft' | 'active' | 'expired' | 'disabled' | 'deleted' | 'unknown';

export type PublicationStatusInput = {
  slug: string | null;
  status: string | null;
  accessExpiresAt: string | null;
  canEdit: boolean;
  projectStatus?: string | null;
};

const localHostnames = new Set(['localhost', '127.0.0.1', '0.0.0.0', '::1', '[::1]']);

/**
 * Return the configured canonical origin, or null when it is not usable.
 * Production share links never silently fall back to a request/localhost host.
 */
export function getConfiguredAppOrigin(): string | null {
  const value = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    if (url.username || url.password || url.search || url.hash) return null;
    if (url.pathname !== '/' && url.pathname !== '') return null;
    // HTTP is reserved for explicit local development/Preview origins. A
    // production share or QR URL must never silently use an insecure domain.
    if (url.protocol === 'http:' && !localHostnames.has(url.hostname)) return null;
    return url.origin;
  } catch {
    return null;
  }
}

/** The absolute URL encoded by QR codes and used by canonical metadata. */
export function canonicalPublicationUrl(slug: string): string | null {
  if (!publicationSlugSchema.safeParse(slug).success) return null;
  const origin = getConfiguredAppOrigin();
  if (!origin) return null;
  return new URL(`/s/${slug}`, `${origin}/`).toString();
}

export function publicationPath(slug: string) {
  return `/s/${slug}`;
}

export function sharePagePath(slug: string) {
  return `/share/${slug}`;
}

/** Derive a truthful dashboard state without trusting a browser-supplied flag. */
export function getPublicationStatus({
  slug,
  status,
  accessExpiresAt,
  canEdit,
  projectStatus,
}: PublicationStatusInput, now = Date.now()): PublicationStatus {
  if (status === 'deleted' || projectStatus === 'deleted') return 'deleted';
  if (!slug) {
    return projectStatus === 'expired' || projectStatus === 'deletion_pending' ? 'expired' : 'draft';
  }
  if (status === 'disabled') return 'disabled';
  const expires = accessExpiresAt ? Date.parse(accessExpiresAt) : Number.NaN;
  if (
    status !== 'active'
    || projectStatus === 'expired'
    || projectStatus === 'deletion_pending'
    || !canEdit
    || !Number.isFinite(expires)
    || expires <= now
  ) return 'expired';
  return 'active';
}
