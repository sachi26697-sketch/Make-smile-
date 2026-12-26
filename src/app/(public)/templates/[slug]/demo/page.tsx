import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { TemplateDemo } from '@/components/templates/template-demo';
import { Icon } from '@/components/ui/icon';
import { getPublicTemplateBySlug } from '@/server/template-catalog';
import { toClientTemplate } from '@/lib/templates/client';

export const dynamic = 'force-dynamic';
type DemoPageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: DemoPageProps): Promise<Metadata> {
  const { slug } = await params;
  const template = await getPublicTemplateBySlug(slug);
  if (!template) return { title: 'Template not found' };
  return {
    title: `${template.name} — Interactive demo`, description: template.description,
    alternates: { canonical: `/templates/${template.slug}` }, robots: { index: false, follow: true },
  };
}

export default async function TemplateDemoPage({ params }: DemoPageProps) {
  const { slug } = await params;
  const template = await getPublicTemplateBySlug(slug);
  if (!template) notFound();
  const result = template.contentSchema.safeParse(template.demoContent);
  if (!result.success) notFound();

  return <div className="demo-page">
    <div className="site-container demo-page-heading"><div className="demo-back-links"><Link href="/templates" className="back-link"><Icon name="arrow-right" /> Back to the marketplace</Link><Link href={`/templates/${template.slug}`} className="text-link">Template details <Icon name="arrow-right" /></Link></div><div className="demo-heading-row"><div><p className="eyebrow">Interactive demo · fictional sample content</p><h1>{template.name}</h1><p>{template.description}</p></div><span className="demo-badge"><span /> Read-only · no sign-up</span></div></div>
    <div className="site-container demo-stage"><TemplateDemo template={toClientTemplate(template)} templateId={template.id} version={template.version} content={result.data} accent={template.accent} /></div>
    <div className="site-container demo-footnote"><Icon name="shield" /><p>This is a fictional, read-only sample. Interactions stay in your browser tab; no message, vote, payment, edit, or publication is sent or saved.</p><Link href="/templates" className="text-link">Return to marketplace <Icon name="arrow-right" /></Link></div>
  </div>;
}
