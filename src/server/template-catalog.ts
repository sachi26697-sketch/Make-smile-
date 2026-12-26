import { z } from 'zod';
import {
  getTemplateBySlug as getStaticTemplateBySlug,
  getTemplateSummaries as getStaticTemplateSummaries,
  templates as staticTemplates,
} from '@/lib/templates/registry';
import {
  templateCategories,
  templateConfigSchema,
  templateLayouts,
  type DemoContent,
  type EditableField,
  type TemplateDefinition,
  type TemplateSummary,
  type TemplateTheme,
} from '@/lib/templates/types';
import { createSupabaseServerClient } from '@/server/supabase/server';
import { isTemplatePreviewPath, templatePlaceholder, templatePreviewUrl } from '@/lib/templates/preview';

type Client = NonNullable<Awaited<ReturnType<typeof createSupabaseServerClient>>>;
type Row = Record<string, unknown>;
export type PublicTemplateCategory = { id: string; label: string; icon: string };
export type PublicTemplateCatalog = { templates: TemplateSummary[]; categories: PublicTemplateCategory[]; source: 'database' | 'static' };

const editableFieldSchema = z.object({
  key: z.string().regex(/^[a-zA-Z][a-zA-Z0-9]*$/),
  label: z.string().trim().min(1).max(80),
  type: z.enum(['text', 'textarea']),
  required: z.boolean(),
  maxLength: z.number().int().min(1).max(5000),
}).strict();

const defaultFields: EditableField[] = [
  { key: 'recipient', label: 'Recipient', type: 'text', required: true, maxLength: 60 },
  { key: 'message', label: 'Message', type: 'textarea', required: true, maxLength: 280 },
];
const defaultCustomization = {
  allowedFonts: ['display', 'hand'], allowedColors: ['#a43f58', '#f2b84b'],
  allowedMedia: ['image/jpeg', 'image/png', 'image/webp'], allowedLayouts: [...templateLayouts],
};

function stringValue(value: unknown, fallback = '') { return typeof value === 'string' && value ? value : fallback; }
function numberValue(value: unknown, fallback = 0) { return typeof value === 'number' && Number.isFinite(value) ? value : fallback; }
function booleanValue(value: unknown, fallback = false) { return typeof value === 'boolean' ? value : fallback; }
function objectValue(value: unknown): Row | null { return value && typeof value === 'object' && !Array.isArray(value) ? value as Row : null; }
function arrayValue(value: unknown): unknown[] { return Array.isArray(value) ? value : []; }
function relation(value: unknown): Row | null { return objectValue(Array.isArray(value) ? value[0] : value); }
function nonEmptyString(value: unknown): value is string { return typeof value === 'string' && value.length > 0; }

function parseFields(value: unknown): EditableField[] | null {
  const result = z.array(editableFieldSchema).safeParse(value);
  return result.success && result.data.length > 0 ? result.data : null;
}

function contentSchemaFor(fields: EditableField[]): TemplateDefinition['contentSchema'] {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const field of fields) {
    const schema = z.string().trim().max(field.maxLength);
    shape[field.key] = field.required ? schema.min(1) : schema.default('');
  }
  return z.object(shape).strict() as unknown as TemplateDefinition['contentSchema'];
}

function themeFor(configuration: Row, staticTemplate: TemplateDefinition | undefined, fields: EditableField[]): TemplateTheme {
  if (staticTemplate && staticTemplate.config.theme === configuration.theme) return staticTemplate.theme;
  const allowedFonts = arrayValue(objectValue(configuration.customization)?.allowedFonts).map(String);
  const font = allowedFonts.find((value) => value === 'display' || value === 'editorial' || value === 'hand') ?? 'display';
  return {
    id: stringValue(configuration.theme, 'custom'), label: stringValue(configuration.theme, 'Custom theme').replaceAll('-', ' '),
    background: '#fff9f2', surface: '#fffdf9', text: '#28232d', font,
  };
}

function safeRoute(value: unknown, fallback: string, demo = false) {
  const path = stringValue(value, fallback);
  const pattern = demo
    ? /^\/templates\/[a-z0-9]+(?:-[a-z0-9]+)*\/demo$/
    : /^\/templates\/[a-z0-9]+(?:-[a-z0-9]+)*(?:\/demo)?$/;
  return pattern.test(path) ? path : fallback;
}

function previewPath(value: unknown, staticTemplate: TemplateDefinition | undefined) {
  const fallback = staticTemplate?.previewImagePath ?? templatePlaceholder;
  const path = stringValue(value, fallback);
  if (!isTemplatePreviewPath(path)) return fallback;
  const resolved = templatePreviewUrl(path);
  // If Storage is not configured, retain the known local legacy image rather
  // than returning a relative path that the browser cannot resolve.
  return resolved === templatePlaceholder && path !== templatePlaceholder ? fallback : resolved;
}

