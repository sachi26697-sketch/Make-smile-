import { describe, expect, it } from 'vitest';
import {
  getDefaultEditorSettings,
  validateEditorDraft,
  validateEditorSettings,
} from '@/lib/editor/model';
import { getPublishedTemplates, getTemplateBySlug } from '@/lib/templates/registry';
import { detectAudioMime, validateAudioAsset } from '@/lib/validation/assets';

describe('Phase 4 schema-driven editor', () => {
  it('round-trips every editable field of every initial template', () => {
    for (const template of getPublishedTemplates()) {
      const settings = getDefaultEditorSettings(template);
      expect(validateEditorSettings(template, settings).success, template.slug).toBe(true);
      expect(settings.sections.map((section) => section.fieldKey)).toEqual(template.editableFields.map((field) => field.key));
      for (const field of template.editableFields) {
        const value = `Updated ${field.key}`.slice(0, field.maxLength);
        const result = validateEditorDraft(template, {
          title: 'A tested memory',
          content: { ...template.demoContent, [field.key]: value },
          settings,
        });
        expect(result.success, `${template.slug}:${field.key}`).toBe(true);
        if (result.success) expect(result.data.content[field.key]).toBe(value);
      }
    }
  });

  it('honors section order and visibility without changing the content schema', () => {
    const template = getTemplateBySlug('birthday-bloom')!;
    const settings = getDefaultEditorSettings(template);
    const reordered = [settings.sections[2]!, settings.sections[0]!, settings.sections[1]!]
      .map((section, index) => ({ ...section, id: `section-${index + 1}`, enabled: index !== 1 }));
    const result = validateEditorDraft(template, { title: 'Sections', content: template.demoContent, settings: { ...settings, sections: reordered } });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.settings.sections.map((section) => section.fieldKey)).toEqual(['wish', 'recipient', 'message']);
  });

  it('rejects unknown fields, external media, invalid crops, and unknown settings', () => {
    const template = getTemplateBySlug('birthday-bloom')!;
    const settings = getDefaultEditorSettings(template);
    expect(validateEditorDraft(template, { title: 'Bad', content: { ...template.demoContent, unknown: 'no' }, settings }).success).toBe(false);
    expect(validateEditorDraft(template, { title: 'Bad', content: template.demoContent, settings: { ...settings, unknown: true } }).success).toBe(false);
    expect(validateEditorSettings(template, { ...settings, images: [{ assetId: '00000000-0000-4000-8000-000000000000', storagePath: 'https://example.com/a.jpg', mediaType: 'image/jpeg', alt: 'External', crop: { x: 0.5, y: 0.5, zoom: 1 } }] }).success).toBe(false);
    expect(validateEditorSettings(template, { ...settings, images: [{ assetId: '00000000-0000-4000-8000-000000000000', storagePath: 'owner/project/image.jpg', mediaType: 'image/jpeg', alt: 'Bad crop', crop: { x: 2, y: 0.5, zoom: 1 } }] }).success).toBe(false);
    expect(validateEditorSettings(template, { ...settings, sections: [{ id: 'section-1', label: 'Bad', fieldKey: 'notAField', enabled: true }] }).success).toBe(false);
  });

  it('sanitizes control characters and validates audio signatures', () => {
    const template = getTemplateBySlug('birthday-bloom')!;
    const result = validateEditorDraft(template, { title: 'Clean', content: { ...template.demoContent, recipient: '  A\u0000da  ' }, settings: getDefaultEditorSettings(template) });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.content.recipient).toBe('Ada');
    const wav = new TextEncoder().encode('RIFF....WAVEfmt ');
    expect(detectAudioMime(wav)).toBe('audio/wav');
    expect(validateAudioAsset('audio/wav', wav.byteLength, wav)).toMatchObject({ ok: true, mediaType: 'audio/wav' });
    expect(validateAudioAsset('audio/mpeg', wav.byteLength, wav).ok).toBe(false);
  });
});
