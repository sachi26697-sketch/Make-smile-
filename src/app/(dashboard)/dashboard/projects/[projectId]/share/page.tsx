import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { ButtonLink } from '@/components/ui/button-link';
import { Icon } from '@/components/ui/icon';
import { DeleteProjectButton } from '@/components/account/delete-project-button';
import { SharePanel } from '@/components/publishing/share-panel';
import { canonicalPublicationUrl, getPublicationStatus, publicationPath, sharePagePath } from '@/lib/publishing';
import { getEditorProject, parseProjectId } from '@/server/editor';
import { HttpError } from '@/server/http';
import { getPublicSite } from '@/server/public-site';
import { generateQrDataUrls } from '@/server/qr';
import { getOwnedPublication } from '@/server/publishing';
import { requireUser } from '@/server/authz';

export const metadata: Metadata = { title: 'Share website', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';
type PageProps = { params: Promise<{ projectId: string }> };

function ManagementActions({ projectId, title, canEdit }: { projectId: string; title: string; canEdit: boolean }) {
  return <>
    <ButtonLink href={`/dashboard/projects/${projectId}/preview`} variant="secondary" size="sm">Preview</ButtonLink>
    <ButtonLink href={`/dashboard/projects/${projectId}/edit`} variant="secondary" size="sm">{canEdit ? 'Edit' : 'View locked editor'}</ButtonLink>
    <DeleteProjectButton projectId={projectId} title={title} />
  </>;
}

export default async function OwnerSharePage({ params }: PageProps) {
  const rawProjectId = (await params).projectId;
  const user = await requireUser().catch(() => null);
  if (!user) redirect(`/login?next=/dashboard/projects/${rawProjectId}/share`);
  let projectId: string;
  try { projectId = parseProjectId(rawProjectId); } catch { notFound(); }
  try {
    const [project, owned] = await Promise.all([
      getEditorProject(projectId),
      getOwnedPublication(projectId, user.id),
    ]);
    const publication = owned.publication;
    if (!publication) {
      return <main className="dashboard-page"><div className="site-container dashboard-empty"><p className="eyebrow">Private draft</p><h1>Not published yet.</h1><p>Preview and validate your draft before creating a unique public link and QR code.</p><ButtonLink href={`/dashboard/projects/${projectId}/edit`} icon="arrow-right">Open editor</ButtonLink></div></main>;
    }

    const slug = publication.slug;
    let activeSite: Awaited<ReturnType<typeof getPublicSite>> = null;
    if (project.canEdit && publication.status === 'active' && project.status !== 'expired' && project.status !== 'deletion_pending') {
      try { activeSite = await getPublicSite(slug); } catch (error) {
        if (!(error instanceof HttpError) || (error.status !== 404 && error.status !== 410)) throw error;
      }
    }
    const isActive = activeSite?.projectId === projectId;
    const publicUrl = isActive ? canonicalPublicationUrl(slug) : null;
    const status = getPublicationStatus({
      slug,
      status: publication.status,
      accessExpiresAt: isActive && activeSite ? activeSite.accessExpiresAt : publication.access_expires_at,
      canEdit: isActive,
      projectStatus: project.status,
    });
    const management = <ManagementActions projectId={projectId} title={project.title} canEdit={project.canEdit} />;

    if (!isActive) {
      const message = status === 'deleted'
        ? 'This project and its public website have been deleted.'
        : status === 'disabled'
          ? 'Publishing has been disabled. The public link and QR downloads are unavailable.'
          : 'This website is expired or its entitlement is no longer active. Renew access and republish to restore it.';
      return <main className="dashboard-page"><div className="site-container dashboard-empty share-unavailable" role="alert"><span className="empty-illustration"><Icon name="clock" /></span><p className="eyebrow">Publication {status}</p><h1>{project.title}</h1><p>{message}</p><div className="dashboard-project-actions"><ButtonLink href={`/dashboard`} variant="secondary">My Websites</ButtonLink>{management}</div></div></main>;
    }

    let qr: Awaited<ReturnType<typeof generateQrDataUrls>> | null = null;
    let qrError = '';
    if (publicUrl) {
      try { qr = await generateQrDataUrls(publicUrl); } catch { qrError = 'The QR code could not be generated. Your public link is still available.'; }
    }
    return <main className="dashboard-page"><div className="site-container share-page-container"><div className="share-page-topline"><ButtonLink href="/dashboard" variant="ghost" size="sm">← My Websites</ButtonLink><span className="project-status">Published</span></div><SharePanel title={project.title} publicUrl={publicUrl} publicPath={publicationPath(slug)} qrPng={qr?.png ?? null} qrSvg={qr?.svg ?? null} slug={slug}>{qrError ? <p className="form-error" role="alert">{qrError}</p> : null}<ButtonLink href={sharePagePath(slug)} variant="ghost" size="sm" icon="external">Public share page</ButtonLink>{management}</SharePanel></div></main>;
  } catch (error) {
    if (error instanceof HttpError && error.status === 404) notFound();
    if (error instanceof HttpError && error.status === 401) redirect('/login?next=/dashboard');
    return <main className="dashboard-page"><div className="site-container dashboard-empty" role="alert"><p className="eyebrow">Share page unavailable</p><h1>We couldn’t load this website.</h1><p>No publication changes were made. Return to My Websites and try again.</p><ButtonLink href="/dashboard" icon="arrow-right">Return to My Websites</ButtonLink></div></main>;
  }
}
