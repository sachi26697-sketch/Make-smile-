import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { TemplateDemo } from '@/components/templates/template-demo';
import { toClientTemplate } from '@/lib/templates/client';
import { Icon } from '@/components/ui/icon';
import { canonicalPublicationUrl, publicationPath } from '@/lib/publishing';
import { getPublicSite } from '@/server/public-site';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  try {
    const site = await getPublicSite(slug);
    if (!site) return { title: 'Shared memory unavailable', robots: { index: false, follow: false } };
    const canonical = canonicalPublicationUrl(site.slug) ?? publicationPath(site.slug);
    const description = site.template.shortDescription;
    return {
      title: site.title,
      description,
      alternates: { canonical },
      robots: { index: true, follow: true },
      openGraph: {
        title: site.title,
        description,
        url: canonical,
        type: 'website',
        images: [{ url: site.template.previewImagePath, alt: site.template.previewImageAlt }],
      },
      twitter: {
        card: 'summary_large_image',
        title: site.title,
        description,
        images: [site.template.previewImagePath],
      },
    };
  } catch {
    // The page/proxy remains responsible for the real 404/410/503 status.
    return { title: 'Shared memory unavailable', robots: { index: false, follow: false } };
  }
}

export default async function PublicSitePage({ params }: PageProps) {
  const { slug } = await params;
  const site = await getPublicSite(slug);
  if (!site) notFound();
  return (
    <div className="public-memory-page">
      <div className="site-container public-memory-heading">
        <p className="eyebrow">A memory shared with MAKE SMILE</p>
        <h1>{site.title}</h1>
        <p><Icon name="clock" /> This public page is available only while the owner’s editing access is active.</p>
      </div>
      <div className="site-container public-memory-stage">
        <TemplateDemo
          template={toClientTemplate(site.template)}
          templateId={site.template.id}
          version={site.template.version}
          content={site.content}
          accent={site.settings.accent}
          settings={site.settings}
          publicSlug={site.slug}
        />
      </div>
      <div className="site-container public-memory-footnote"><Icon name="shield" /><p>This is a read-only published snapshot. It is disabled when access expires or the project is deleted.</p></div>
    </div>
  );
}
