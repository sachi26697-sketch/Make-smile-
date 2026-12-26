import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { EditorStudio } from '@/components/editor/editor-studio';
import { ButtonLink } from '@/components/ui/button-link';
import { HttpError } from '@/server/http';
import { getEditorPageData, parseProjectId } from '@/server/editor';
import { requireUser } from '@/server/authz';

export const metadata: Metadata = { title: 'Private preview', robots: { index: false, follow: false } };
type PageProps = { params: Promise<{ projectId: string }> };

export default async function ProjectPreviewPage({ params }: PageProps) {
  const user = await requireUser().catch(() => null);
  if (!user) redirect('/login?next=/dashboard');
  const { projectId: rawProjectId } = await params;
  let projectId: string;
  try {
    projectId = parseProjectId(rawProjectId);
  } catch {
    notFound();
  }
  try {
    const { initialProject, initialAssets, template } = await getEditorPageData(projectId);
    return <EditorStudio initialProject={initialProject} initialAssets={initialAssets} template={template} previewOnly />;
  } catch (error) {
    if (error instanceof HttpError && error.status === 404) notFound();
    if (error instanceof HttpError && error.status === 401) redirect('/login?next=/dashboard');
    return <main className="dashboard-page"><div className="site-container dashboard-empty" role="alert"><p className="eyebrow">Private preview unavailable</p><h1>This draft is not available.</h1><p>Preview never makes a draft public. Return to your dashboard and try again.</p><ButtonLink href="/dashboard" icon="arrow-right">Return to my websites</ButtonLink></div></main>;
  }
}
