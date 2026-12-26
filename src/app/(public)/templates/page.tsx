import type { Metadata } from 'next';
import Link from 'next/link';
import { MarketplaceExplorer } from '@/components/marketplace/marketplace-explorer';
import { Icon } from '@/components/ui/icon';
import { templateSortOptions, type TemplateSort } from '@/lib/templates/marketplace';
import { getPublicTemplateCatalog } from '@/server/template-catalog';

export const metadata: Metadata = {
  title: 'Interactive template marketplace',
  description: 'Explore original interactive templates for birthdays, proposals, love letters, friendships, celebrations, games, and special surprises.',
};

export const dynamic = 'force-dynamic';

type TemplatesPageProps = {
  searchParams: Promise<{ q?: string; category?: string; sort?: string }>;
};

export default async function TemplatesPage({ searchParams }: TemplatesPageProps) {
  const params = await searchParams;
  const requestedSort = params.sort as TemplateSort;
  const sort = templateSortOptions.includes(requestedSort) ? requestedSort : 'featured';
  const { templates, categories } = await getPublicTemplateCatalog();
  const category = categories.some((item) => item.id === params.category) ? params.category! : 'all';

  return (
    <div className="marketplace-page">
      <section className="marketplace-hero">
        <div className="site-container marketplace-hero-layout">
          <div>
            <p className="eyebrow"><span className="eyebrow-line" />The interactive template marketplace</p>
            <h1>Find the feeling.<br /><em>Make it yours.</em></h1>
            <p>Original experiences for big questions, little joys, and every kind of celebration. Try a complete demo before you imagine the personal touch.</p>
            <Link href="#template-results" className="button button-primary button-lg">Explore all templates <Icon name="arrow-right" /></Link>
          </div>
          <div className="marketplace-hero-note">
            <span className="marketplace-hero-note-icon"><Icon name="sparkles" /></span>
            <p className="handwritten">No account needed.</p>
            <strong>{templates.length} experiences · {categories.length} occasions</strong>
            <span>Every demo uses fictional sample content and stays read-only.</span>
          </div>
        </div>
      </section>
      <MarketplaceExplorer templates={templates} categories={categories} initialQuery={params.q ?? ''} initialCategory={category} initialSort={sort} />
    </div>
  );
}
