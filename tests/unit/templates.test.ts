import { describe, expect, it } from 'vitest';
import {
  getPublishedTemplates,
  getTemplateBySlug,
  getTemplateSummaries,
  getTemplatesByCategory,
  validateTemplateConfig,
  validateTemplateContent,
} from '@/lib/templates/registry';
import { templateCategories } from '@/lib/templates/types';

const expectedSlugs = [
  'birthday-bloom',
  'proposal-letter',
  'valentines-heartbeat',
  'marriage-promise',
  'anniversary-letter',
  'forgiveness-note',
  'love-letter-pages',
  'friendship-note',
  'festival-lights',
  'congratulations-confetti',
  'celebration-invite',
  'memory-game',
  'surprise-ribbons',
];

describe('template registry', () => {
  it('publishes 13 unique templates with one experience in every required category', () => {
    const published = getPublishedTemplates();

    expect(published.map((template) => template.slug)).toEqual(expectedSlugs);
    expect(published).toHaveLength(13);
    expect(new Set(published.map((template) => template.id)).size).toBe(13);
    expect(new Set(published.map((template) => template.slug)).size).toBe(13);
    expect(new Set(published.map((template) => template.category))).toEqual(new Set(templateCategories.map((category) => category.id)));
    for (const category of templateCategories) {
      expect(getTemplatesByCategory(category.id)).toHaveLength(1);
    }

    for (const template of published) {
      expect(template.publishedStatus).toBe('published');
      expect(template.previewRoute).toBe(`/templates/${template.slug}/demo`);
      expect(template.demoRoute).toBe(template.previewRoute);
      expect(template.previewImagePath).toMatch(/^\/images\/.+\.jpg$/);
      expect(template.previewImageAlt.length).toBeGreaterThan(0);
      expect(template.accent).toMatch(/^#[\da-f]{6}$/i);
      expect(template.config.accent).toBe(template.accent);
      expect(template.config.theme).toBe(template.theme.id);
      expect(template.version).toBeGreaterThan(0);
      expect(template.editableFields.length).toBeGreaterThan(0);
      expect(new Set(template.editableFields.map((field) => field.key)).size).toBe(template.editableFields.length);
      for (const field of template.editableFields) expect(template.demoContent).toHaveProperty(field.key);
    }
    expect(new Set(published.map((template) => template.addedOrder)).size).toBe(13);
    expect(new Set(published.map((template) => template.popularityRank)).size).toBe(13);
  });

  it('validates every built-in content and configuration schema', () => {
    for (const template of getPublishedTemplates()) {
      const content = validateTemplateContent(template.slug, template.demoContent);
      expect(content.success, template.slug).toBe(true);
      if (content.success) expect(content.content).toEqual(template.demoContent);
      const config = validateTemplateConfig(template.slug, template.config);
      expect(config.success, template.slug).toBe(true);
    }

    const birthday = getTemplateBySlug('birthday-bloom')!;
    const trimmed = validateTemplateContent('birthday-bloom', { ...birthday.demoContent, recipient: '  Ada  ' });
    expect(trimmed.success).toBe(true);
    if (trimmed.success) expect(trimmed.content.recipient).toBe('Ada');
  });

  it('looks up published templates without exposing internal editor data in summaries', () => {
    expect(getTemplateBySlug('birthday-bloom')?.name).toBe('Birthday, beautifully said');
    expect(getTemplateBySlug('not-a-template')).toBeUndefined();

    const summaries = getTemplateSummaries();
    expect(summaries).toHaveLength(13);
    expect(summaries[0]?.categoryLabel).toBe('Birthday wishes');
    for (const summary of summaries) {
      expect(summary).not.toHaveProperty('contentSchema');
      expect(summary).not.toHaveProperty('demoContent');
      expect(summary).not.toHaveProperty('configSchema');
      expect(summary).not.toHaveProperty('config');
      expect(summary).not.toHaveProperty('customizationSettings');
      expect(summary).not.toHaveProperty('editableFields');
      expect(summary).not.toHaveProperty('theme');
    }
  });

  it('rejects unknown slugs, blank required fields, unexpected fields, and invalid config', () => {
    expect(validateTemplateContent('not-a-template', {})).toEqual({ success: false, error: 'Template not found' });
    const birthday = getTemplateBySlug('birthday-bloom')!;
    expect(validateTemplateContent('birthday-bloom', { ...birthday.demoContent, recipient: '   ' }).success).toBe(false);
    const unexpected = validateTemplateContent('birthday-bloom', { ...birthday.demoContent, unexpected: 'must not be discarded' });
    expect(unexpected.success).toBe(false);
    if (!unexpected.success) expect(unexpected.error).toMatch(/unrecognized key/i);
    expect(validateTemplateConfig('birthday-bloom', { ...birthday.config, accent: 'not-a-color' }).success).toBe(false);
    expect(validateTemplateConfig('birthday-bloom', { ...birthday.config, unknown: true }).success).toBe(false);
  });
});
