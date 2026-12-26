import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ButtonLink } from '@/components/ui/button-link';
import { Icon } from '@/components/ui/icon';
import { ProjectCreator } from '@/components/editor/project-creator';
import { DashboardProjectActions } from '@/components/publishing/dashboard-project-actions';
import { canonicalPublicationUrl, getPublicationStatus, type PublicationStatus } from '@/lib/publishing';
import { listMyWebsites, type WebsiteOverview } from '@/server/publishing';
import { createSupabaseServerClient } from '@/server/supabase/server';
import { requireUser } from '@/server/authz';
import { getPublicTemplateCatalog } from '@/server/template-catalog';

export const metadata: Metadata = { title: 'My Websites', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

type DashboardProject = {
  id: string;
  title: string;
  status: string;
  created_at: string;
  updated_at: string;
  access_expires_at: string | null;
  template: { name: string; slug: string } | { name: string; slug: string }[] | null;
};

function fallbackOverview(project: DashboardProject): WebsiteOverview {
  const template = Array.isArray(project.template) ? project.template[0] ?? null : project.template;
  return {
    id: project.id,
    title: project.title,
    templateSlug: template?.slug ?? 'unknown',
    templateName: template?.name ?? 'MAKE SMILE template',
    createdAt: project.created_at,
    updatedAt: project.updated_at,
    projectStatus: project.status,
    accessExpiresAt: project.access_expires_at,
    // Without the privileged overview we do not guess entitlement state.
    canEdit: false,
    slug: null,
    publicationStatus: null,
    publicationExpiresAt: null,
    publishedAt: null,
  };
}

function statusLabel(status: PublicationStatus, projectStatus: string) {
  if (projectStatus === 'deletion_pending') return 'Deletion pending';
  return { draft: 'Draft', active: 'Published', expired: 'Expired', disabled: 'Disabled', deleted: 'Deleted', unknown: 'Unavailable' }[status];
}

function formatDate(value: string | null) {
  if (!value) return 'Not set';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Unavailable';
  return new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(date);
}

export default async function DashboardPage() {
  const user = await requireUser().catch(() => null);
  if (!user) redirect('/login?next=/dashboard');
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect('/login?next=/dashboard');

  let projects: WebsiteOverview[] | null = null;
  let publishingUnavailable = false;
  try {
    projects = await listMyWebsites(user.id);
  } catch {
    publishingUnavailable = true;
  }
  if (!projects) {
    publishingUnavailable = true;
    const { data, error } = await supabase
      .from('user_projects')
      .select('id, title, status, created_at, updated_at, access_expires_at, template:templates(name, slug)')
      .eq('owner_id', user.id)
      .order('updated_at', { ascending: false });
    if (error) {
      return <main className="dashboard-page"><div className="site-container dashboard-container"><p className="eyebrow">Your personal space</p><div className="dashboard-heading"><div><h1>My Websites</h1><p>Signed in as <strong>{user.email}</strong></p></div></div><section className="dashboard-empty" role="alert"><span className="empty-illustration"><Icon name="smile" /></span><h2>We couldn’t load your projects.</h2><p>Please refresh the page or try again later. No project data was changed.</p><ButtonLink href="/dashboard" variant="secondary">Try again</ButtonLink></section></div></main>;
    }
    projects = ((data ?? []) as unknown as DashboardProject[]).map(fallbackOverview);
  }

  const catalog = await getPublicTemplateCatalog();

  return (
    <main className="dashboard-page">
      <div className="site-container dashboard-container">
        <p className="eyebrow">Your personal space</p>
        <div className="dashboard-heading">
          <div><h1>My Websites</h1><p>Signed in as <strong>{user.email}</strong></p></div>
          <div className="dashboard-heading-actions"><ButtonLink href="/account" variant="secondary" size="sm">Account & notifications</ButtonLink><ButtonLink href="/admin" variant="ghost" size="sm">Admin</ButtonLink><form action="/auth/signout" method="post"><button type="submit" className="button button-secondary button-sm">Sign out</button></form></div>
        </div>
        <ProjectCreator templates={catalog.templates.map(({ slug, name }) => ({ slug, name }))} />
        {publishingUnavailable ? <section className="dashboard-publishing-notice" role="status"><Icon name="clock" /><p>Live publishing status is unavailable. Draft and editor actions remain available; open a project to verify its current access before publishing.</p></section> : null}
        {projects.length === 0 ? (
          <section className="dashboard-empty">
            <span className="empty-illustration"><Icon name="smile" /></span>
            <p className="eyebrow">A fresh page</p>
            <h2>Your next memory starts with a feeling.</h2>
            <p>No websites have been created yet. Use the draft form above or explore a real demo to find the occasion that feels like you.</p>
            <ButtonLink href="/templates" icon="arrow-right">Explore templates</ButtonLink>
            <small>Drafts are private. The visual editor unlocks only after verified editing access.</small>
          </section>
        ) : (
          <section className="dashboard-projects" aria-labelledby="projects-heading">
            <div className="dashboard-projects-heading"><h2 id="projects-heading">Your websites</h2><p>Only projects owned by your verified account are shown. Public links and QR downloads require an active publication.</p></div>
            <ul className="dashboard-project-list">
              {projects.map((project) => {
                const status: PublicationStatus = publishingUnavailable ? 'unknown' : getPublicationStatus({
                  slug: project.slug,
                  status: project.publicationStatus,
                  accessExpiresAt: project.publicationExpiresAt ?? project.accessExpiresAt,
                  canEdit: project.canEdit,
                  projectStatus: project.projectStatus,
                });
                const publicUrl = status === 'active' && project.slug ? canonicalPublicationUrl(project.slug) : null;
                return <li key={project.id} className="dashboard-project-card">
                  <div className="dashboard-project-card-heading"><div><p className="eyebrow">{project.templateName}</p><h3>{project.title}</h3></div><span className={`project-status publication-status-${status}`}>{statusLabel(status, project.projectStatus)}</span></div>
                  <dl className="dashboard-project-meta-grid">
                    <div><dt>Template</dt><dd>{project.templateName}</dd></div>
                    <div><dt>Created</dt><dd><time dateTime={project.createdAt}>{formatDate(project.createdAt)}</time></dd></div>
                    <div><dt>Expiry</dt><dd>{project.publicationExpiresAt || project.accessExpiresAt ? <time dateTime={project.publicationExpiresAt ?? project.accessExpiresAt ?? undefined}>{formatDate(project.publicationExpiresAt ?? project.accessExpiresAt)}</time> : 'Not published'}</dd></div>
                    <div><dt>Publishing</dt><dd>{statusLabel(status, project.projectStatus)}</dd></div>
                  </dl>
                  {project.slug ? <p className="dashboard-public-slug">Public path: <code>/s/{project.slug}</code></p> : null}
                  <DashboardProjectActions projectId={project.id} title={project.title} slug={project.slug} status={status} publicUrl={publicUrl} />
                </li>;
              })}
            </ul>
            <small className="dashboard-editor-note">Preview is private. Edit controls and publishing require a current entitlement; expired or disabled publications cannot generate QR downloads.</small>
          </section>
        )}
      </div>
    </main>
  );
}
