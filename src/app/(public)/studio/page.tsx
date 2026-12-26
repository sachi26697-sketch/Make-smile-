import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { EditorStudio } from '@/components/editor/editor-studio';
import type { EditorProjectPayload } from '@/lib/editor/types';
import { getDefaultEditorSettings } from '@/lib/editor/model';
import { getPublicTemplateBySlug } from '@/server/template-catalog';
import { toClientTemplate } from '@/lib/templates/client';

export const metadata: Metadata = { title: 'Locked editor preview', description: 'Preview the MAKE SMILE visual studio before choosing editing access.', robots: { index: false, follow: true } };
type StudioPageProps = { searchParams: Promise<{ template?: string }> };

export default async function StudioPage({ searchParams }: StudioPageProps) {
  const { template: slug } = await searchParams;
  const template = await getPublicTemplateBySlug(slug ?? 'birthday-bloom');
  if (!template) notFound();
  const initialProject: EditorProjectPayload = {
    id: '',
    title: `${template.name} · locked preview`,
    templateSlug: template.slug,
    templateVersion: template.version,
    content: template.demoContent,
    settings: getDefaultEditorSettings(template),
    status: 'draft',
    accessExpiresAt: null,
    updatedAt: '',
    canEdit: false,
  };
  return <div className="public-studio-page"><EditorStudio initialProject={initialProject} template={toClientTemplate(template)} locked /></div>;
}
