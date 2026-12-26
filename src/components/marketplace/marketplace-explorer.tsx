'use client';

import { useMemo, useState } from 'react';
import { TemplateCard } from '@/components/home/template-card';
import { Icon, type IconName } from '@/components/ui/icon';
import { filterTemplates, paginateTemplates, type TemplateSort } from '@/lib/templates/marketplace';
import { templateCategories, type TemplateCategoryOption, type TemplateSummary } from '@/lib/templates/types';

const sortLabels: Record<TemplateSort, string> = {
  featured: 'Featured first',
  recent: 'Recently added',
  popular: 'Popular picks',
  name: 'Name A–Z',
};

const pageSize = 6;

export function MarketplaceExplorer({ templates, categories = templateCategories, initialQuery = '', initialCategory = 'all', initialSort = 'featured' }: {
  templates: TemplateSummary[];
  categories?: readonly TemplateCategoryOption[];
  initialQuery?: string;
  initialCategory?: string;
  initialSort?: TemplateSort;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState(initialCategory);
  const [sort, setSort] = useState<TemplateSort>(initialSort);
  const [currentPage, setCurrentPage] = useState(1);

  const filtered = useMemo(() => filterTemplates(templates, { query, category, sort }), [query, category, sort, templates]);
  const result = useMemo(() => paginateTemplates(filtered, currentPage, pageSize), [filtered, currentPage]);
  const activeCategory = categories.find((item) => item.id === category);
  const hasFilters = query.trim().length > 0 || category !== 'all';

  function changeQuery(value: string) {
    setQuery(value);
    setCurrentPage(1);
  }

  function chooseCategory(value: string) {
    setCategory(value);
    setCurrentPage(1);
  }

  function chooseSort(value: TemplateSort) {
    setSort(value);
    setCurrentPage(1);
  }

  function clearFilters() {
    setQuery('');
    setCategory('all');
    setCurrentPage(1);
  }

  return (
    <section id="template-results" className="marketplace-results" aria-labelledby="marketplace-results-title">
      <div className="site-container">
        <div className="marketplace-results-heading">
          <div><p className="eyebrow">The template edit</p><h2 id="marketplace-results-title">Find your next little moment.</h2></div>
          <p>Search the collection, follow a feeling, or let a curated collection lead the way.</p>
        </div>

        <div className="marketplace-toolbar">
          <label className="marketplace-search">
            <span>Search templates</span>
            <span className="marketplace-search-input"><Icon name="search" /><input type="search" value={query} onChange={(event) => changeQuery(event.target.value)} placeholder="Try “love”, “birthday”, or “game”" /></span>
          </label>
          <label className="marketplace-sort">
            <span>Sort by</span>
            <select value={sort} onChange={(event) => chooseSort(event.target.value as TemplateSort)}>
              {Object.entries(sortLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>

        <div className="marketplace-category-scroll" aria-label="Filter by category">
          <button type="button" className={`marketplace-category ${category === 'all' ? 'selected' : ''}`} aria-pressed={category === 'all'} onClick={() => chooseCategory('all')}>All moments <span>{templates.length}</span></button>
          {categories.map((item) => {
            const count = templates.filter((template) => template.category === item.id).length;
            return <button type="button" key={item.id} className={`marketplace-category ${category === item.id ? 'selected' : ''}`} aria-pressed={category === item.id} onClick={() => chooseCategory(item.id)}><Icon name={item.icon as IconName} />{item.label}<span>{count}</span></button>;
          })}
        </div>

        <div className="marketplace-collections" aria-label="Curated collections">
          <span>Curated collections</span>
          <button type="button" className={sort === 'featured' ? 'active' : ''} aria-pressed={sort === 'featured'} onClick={() => chooseSort('featured')}><Icon name="star" />Featured</button>
          <button type="button" className={sort === 'recent' ? 'active' : ''} aria-pressed={sort === 'recent'} onClick={() => chooseSort('recent')}><Icon name="clock" />Recently added</button>
          <button type="button" className={sort === 'popular' ? 'active' : ''} aria-pressed={sort === 'popular'} onClick={() => chooseSort('popular')}><Icon name="heart" />Popular picks</button>
        </div>

        <div className="gallery-status marketplace-status" aria-live="polite">
          <span>{activeCategory ? <>Showing <strong>{activeCategory.label}</strong></> : query ? <>Results for <strong>“{query}”</strong></> : 'All occasions'}</span>
          <span>{result.total} {result.total === 1 ? 'experience' : 'experiences'}{result.pageCount > 1 ? ` · page ${result.page} of ${result.pageCount}` : ''}</span>
        </div>

        {result.items.length > 0 ? (
          <div className="template-grid marketplace-grid" key={`${category}-${sort}-${result.page}`}>
            {result.items.map((template, index) => <TemplateCard key={template.id} template={template} index={index} />)}
          </div>
        ) : (
          <div className="empty-gallery marketplace-empty">
            <span><Icon name="search" /></span>
            <h3>No templates found for that feeling.</h3>
            <p>Try a different word or category. The whole collection is only a clear filter away.</p>
            <button type="button" className="button button-secondary" onClick={clearFilters}>Clear filters <Icon name="arrow-right" /></button>
          </div>
        )}

        {result.pageCount > 1 ? (
          <nav className="marketplace-pagination" aria-label="Template pages">
            <button type="button" className="button button-secondary button-sm" disabled={result.page === 1} onClick={() => setCurrentPage((value) => Math.max(1, value - 1))}>Previous</button>
            <div>{Array.from({ length: result.pageCount }, (_, index) => index + 1).map((number) => <button type="button" key={number} className={number === result.page ? 'active' : ''} aria-label={`Page ${number}`} aria-current={number === result.page ? 'page' : undefined} onClick={() => setCurrentPage(number)}>{number}</button>)}</div>
            <button type="button" className="button button-secondary button-sm" disabled={result.page === result.pageCount} onClick={() => setCurrentPage((value) => Math.min(result.pageCount, value + 1))}>Next</button>
          </nav>
        ) : null}

        {hasFilters ? <button type="button" className="marketplace-clear" onClick={clearFilters}>Clear search and category filters</button> : null}
      </div>
    </section>
  );
}
