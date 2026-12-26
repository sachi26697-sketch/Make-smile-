import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ButtonLink } from '@/components/ui/button-link';
import { SharePanel } from '@/components/publishing/share-panel';
import { canonicalPublicationUrl, publicationPath } from '@/lib/publishing';
import { getPublicSite } from '@/server/public-site';
import { generateQrDataUrls } from '@/server/qr';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  try {
    const site = await getPublicSite(slug);
    if (!site) return { title: 'Shared memory unavailable', robots: { index: false, follow: false } };
    return {
      title: `Share ${site.title}`,
      description: site.template.shortDescription,
      robots: { index: false, follow: false },
      openGraph: { title: `Share ${site.title}`, description: site.template.shortDescription, type: 'website' },
    };
  } catch {
    return { title: 'Shared memory unavailable', robots: { index: false, follow: false } };
  }
}

export default async function PublicSharePage({ params }: PageProps) {
  const { slug } = await params;
  const site = await getPublicSite(slug);
  if (!site) notFound();
  const publicUrl = canonicalPublicationUrl(slug);
  const qr = publicUrl ? await generateQrDataUrls(publicUrl) : null;
  return <div className="dashboard-page public-share-page"><div className="site-container share-page-container"><SharePanel title={site.title} publicUrl={publicUrl} publicPath={publicationPath(slug)} qrPng={qr?.png ?? null} qrSvg={qr?.svg ?? null} slug={slug}><ButtonLink href={publicationPath(slug)} variant="secondary" size="sm" icon="external">Open published website</ButtonLink></SharePanel></div></div>;
}
