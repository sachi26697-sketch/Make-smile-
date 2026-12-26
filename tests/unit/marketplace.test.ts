import { describe, expect, it } from 'vitest';
import { filterTemplates, paginateTemplates } from '@/lib/templates/marketplace';
import { getTemplateSummaries } from '@/lib/templates/registry';

const templates = getTemplateSummaries();

describe('marketplace catalog rules', () => {
  it('searches names, descriptions, categories, and interaction labels case-insensitively', () => {
    expect(filterTemplates(templates, { query: 'BIRTHDAY' }).map((template) => template.slug)).toContain('birthday-bloom');
    expect(filterTemplates(templates, { query: 'matching game' }).map((template) => template.slug)).toContain('memory-game');
    expect(filterTemplates(templates, { query: 'forgiveness' })).toHaveLength(1);
    expect(filterTemplates(templates, { query: 'no such feeling' })).toHaveLength(0);
  });

  it('combines category filters with search and supports every category', () => {
    expect(filterTemplates(templates, { category: 'games' }).map((template) => template.slug)).toEqual(['memory-game']);
    expect(filterTemplates(templates, { category: 'games', query: 'birthday' })).toHaveLength(0);
    expect(filterTemplates(templates, { category: 'valentines' })[0]?.slug).toBe('valentines-heartbeat');
  });

  it('sorts featured, recently added, popular, and alphabetical collections deterministically', () => {
    const featured = filterTemplates(templates, { sort: 'featured' });
    expect(featured[0]?.featured).toBe(true);
    expect(featured.findIndex((template) => !template.featured)).toBeGreaterThan(featured.findLastIndex((template) => template.featured));

    const recent = filterTemplates(templates, { sort: 'recent' });
    expect(recent[0]?.slug).toBe('surprise-ribbons');
    expect(recent.at(-1)?.slug).toBe('birthday-bloom');

    const popular = filterTemplates(templates, { sort: 'popular' });
    expect(popular[0]?.slug).toBe('proposal-letter');
    expect(popular.map((template) => template.popularityRank)).toEqual([...popular.map((template) => template.popularityRank)].sort((a, b) => a - b));

    const alphabetical = filterTemplates(templates, { sort: 'name' });
    expect(alphabetical.map((template) => template.name)).toEqual([...alphabetical.map((template) => template.name)].sort((a, b) => a.localeCompare(b)));
  });

  it('paginates six cards at a time and clamps out-of-range pages', () => {
    const first = paginateTemplates(templates, 1, 6);
    const second = paginateTemplates(templates, 2, 6);
    const third = paginateTemplates(templates, 3, 6);
    expect(first.items).toHaveLength(6);
    expect(second.items).toHaveLength(6);
    expect(third.items).toHaveLength(1);
    expect(first.pageCount).toBe(3);
    expect(first.total).toBe(13);
    expect(paginateTemplates(templates, 99, 6).page).toBe(3);
    expect(paginateTemplates(templates, 0, 6).page).toBe(1);
    expect(paginateTemplates([], 1, 6).pageCount).toBe(1);
  });
});
