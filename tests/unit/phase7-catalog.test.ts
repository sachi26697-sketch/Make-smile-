import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ createSupabaseServerClient: vi.fn(), from: vi.fn() }));
vi.mock('@/server/supabase/server', () => ({ createSupabaseServerClient: mocks.createSupabaseServerClient }));

import { getPublicTemplateBySlug, getPublicTemplateCatalog } from '@/server/template-catalog';
import { hydrateTemplate, toClientTemplate } from '@/lib/templates/client';
import { getTemplateBySlug } from '@/lib/templates/registry';

const templateId = '30000000-0000-4000-8000-000000000001';
const versionId = '40000000-0000-4000-8000-000000000001';
const categoryId = '50000000-0000-4000-8000-000000000001';
const templateRow = {
  id: templateId, category_id: categoryId, slug: 'custom-moment', name: 'A custom moment', description: 'A database-backed custom template.',
  short_description: 'Custom short description', thumbnail_path: '/images/template-placeholder.svg', preview_image_alt: 'Custom preview',
  status: 'published', featured: true, added_order: 4, popularity_rank: 4, interaction: 'Open the custom note', metadata_source: 'database', current_version_id: versionId,
  category: { id: categoryId, slug: 'custom', name: 'Custom category', is_active: true },
};
const versionRow = {
  id: versionId, template_id: templateId, version_number: 3, status: 'published', renderer_key: 'generic',
  configuration: { theme: 'blush', layout: 'card', accent: '#a43f58' }, demo_content: { recipient: 'Asha', message: 'A real database message' },
};
const schemaRow = {
  id: '60000000-0000-4000-8000-000000000001', template_version_id: versionId,
  content_schema: { type: 'object' },
  editable_fields: [
    { key: 'recipient', label: 'Recipient', type: 'text', required: true, maxLength: 60 },
    { key: 'message', label: 'Message', type: 'textarea', required: true, maxLength: 280 },
  ],
  customization_schema: { allowedFonts: ['display'], allowedColors: ['#a43f58'], allowedMedia: ['image/png'], allowedLayouts: ['card'] },
};
const categoryRow = { id: categoryId, slug: 'custom', name: 'Custom category', sort_order: 1, is_active: true };

function query(result: { data?: unknown[]; error?: unknown }) {
  const chain: any = {};
  for (const method of ['eq', 'in', 'order', 'select']) chain[method] = vi.fn(() => chain);
  chain.then = (onfulfilled: unknown, onrejected: unknown) => Promise.resolve({ data: result.data ?? [], error: result.error ?? null }).then(onfulfilled as never, onrejected as never);
  return chain;
}

function useResults(results: Record<string, { data?: unknown[]; error?: unknown }>) {
  mocks.from.mockImplementation((table: string) => ({ select: vi.fn(() => query(results[table] ?? { data: [], error: null })) }));
  mocks.createSupabaseServerClient.mockResolvedValue({ from: mocks.from });
}

beforeEach(() => {
  vi.clearAllMocks();
  useResults({ templates: { data: [templateRow] }, template_versions: { data: [versionRow] }, template_schemas: { data: [schemaRow] }, categories: { data: [categoryRow] } });
});

