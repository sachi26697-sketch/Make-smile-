import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { EditorTemplate } from '@/components/templates/editor-template';
import { getDefaultEditorSettings } from '@/lib/editor/model';
import { getPublishedTemplates } from '@/lib/templates/registry';

describe('Phase 4 editor preview', () => {
  it('renders every editable field of every initial template', () => {
    for (const template of getPublishedTemplates()) {
      const settings = getDefaultEditorSettings(template);
      for (const field of template.editableFields) {
        const value = `Preview ${field.key}`;
        const html = renderToStaticMarkup(createElement(EditorTemplate, {
          template,
          content: { ...template.demoContent, [field.key]: value },
          settings,
        }));
        expect(html, `${template.slug}:${field.key}`).toContain(value);
        expect(html, `${template.slug}:${field.key} section`).toContain(`data-field-key="${field.key}"`);
      }
    }
  });

  it('honors section visibility and safe button configuration in the canvas', () => {
    const template = getPublishedTemplates().find((candidate) => candidate.slug === 'birthday-bloom')!;
    const settings = getDefaultEditorSettings(template);
    settings.sections = settings.sections.map((section, index) => ({ ...section, enabled: index !== 1 }));
    settings.button = { enabled: true, label: 'Keep this memory', action: 'top' };
    const html = renderToStaticMarkup(createElement(EditorTemplate, {
      template,
      content: template.demoContent,
      settings,
    }));
    expect(html).not.toContain('data-field-key="message"');
    expect(html).toContain('data-field-key="recipient"');
    expect(html).toContain('data-field-key="wish"');
    expect(html).toContain('Keep this memory');
  });
});
