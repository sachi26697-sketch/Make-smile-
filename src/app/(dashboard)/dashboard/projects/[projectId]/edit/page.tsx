import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { EditorStudio } from '@/components/editor/editor-studio';
import { ButtonLink } from '@/components/ui/button-link';
import { HttpError } from '@/server/http';
import { getEditorPageData, parseProjectId } from '@/server/editor';
import { requireUser } from '@/server/authz';

export const metadata: Metadata = { title: 'Visual editor', robots: { index: false, follow: false } };
type PageProps = { params: Promise<{ projectId: string }> };

export default async function EditorPage({ params }: PageProps) {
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
    return <EditorStudio initialProject={initialProject} initialAssets={initialAssets} template={template} />;
  } catch (error) {
    if (error instanceof HttpError && error.status === 404) notFound();
    if (error instanceof HttpError && error.status === 401) redirect('/login?next=/dashboard');
    return <main className="dashboard-page"><div className="site-container dashboard-empty" role="alert"><p className="eyebrow">Editor unavailable</p><h1>We couldn’t open this draft.</h1><p>The project may be unavailable, or your session may need to be refreshed. No changes were made.</p><ButtonLink href="/dashboard" icon="arrow-right">Return to my websites</ButtonLink></div></main>;
  }
}