describe('Phase 7 database-backed public catalog', () => {
  it('maps real template, category, version, schema, and demo records', async () => {
    const catalog = await getPublicTemplateCatalog();
    expect(catalog.source).toBe('database');
    expect(catalog.templates).toHaveLength(1);
    expect(catalog.templates[0]).toMatchObject({ slug: 'custom-moment', categoryLabel: 'Custom category', version: 3, featured: true, previewRoute: '/templates/custom-moment/demo' });
    expect(catalog.categories).toEqual([{ id: 'custom', label: 'Custom category', icon: 'sparkles' }]);
  });

  it('hydrates plain client data into a validating template definition', async () => {
    const template = await getPublicTemplateBySlug('custom-moment');
    expect(template).not.toBeNull();
    expect(template!.contentSchema.safeParse(template!.demoContent).success).toBe(true);
    const plain = toClientTemplate(template!);
    expect(plain).not.toHaveProperty('contentSchema');
    expect(plain).not.toHaveProperty('configSchema');
    expect(hydrateTemplate(plain).contentSchema.safeParse(plain.demoContent).success).toBe(true);
  });

  it('loads the exact published version used by an existing project or snapshot', async () => {
    const olderVersion = { ...versionRow, id: '40000000-0000-4000-8000-000000000002', version_number: 1, demo_content: { recipient: 'Older recipient', message: 'Original snapshot' } };
    const olderSchema = { ...schemaRow, id: '60000000-0000-4000-8000-000000000002', template_version_id: olderVersion.id };
    useResults({ templates: { data: [templateRow] }, template_versions: { data: [olderVersion, versionRow] }, template_schemas: { data: [olderSchema, schemaRow] }, categories: { data: [categoryRow] } });
    const template = await getPublicTemplateBySlug('custom-moment', 1);
    expect(template).toMatchObject({ version: 1, demoContent: { recipient: 'Older recipient', message: 'Original snapshot' } });
  });

  it('preserves safe internal routes and falls back from external route values', async () => {
    useResults({ templates: { data: [{ ...templateRow, preview_route: '/templates/custom-moment', demo_route: '/templates/custom-moment/demo' }] }, template_versions: { data: [versionRow] }, template_schemas: { data: [schemaRow] }, categories: { data: [categoryRow] } });
    const template = await getPublicTemplateBySlug('custom-moment');
    expect(template).toMatchObject({ previewRoute: '/templates/custom-moment', demoRoute: '/templates/custom-moment/demo' });
    useResults({ templates: { data: [{ ...templateRow, preview_route: 'https://attacker.example/demo', demo_route: 'https://attacker.example/demo' }] }, template_versions: { data: [versionRow] }, template_schemas: { data: [schemaRow] }, categories: { data: [categoryRow] } });
    const fallback = await getPublicTemplateBySlug('custom-moment');
    expect(fallback).toMatchObject({ previewRoute: '/templates/custom-moment/demo', demoRoute: '/templates/custom-moment/demo' });
  });

  it('inherits the legacy renderer when an existing version has no explicit key', async () => {
    const legacy = getTemplateBySlug('birthday-bloom')!;
    const databaseId = '30000000-0000-4000-8000-000000000099';
    const row = { ...templateRow, id: databaseId, slug: legacy.slug, current_version_id: versionId, metadata_source: 'legacy' };
    const currentVersion = { ...versionRow, template_id: databaseId, version_number: legacy.version, renderer_key: null, configuration: legacy.config, demo_content: legacy.demoContent };
    const currentSchema = { ...schemaRow, template_version_id: versionId, editable_fields: legacy.editableFields, customization_schema: legacy.customizationSettings };
    useResults({ templates: { data: [row] }, template_versions: { data: [currentVersion] }, template_schemas: { data: [currentSchema] }, categories: { data: [categoryRow] } });
    const result = await getPublicTemplateBySlug(legacy.slug, legacy.version);
    expect(result?.rendererKey).toBe(legacy.id);
  });

  it.each([null, ''])('drops template rows with an empty ID (%s) before IN queries', async (id) => {
    useResults({ templates: { data: [{ ...templateRow, id }] }, template_versions: { data: [versionRow] }, template_schemas: { data: [schemaRow] }, categories: { data: [categoryRow] } });
    const catalog = await getPublicTemplateCatalog();
    expect(catalog.templates).toEqual([]);
    expect(mocks.from).not.toHaveBeenCalledWith('template_versions');
    expect(mocks.from).not.toHaveBeenCalledWith('template_schemas');
  });

  it('rejects empty slugs and invalid version pointers before querying', async () => {
    await expect(getPublicTemplateBySlug('')).resolves.toBeNull();
    await expect(getPublicTemplateBySlug('custom-moment', 0)).resolves.toBeNull();
    await expect(getPublicTemplateBySlug('custom-moment', Number.NaN)).resolves.toBeNull();
    expect(mocks.createSupabaseServerClient).not.toHaveBeenCalled();
  });

  it('does not fall back to a different static version for an exact-version miss', async () => {
    mocks.createSupabaseServerClient.mockRejectedValueOnce(new Error('provider unavailable'));
    await expect(getPublicTemplateBySlug('birthday-bloom', 999)).resolves.toBeNull();
  });

  it.each(['', 'missing-version'])('rejects an invalid current-version pointer: %s', async (pointer) => {
    useResults({ templates: { data: [{ ...templateRow, current_version_id: pointer }] }, template_versions: { data: [versionRow] }, template_schemas: { data: [schemaRow] }, categories: { data: [categoryRow] } });
    await expect(getPublicTemplateBySlug('custom-moment')).resolves.toBeNull();
  });

  it('rejects a current-version pointer owned by another template', async () => {
    useResults({ templates: { data: [templateRow] }, template_versions: { data: [{ ...versionRow, template_id: '30000000-0000-4000-8000-000000000999' }] }, template_schemas: { data: [schemaRow] }, categories: { data: [categoryRow] } });
    await expect(getPublicTemplateBySlug('custom-moment')).resolves.toBeNull();
  });

  it('does not map an archived version even if a REST mock returns it', async () => {
    useResults({
      templates: { data: [templateRow] },
      template_versions: { data: [{ ...versionRow, status: 'archived' }] },
      template_schemas: { data: [schemaRow] },
      categories: { data: [categoryRow] },
    });
    await expect(getPublicTemplateBySlug('custom-moment', 3)).resolves.toBeNull();
  });

  it('omits published templates whose category is not active', async () => {
    useResults({ templates: { data: [templateRow] }, template_versions: { data: [versionRow] }, template_schemas: { data: [schemaRow] }, categories: { data: [] } });
    const catalog = await getPublicTemplateCatalog();
    expect(catalog.templates).toEqual([]);
  });

  it('keeps a successfully empty database catalog empty instead of restoring static templates', async () => {
    useResults({ templates: { data: [] }, categories: { data: [] } });
    const catalog = await getPublicTemplateCatalog();
    expect(catalog.source).toBe('database');
    expect(catalog.templates).toEqual([]);
  });

  it('falls back to the static registry when the catalog client throws', async () => {
    mocks.createSupabaseServerClient.mockRejectedValueOnce(new Error('provider unavailable'));
    const catalog = await getPublicTemplateCatalog();
    expect(catalog.source).toBe('static');
    expect(catalog.templates.length).toBeGreaterThan(0);
  });

  it('uses the explicit legacy fallback when the old schema cannot serve the query', async () => {
    useResults({ templates: { error: { code: 'PGRST204', message: 'missing Phase 7 column' } } });
    const catalog = await getPublicTemplateCatalog();
    expect(catalog.source).toBe('static');
    expect(catalog.templates.length).toBeGreaterThan(0);
    await expect(getPublicTemplateBySlug('birthday-bloom')).resolves.toMatchObject({ slug: 'birthday-bloom' });
  });
});