function mapDefinition(
  row: Row,
  versions: Row[],
  schemas: Row[],
  categories: Row[],
  requestedVersion?: number,
): TemplateDefinition | null {
  const staticTemplate = staticTemplates.find((template) => template.slug === row.slug);
  const category = relation(row.category) ?? categories.find((item) => item.id === row.category_id) ?? null;
  const currentVersion = requestedVersion !== undefined
    ? versions.find((version) => version.template_id === row.id && numberValue(version.version_number) === requestedVersion)
    : row.current_version_id === null || row.current_version_id === undefined
      ? versions.filter((version) => version.template_id === row.id).sort((a, b) => numberValue(b.version_number) - numberValue(a.version_number))[0]
      : versions.find((version) => version.id === row.current_version_id && version.template_id === row.id);
  if (!currentVersion || currentVersion.status !== 'published') return null;
  const schema = schemas.find((item) => item.template_version_id === currentVersion.id) ?? null;
  const configuration = objectValue(currentVersion.configuration) ?? staticTemplate?.config ?? { theme: 'blush', layout: 'card', accent: '#a43f58' };
  const parsedConfig = templateConfigSchema.safeParse(configuration);
  const config = parsedConfig.success ? parsedConfig.data : staticTemplate?.config ?? { theme: 'blush', layout: 'card' as const, accent: '#a43f58' };
  const fields = parseFields(schema?.editable_fields) ?? staticTemplate?.editableFields ?? defaultFields;
  const custom = objectValue(schema?.customization_schema) ?? {};
  const staticCustom = staticTemplate?.customizationSettings;
  const customizationSettings = {
    allowedFonts: arrayValue(custom.allowedFonts).map(String).length ? arrayValue(custom.allowedFonts).map(String) : staticCustom?.allowedFonts ?? defaultCustomization.allowedFonts,
    allowedColors: arrayValue(custom.allowedColors).map(String).length ? arrayValue(custom.allowedColors).map(String) : staticCustom?.allowedColors ?? defaultCustomization.allowedColors,
    allowedMedia: arrayValue(custom.allowedMedia).map(String).length ? arrayValue(custom.allowedMedia).map(String) : staticCustom?.allowedMedia ?? defaultCustomization.allowedMedia,
    allowedLayouts: (arrayValue(custom.allowedLayouts).map(String).filter((layout): layout is typeof templateLayouts[number] => templateLayouts.includes(layout as typeof templateLayouts[number])).length
      ? arrayValue(custom.allowedLayouts).map(String).filter((layout): layout is typeof templateLayouts[number] => templateLayouts.includes(layout as typeof templateLayouts[number]))
      : staticCustom?.allowedLayouts ?? defaultCustomization.allowedLayouts),
  };
  const demoObject = objectValue(currentVersion.demo_content) ?? {};
  const demoContent: DemoContent = Object.fromEntries(fields.map((field) => {
    const value = demoObject[field.key];
    if (typeof value === 'string') return [field.key, value];
    const legacyValue = staticTemplate?.demoContent[field.key];
    return [field.key, typeof legacyValue === 'string' ? legacyValue : ''];
  }));
  const legacy = row.metadata_source !== 'database';
  const categoryId = stringValue(category?.slug, staticTemplate?.category ?? 'surprises');
  const categoryLabel = stringValue(category?.name, staticTemplate?.categoryLabel ?? templateCategories.find((item) => item.id === categoryId)?.label ?? categoryId);
  const name = stringValue(row.name, staticTemplate?.name ?? categoryId);
  const description = stringValue(row.description, staticTemplate?.description ?? '');
  const themeConfiguration = { ...configuration, customization: schema?.customization_schema };
  return {
    id: staticTemplate?.id ?? stringValue(row.id),
    databaseId: stringValue(row.id),
    rendererKey: stringValue(currentVersion.renderer_key, staticTemplate?.id ?? 'generic'),
    metadataSource: legacy ? 'legacy' : 'database',
    slug: stringValue(row.slug, staticTemplate?.slug ?? ''),
    name,
    category: categoryId,
    categoryLabel,
    description,
    shortDescription: stringValue(row.short_description, staticTemplate?.shortDescription ?? description.slice(0, 160)),
    previewImagePath: previewPath(row.thumbnail_path, staticTemplate),
    previewImageAlt: stringValue(row.preview_image_alt, staticTemplate?.previewImageAlt ?? `${name} preview`),
    previewRoute: safeRoute(row.preview_route, staticTemplate?.previewRoute ?? `/templates/${stringValue(row.slug)}/demo`),
    demoRoute: safeRoute(row.demo_route, staticTemplate?.demoRoute ?? `/templates/${stringValue(row.slug)}/demo`, true),
    version: numberValue(currentVersion.version_number, staticTemplate?.version ?? 1),
    publishedStatus: 'published',
    featured: legacy && staticTemplate ? staticTemplate.featured : booleanValue(row.featured),
    addedOrder: legacy && staticTemplate ? staticTemplate.addedOrder : numberValue(row.added_order),
    popularityRank: legacy && staticTemplate ? staticTemplate.popularityRank : numberValue(row.popularity_rank),
    interaction: stringValue(row.interaction, staticTemplate?.interaction ?? 'Explore this interactive template.'),
    accent: config.accent,
    config,
    configSchema: templateConfigSchema,
    contentSchema: contentSchemaFor(fields),
    editableFields: fields,
    theme: themeFor(themeConfiguration, staticTemplate, fields),
    demoContent,
    customizationSettings,
  };
}

