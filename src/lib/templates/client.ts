import { z } from 'zod';
import { templateConfigSchema, type DemoContent, type TemplateDefinition } from './types';

/** Plain, serializable template data safe to pass from a Server Component. */
export type TemplateClientDefinition = Omit<TemplateDefinition, 'contentSchema' | 'configSchema'>;

export function toClientTemplate(template: TemplateDefinition): TemplateClientDefinition {
  const { contentSchema: _contentSchema, configSchema: _configSchema, ...plain } = template;
  return plain;
}

/** Recreate validation schemas from plain editable-field metadata in the browser. */
export function hydrateTemplate(template: TemplateClientDefinition): TemplateDefinition {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const field of template.editableFields) {
    const schema = z.string().trim().max(field.maxLength);
    shape[field.key] = field.required ? schema.min(1) : schema.default('');
  }
  return {
    ...template,
    configSchema: templateConfigSchema,
    contentSchema: z.object(shape).strict() as unknown as TemplateDefinition['contentSchema'],
  };
}

export function validateClientTemplateContent(template: TemplateClientDefinition, content: DemoContent) {
  return hydrateTemplate(template).contentSchema.safeParse(content);
}
