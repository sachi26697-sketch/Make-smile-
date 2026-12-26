import type { PublicationStatus } from '@/lib/publishing';
import { ButtonLink } from '@/components/ui/button-link';
import { Icon } from '@/components/ui/icon';
import { DeleteProjectButton } from '@/components/account/delete-project-button';
import { CopyLinkButton } from './copy-link-button';

export function DashboardProjectActions({
  projectId,
  title,
  slug,
  status,
  publicUrl,
}: {
  projectId: string;
  title: string;
  slug: string | null;
  status: PublicationStatus;
  publicUrl: string | null;
}) {
  const canShare = status === 'active' && Boolean(slug && publicUrl);
  const qrBase = `/api/projects/${projectId}/qr`;
  return (
    <div className="dashboard-project-actions">
      <ButtonLink href={`/dashboard/projects/${projectId}/preview`} variant="ghost" size="sm">Preview</ButtonLink>
      <ButtonLink href={`/dashboard/projects/${projectId}/edit`} variant="secondary" size="sm" icon="arrow-right">Edit</ButtonLink>
      {status === 'unknown' ? <span className="dashboard-qr-note">Publishing status unavailable</span> : slug ? <ButtonLink href={`/dashboard/projects/${projectId}/share`} variant="secondary" size="sm" icon="share">Share</ButtonLink> : <ButtonLink href={`/dashboard/projects/${projectId}/edit`} variant="primary" size="sm" icon="share">Publish</ButtonLink>}
      {canShare ? <CopyLinkButton url={publicUrl} /> : null}
      {canShare ? <>
        <a className="button button-ghost button-sm" href={`${qrBase}?format=png&download=1`} download><Icon name="download" />PNG</a>
        <a className="button button-ghost button-sm" href={`${qrBase}?format=svg&download=1`} download><Icon name="download" />SVG</a>
      </> : null}
      <DeleteProjectButton projectId={projectId} title={title} />
      {slug && !canShare ? <small className="dashboard-qr-note">{status === 'active' ? 'Configure the canonical domain to enable QR downloads.' : 'QR downloads are unavailable while this website is expired, disabled, or deleted.'}</small> : null}
    </div>
  );
}
