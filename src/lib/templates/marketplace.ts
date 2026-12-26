import type { TemplateSummary } from './types';

export const templateSortOptions = ['featured', 'recent', 'popular', 'name'] as const;
export type TemplateSort = (typeof templateSortOptions)[number];

export type TemplateFilter = {
  query?: string;
  category?: string;
  sort?: TemplateSort;
};

export type TemplatePage = {
  items: TemplateSummary[];
  page: number;
  pageSize: number;
  pageCount: number;
  total: number;
};

/**
 * Pure catalog rules keep browser interactions and future API pagination consistent.
 * Popularity is a curated registry rank; it is not presented as a usage count.
 */
export function filterTemplates(templates: TemplateSummary[], filter: TemplateFilter = {}): TemplateSummary[] {
  const query = filter.query?.trim().toLocaleLowerCase() ?? '';
  const category = filter.category ?? 'all';
  const sort = filter.sort ?? 'featured';

  const filtered = templates.filter((template) => {
    const matchesCategory = category === 'all' || template.category === category;
    const searchable = [template.name, template.description, template.shortDescription, template.categoryLabel, template.interaction]
      .join(' ')
      .toLocaleLowerCase();
    return matchesCategory && (!query || searchable.includes(query));
  });

  return [...filtered].sort((a, b) => {
    if (sort === 'recent') return b.addedOrder - a.addedOrder || a.name.localeCompare(b.name);
    if (sort === 'popular') return a.popularityRank - b.popularityRank || a.name.localeCompare(b.name);
    if (sort === 'name') return a.name.localeCompare(b.name);
    return Number(b.featured) - Number(a.featured) || a.popularityRank - b.popularityRank || a.name.localeCompare(b.name);
  });
}

export function paginateTemplates(items: TemplateSummary[], requestedPage = 1, pageSize = 6): TemplatePage {
  const safePageSize = Math.max(1, Math.floor(pageSize));
  const pageCount = Math.max(1, Math.ceil(items.length / safePageSize));
  const page = Math.min(pageCount, Math.max(1, Math.floor(requestedPage) || 1));
  const start = (page - 1) * safePageSize;
  return {
    items: items.slice(start, start + safePageSize),
    page,
    pageSize: safePageSize,
    pageCount,
    total: items.length,
  };
}
