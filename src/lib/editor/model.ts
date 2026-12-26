import { z } from 'zod';
import { templateLayouts, type DemoContent, type TemplateDefinition } from '@/lib/templates/types';

export const editorImageMediaTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'] as const;
export const editorAudioMediaTypes = ['audio/mpeg', 'audio/wav', 'audio/ogg'] as const;
export const editorFonts = ['display', 'editorial', 'hand'] as const;
export const editorEffectsSchema = z.object({
  entrance: z.enum(['none', 'fade', 'rise', 'scale']),
  floatingHearts: z.boolean(),
  confetti: z.boolean(),
  scrollReveal: z.boolean(),
  pageTransition: z.enum(['none', 'fade', 'slide']),
}).strict();

export const editorImageSchema = z.object({
  assetId: z.string().uuid(),
  storagePath: z.string().max(1024).regex(/^[a-zA-Z0-9][a-zA-Z0-9/_.-]*$/, 'Use a private asset path'),
  mediaType: z.enum(editorImageMediaTypes),
  alt: z.string().trim().min(1).max(160),
  crop: z.object({
    x: z.number().min(0).max(1),
    y: z.number().min(0).max(1),
    zoom: z.number().min(1).max(3),
  }).strict(),
}).strict();

export const editorAudioSchema = z.object({
  assetId: z.string().uuid(),
  storagePath: z.string().max(1024).regex(/^[a-zA-Z0-9][a-zA-Z0-9/_.-]*$/, 'Use a private asset path'),
  mediaType: z.enum(editorAudioMediaTypes),
  name: z.string().trim().min(1).max(120),
}).strict();

export const editorSectionSchema = z.object({
  id: z.string().regex(/^section-[1-9][0-9]*$/, 'Invalid section identifier'),
  label: z.string().trim().min(1).max(80),
  fieldKey: z.string().regex(/^[a-zA-Z][a-zA-Z0-9]*$/, 'Invalid content field'),
  enabled: z.boolean(),
}).strict();

/**
 * Editor settings are deliberately separate from the public demo content.
 * No URL, script, HTML, owner, entitlement, or publication field is accepted.
 */
