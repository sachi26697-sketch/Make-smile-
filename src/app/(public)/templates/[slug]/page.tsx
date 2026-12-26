import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ButtonLink } from '@/components/ui/button-link';
import { Icon } from '@/components/ui/icon';
import { getPublicTemplateBySlug } from '@/server/template-catalog';

export const dynamic = 'force-dynamic';
type TemplatePageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: TemplatePageProps): Promise<Metadata> {
  const { slug } = await params;
  const template = await getPublicTemplateBySlug(slug);
  if (!template) return { title: 'Template not found' };
  return {
    title: template.name,
    description: template.description,
    ...(process.env.NEXT_PUBLIC_APP_URL ? {
      openGraph: { title: template.name, description: template.description, images: [{ url: template.previewImagePath, alt: template.previewImageAlt }] },
    } : {}),
  };
}

export default async function TemplatePage({ params }: TemplatePageProps) {
  const { slug } = await params;
  const template = await getPublicTemplateBySlug(slug);
  if (!template) notFound();
  const result = template.contentSchema.safeParse(template.demoContent);
  if (!result.success) notFound();
  const categoryLabel = template.categoryLabel ?? template.category;

  return <div className="template-detail-page">
    <div className="site-container template-detail-nav"><Link href="/templates" className="back-link"><Icon name="arrow-right" /> Back to the marketplace</Link><span>Template v{template.version} · {categoryLabel}</span></div>
    <section className="site-container template-detail-hero">
      <div className="template-detail-image"><Image src={template.previewImagePath} alt={template.previewImageAlt} fill priority sizes="(max-width: 900px) 100vw, 52vw" /><span className="template-detail-image-label"><Icon name="play" /> Interactive preview</span></div>
      <div className="template-detail-copy">
        <p className="eyebrow">{categoryLabel} · Original template</p><h1>{template.name}</h1><p className="template-detail-description">{template.description}</p>
        <div className="template-detail-actions"><ButtonLink href={template.previewRoute} size="lg" icon="play">Try the demo</ButtonLink><ButtonLink href={`/studio?template=${encodeURIComponent(template.slug)}`} variant="secondary" size="lg" icon="palette">Preview the editor</ButtonLink><ButtonLink href={`/pricing?template=${encodeURIComponent(template.slug)}`} variant="secondary" size="lg" icon="lock">Editing plans</ButtonLink></div>
        <ul className="template-detail-assurances"><li><Icon name="shield" /> Anonymous, read-only demo</li><li><Icon name="heart" /> Fictional sample content</li><li><Icon name="check" /> Mobile and reduced-motion ready</li></ul>
        <div className="template-theme-note"><span style={{ background: template.accent }} /><span>{template.theme.label} theme · version {template.version}</span></div>
      </div>
    </section>
    <section className="site-container template-detail-info"><div><p className="eyebrow">Made to be personal later</p><h2>What can be made yours</h2><p>The shared visual editor exposes these fields in a private draft. Open the locked studio to preview the tools, or choose editing access to customize and save your own project. This page itself does not save or publish anything.</p></div><ul className="template-field-list">{template.editableFields.map((field) => <li key={field.key}><span>{field.label}</span><small>{field.type === 'textarea' ? 'Long-form text' : 'Short text'} · up to {field.maxLength} characters</small></li>)}</ul></section>
    <section className="site-container template-detail-interaction"><div><p className="eyebrow">Interaction preview</p><h2>{template.interaction}</h2><p>Open the complete fictional demo to try the design, controls, and responsive layout. Nothing is sent, saved, or published.</p></div><ButtonLink href={template.demoRoute} variant="secondary" icon="arrow-right">Open complete demo</ButtonLink></section>
  </div>;
}
