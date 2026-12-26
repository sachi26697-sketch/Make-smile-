import { z } from 'zod';

export const templateCategories = [
  { id: 'birthday', label: 'Birthday wishes', icon: 'gift' },
  { id: 'romantic', label: 'Romantic proposals', icon: 'heart' },
  { id: 'valentines', label: "Valentine's Day", icon: 'heart' },
  { id: 'marriage', label: 'Marriage proposals', icon: 'rings' },
  { id: 'anniversary', label: 'Anniversary', icon: 'calendar' },
  { id: 'forgiveness', label: 'Sorry & forgiveness', icon: 'flower' },
  { id: 'love-letters', label: 'Love letters', icon: 'mail' },
  { id: 'friendship', label: 'Friendship', icon: 'users' },
  { id: 'festival', label: 'Festival wishes', icon: 'sparkles' },
  { id: 'congratulations', label: 'Congratulations', icon: 'star' },
  { id: 'invitations', label: 'Invitations', icon: 'mail' },
  { id: 'games', label: 'Interactive games', icon: 'sparkles' },
  { id: 'surprises', label: 'Special surprises', icon: 'gift' },
] as const;

export type TemplateCategoryId = (typeof templateCategories)[number]['id'] | (string & {});
export type TemplateCategoryOption = { id: string; label: string; icon: string };
export type TemplateStatus = 'draft' | 'published' | 'archived';
export type DemoContent = Record<string, string>;
export const templateLayouts = ['card', 'letter', 'invitation', 'story', 'game', 'surprise'] as const;

export const templateConfigSchema = z.object({
  theme: z.string().trim().min(1).max(60),
  layout: z.enum(templateLayouts),
  accent: z.string().regex(/^#[\da-f]{6}$/i, 'Use a six-digit hex accent color'),
}).strict();

export type TemplateConfig = z.infer<typeof templateConfigSchema>;

export type EditableField = {
  key: string;
  label: string;
  type: 'text' | 'textarea';
  required: boolean;
  maxLength: number;
};

export type TemplateTheme = {
  id: string;
  label: string;
  background: string;
  surface: string;
  text: string;
  font: 'display' | 'editorial' | 'hand';
};

export type TemplateDefinition = {
  id: string;
  slug: string;
  name: string;
  category: TemplateCategoryId;
  /** Database-backed catalogs may use categories outside the static registry. */
  categoryLabel?: string;
  /** Stable renderer/database identifiers are optional for legacy definitions. */
  rendererKey?: string;
  databaseId?: string;
  metadataSource?: 'legacy' | 'database';
  description: string;
  shortDescription: string;
  /** The optimized thumbnail used by catalog cards. */
  previewImagePath: string;
  previewImageAlt: string;
  /** Canonical public route for the template detail page's demo. */
  previewRoute: string;
  /** Kept as an explicit allowlist for the existing demo renderer pipeline. */
  demoRoute: string;
  version: number;
  publishedStatus: TemplateStatus;
  featured: boolean;
  /** Stable local ordering metadata, not analytics or a fake popularity count. */
  addedOrder: number;
  /** Curated ordering for the Popular picks collection. */
  popularityRank: number;
  interaction: string;
  accent: string;
  config: TemplateConfig;
  configSchema: z.ZodType<TemplateConfig>;
  contentSchema: z.ZodType<DemoContent>;
  editableFields: EditableField[];
  theme: TemplateTheme;
  demoContent: DemoContent;
  customizationSettings: {
    allowedFonts: string[];
    allowedColors: string[];
    allowedMedia: string[];
    allowedLayouts: (typeof templateLayouts)[number][];
  };
};

export type TemplateSummary = Omit<
  TemplateDefinition,
  'contentSchema' | 'demoContent' | 'configSchema' | 'config' | 'customizationSettings' | 'editableFields' | 'theme'
> & {
  categoryLabel: string;
};