export const editorSettingsSchema = z.object({
  theme: z.string().trim().min(1).max(60),
  layout: z.enum(templateLayouts),
  accent: z.string().regex(/^#[\da-f]{6}$/i, 'Use a six-digit hex accent color'),
  font: z.enum(editorFonts),
  images: z.array(editorImageSchema).max(8),
  sections: z.array(editorSectionSchema).min(1).max(12),
  effects: editorEffectsSchema,
  audio: z.object({
    enabled: z.boolean(),
    volume: z.number().min(0).max(1),
    asset: editorAudioSchema.nullable(),
  }).strict(),
  button: z.object({
    enabled: z.boolean(),
    label: z.string().trim().min(1).max(80),
    action: z.enum(['copy', 'top']),
  }).strict(),
}).strict();

export type EditorSettings = z.infer<typeof editorSettingsSchema>;
export type EditorImage = z.infer<typeof editorImageSchema>;
export type EditorAudio = z.infer<typeof editorAudioSchema>;
export type EditorSection = z.infer<typeof editorSectionSchema>;
export type EditorEffects = z.infer<typeof editorEffectsSchema>;
export type EditorDraft = { title: string; content: DemoContent; settings: EditorSettings };

export function getEditorThemeOptions(template: TemplateDefinition) {
  return [
    { id: template.theme.id, label: template.theme.label },
    { id: `${template.theme.id}-soft`, label: `${template.theme.label} · soft` },
    { id: `${template.theme.id}-dark`, label: `${template.theme.label} · dramatic` },
  ];
}

export function getEditorLayoutOptions(template: TemplateDefinition) {
  const allowed = template.customizationSettings.allowedLayouts;
  return templateLayouts.filter((layout) => allowed.includes(layout)).map((id) => ({ id, label: id[0]!.toUpperCase() + id.slice(1) }));
}

export function getDefaultEditorSettings(template: TemplateDefinition): EditorSettings {
  return {
    theme: template.theme.id,
    layout: template.config.layout,
    accent: template.config.accent,
    font: template.theme.font,
    images: [],
    sections: template.editableFields.map((field, index) => ({
      id: `section-${index + 1}`,
      label: field.label,
      fieldKey: field.key,
      enabled: true,
    })),
    effects: { entrance: 'fade', floatingHearts: false, confetti: false, scrollReveal: true, pageTransition: 'fade' },
    audio: { enabled: false, volume: 0.45, asset: null },
    button: { enabled: true, label: 'Keep this memory', action: 'copy' },
  };
}

export function sanitizeEditorText(value: string) {
  // React escapes text at render time. Remove control characters here as an
  // additional boundary defense without interpreting or executing HTML.
  return value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim();
}

export function validateEditorTitle(value: unknown) {
  return z.string().trim().min(1, 'Give your project a title').max(120, 'Keep the title under 120 characters').safeParse(value);
}

export function validateEditorSettings(template: TemplateDefinition, value: unknown) {
  const parsed = editorSettingsSchema.safeParse(value);
  if (!parsed.success) return parsed;
  const settings = parsed.data;
  const issue = (message: string) => ({ success: false as const, error: { issues: [{ message, path: [] }] } });
  if (!getEditorThemeOptions(template).some((option) => option.id === settings.theme)) return issue('Choose an approved theme');
  if (!getEditorLayoutOptions(template).some((option) => option.id === settings.layout)) return issue('Choose an approved layout');
  if (!template.customizationSettings.allowedFonts.includes(settings.font)) return issue('Choose an approved font');
  if (!template.customizationSettings.allowedColors.some((color) => color.toLowerCase() === settings.accent.toLowerCase())) return issue('Choose an approved accent color');
  if (settings.sections.some((section) => !template.editableFields.some((field) => field.key === section.fieldKey))) return issue('A section refers to an unknown content field');
  if (new Set(settings.sections.map((section) => section.fieldKey)).size !== settings.sections.length) return issue('Each content field may appear only once');
  if (new Set(settings.sections.map((section) => section.id)).size !== settings.sections.length) return issue('Section identifiers must be unique');
  if (settings.images.some((image) => !template.customizationSettings.allowedMedia.includes(image.mediaType))) return issue('This image type is not allowed for the template');
  if (settings.audio.asset && !template.customizationSettings.allowedMedia.includes(settings.audio.asset.mediaType)) return issue('This audio type is not allowed for the template');
  return { success: true as const, data: settings };
}

export function validateEditorDraft(template: TemplateDefinition, value: unknown) {
  const draft = z.object({ title: z.string(), content: z.record(z.string(), z.string()), settings: z.unknown() }).strict().safeParse(value);
  if (!draft.success) return draft;
  const title = validateEditorTitle(draft.data.title);
  if (!title.success) return title;
  const content = template.contentSchema.safeParse(draft.data.content);
  if (!content.success) return content;
  const settings = validateEditorSettings(template, draft.data.settings);
  if (!settings.success) return settings;
  const sanitizedContent = Object.fromEntries(
    Object.entries(content.data).map(([key, text]) => [key, sanitizeEditorText(text)]),
  );
  const sanitized = template.contentSchema.safeParse(sanitizedContent);
  if (!sanitized.success) return sanitized;
  return {
    success: true as const,
    data: {
      title: sanitizeEditorText(title.data),
      content: sanitized.data as DemoContent,
      settings: settings.data,
    },
  };
}

export function editorFieldErrors(template: TemplateDefinition, draft: EditorDraft) {
  const result = validateEditorDraft(template, draft);
  if (result.success) return {} as Record<string, string>;
  const errors: Record<string, string> = {};
  const issues = ('issues' in result ? result.issues : result.error?.issues ?? []) as { path: readonly (string | number)[]; message: string }[];
  for (const issue of issues) {
    const key = issue.path[0];
    if (typeof key === 'string') errors[key] = issue.message;
    else errors.form = issue.message;
  }
  return errors;
}
