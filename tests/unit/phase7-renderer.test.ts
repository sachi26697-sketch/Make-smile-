import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { TemplateDemo } from '@/components/templates/template-demo';
import { toClientTemplate } from '@/lib/templates/client';
import { getTemplateBySlug } from '@/lib/templates/registry';
import { isTemplateRendererKey } from '@/lib/templates/renderer-contract';

const legacy = getTemplateBySlug('birthday-bloom')!;

function render(template: ReturnType<typeof toClientTemplate>, version = template.version) {
  return renderToStaticMarkup(createElement(TemplateDemo, {
    template,
    templateId: template.id,
    version,
    content: template.demoContent,
    accent: template.accent,
  }));
}

describe('Phase 7 renderer contract', () => {
  it('keeps the legacy renderer allowlist explicit', () => {
    expect(isTemplateRendererKey('tpl_birthday_bloom')).toBe(true);
    expect(isTemplateRendererKey('generic')).toBe(true);
    expect(isTemplateRendererKey('not-a-renderer')).toBe(false);
    expect(isTemplateRendererKey('tpl_birthday_bloom; drop table users')).toBe(false);
  });

  it('renders an existing legacy demo without changing its renderer', () => {
    const html = render(toClientTemplate(legacy));
    expect(html).toContain('data-demo-mode="readonly"');
    expect(html).toContain('data-template-id="tpl_birthday_bloom"');
    expect(html).not.toContain('demo renderer is not available');
  });

  it('uses the generic editor renderer for database-only templates', () => {
    const template = {
      ...toClientTemplate(legacy),
      id: '30000000-0000-4000-8000-000000000001',
      databaseId: '30000000-0000-4000-8000-000000000001',
      rendererKey: 'generic',
      version: 3,
    };
    const html = render(template, 3);
    expect(html).toContain('data-editor-preview="true"');
    expect(html).toContain('data-template-version="3"');
  });

  it('infers the generic renderer for a database definition without a key', () => {
    const template = {
      ...toClientTemplate(legacy),
      id: '30000000-0000-4000-8000-000000000002',
      metadataSource: 'database' as const,
      rendererKey: undefined,
      version: 4,
    };
    expect(render(template, 4)).toContain('data-editor-preview="true"');
  });

  it('fails closed for unknown keys and renderer version mismatches', () => {
    expect(render({ ...toClientTemplate(legacy), rendererKey: 'not-a-renderer' })).toContain('demo renderer is not available');
    expect(render(toClientTemplate(legacy), legacy.version + 1)).toContain('demo renderer is not available');
  });
});