function summarize(definition: TemplateDefinition): TemplateSummary {
  const {
    contentSchema: _contentSchema, demoContent: _demoContent, configSchema: _configSchema, config: _config,
    customizationSettings: _settings, editableFields: _editableFields, theme: _theme, ...summary
  } = definition;
  return { ...summary, categoryLabel: definition.categoryLabel ?? definition.category };
}

function staticCatalog(): PublicTemplateCatalog {
  return {
    templates: getStaticTemplateSummaries(),
    categories: templateCategories.map((category) => ({ id: category.id, label: category.label, icon: category.icon })),
    source: 'static',
  };
}

async function databaseCatalog(slug?: string, version?: number): Promise<{ definitions: TemplateDefinition[]; categories: PublicTemplateCategory[]; error: boolean }> {
  const client: Client | null = await createSupabaseServerClient();
  if (!client) return { definitions: [], categories: [], error: true };
  let query: any = client.from('templates').select('id, category_id, slug, name, description, short_description, thumbnail_path, preview_image_alt, preview_route, demo_route, status, featured, added_order, popularity_rank, interaction, metadata_source, current_version_id, category:categories(id, slug, name, is_active)').eq('status', 'published').order('added_order', { ascending: true });
  if (slug !== undefined) query = query.eq('slug', slug);
  const { data: templateData, error: templateError } = await query;
  if (templateError) return { definitions: [], categories: [], error: true };
  const templateRows = ((templateData ?? []) as Row[]).filter((row) => row.status === 'published' && nonEmptyString(row.id));
  const ids = templateRows.map((row) => row.id).filter(nonEmptyString);
  const [versionsResult, categoriesResult] = await Promise.all([
    ids.length ? (() => {
      let versionQuery = client.from('template_versions').select('id, template_id, version_number, configuration, status, demo_content, renderer_key').eq('status', 'published').in('template_id', ids);
      if (version !== undefined) versionQuery = versionQuery.eq('version_number', version);
      return versionQuery;
    })() : Promise.resolve({ data: [], error: null }),
    client.from('categories').select('id, slug, name, sort_order, is_active').eq('is_active', true).order('sort_order', { ascending: true }),
  ]);
  if (versionsResult.error || categoriesResult.error) return { definitions: [], categories: [], error: true };
  const versions = ((versionsResult.data ?? []) as Row[]).filter((version) => version.status === 'published' && nonEmptyString(version.id) && nonEmptyString(version.template_id));
  const versionIds = versions.map((version) => version.id).filter(nonEmptyString);
  const schemasResult = versionIds.length
    ? await client.from('template_schemas').select('id, template_version_id, content_schema, editable_fields, customization_schema').in('template_version_id', versionIds)
    : { data: [], error: null };
  if (schemasResult.error) return { definitions: [], categories: [], error: true };
  const schemaRows = (schemasResult.data ?? []) as Row[];
  const categoryRows = ((categoriesResult.data ?? []) as Row[]).filter((category) => nonEmptyString(category.id) && nonEmptyString(category.slug));
  const activeCategoryIds = new Set(categoryRows.map((category) => category.id).filter(nonEmptyString));
  const definitions = templateRows
    .filter((row) => activeCategoryIds.has(String(row.category_id)))
    .map((row) => mapDefinition(row, versions, schemaRows, categoryRows, version))
    .filter((definition): definition is TemplateDefinition => Boolean(definition));
  return {
    definitions,
    categories: categoryRows.map((category) => ({ id: stringValue(category.slug), label: stringValue(category.name, stringValue(category.slug)), icon: 'sparkles' })),
    error: false,
  };
}

export async function getPublicTemplateCatalog(): Promise<PublicTemplateCatalog> {
  try {
    const result = await databaseCatalog();
    if (result.error) return staticCatalog();
    return { templates: result.definitions.map(summarize), categories: result.categories, source: 'database' };
  } catch {
    // A provider/network failure must not take down public catalog pages.
    return staticCatalog();
  }
}

export async function getPublicTemplateSummaries(): Promise<TemplateSummary[]> {
  return (await getPublicTemplateCatalog()).templates;
}

function staticTemplateForVersion(slug: string, version?: number): TemplateDefinition | null {
  const template = getStaticTemplateBySlug(slug);
  if (!template || (version !== undefined && template.version !== version)) return null;
  return template;
}

export async function getPublicTemplateBySlug(slug: string, version?: number): Promise<TemplateDefinition | null> {
  if (!slug || (version !== undefined && (!Number.isInteger(version) || version < 1))) return null;
  try {
    const result = await databaseCatalog(slug, version);
    if (result.error) return staticTemplateForVersion(slug, version);
    return result.definitions[0] ?? null;
  } catch {
    return staticTemplateForVersion(slug, version);
  }
}
