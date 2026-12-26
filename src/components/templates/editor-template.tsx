'use client';

import Image from 'next/image';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { EditorSettings } from '@/lib/editor/model';
import type { DemoContent, TemplateDefinition } from '@/lib/templates/types';
import { Icon } from '@/components/ui/icon';
import { Confetti } from './demo-shared';

function privateAssetUrl(projectId: string | undefined, assetId: string, publicSlug?: string) {
  if (publicSlug) return `/api/public/${encodeURIComponent(publicSlug)}/assets/${assetId}`;
  return projectId ? `/api/projects/${projectId}/assets/${assetId}` : null;
}

export function EditorTemplate({
  template,
  content,
  settings,
  projectId,
  publicSlug,
  transitionKey = 0,
}: {
  template: TemplateDefinition;
  content: DemoContent;
  settings: EditorSettings;
  projectId?: string;
  publicSlug?: string;
  transitionKey?: number;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle');
  const dark = settings.theme.endsWith('-dark');
  const soft = settings.theme.endsWith('-soft');
  const background = dark ? '#182536' : soft ? '#fffdf9' : template.theme.background;
  const surface = dark ? '#22344a' : template.theme.surface;
  const text = dark ? '#fff9f2' : template.theme.text;
  const font = settings.font === 'hand' ? 'var(--font-hand)' : settings.font === 'editorial' ? 'var(--font-accent)' : 'var(--font-display)';
  const style = {
    '--studio-accent': settings.accent,
    '--studio-background': background,
    '--studio-surface': surface,
    '--studio-text': text,
    '--studio-font': font,
  } as CSSProperties;
  const primaryImage = settings.images[0];
  const primarySrc = primaryImage ? privateAssetUrl(projectId, primaryImage.assetId, publicSlug) : template.previewImagePath;
  const primaryAlt = primaryImage?.alt ?? template.previewImageAlt;
  const cropStyle = primaryImage ? {
    objectPosition: `${primaryImage.crop.x * 100}% ${primaryImage.crop.y * 100}%`,
    transform: `scale(${primaryImage.crop.zoom})`,
  } : undefined;
  const sections = settings.sections.filter((section) => section.enabled).map((section) => ({
    section,
    field: template.editableFields.find((field) => field.key === section.fieldKey),
  })).filter((entry) => entry.field);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = settings.audio.volume;
  }, [settings.audio.volume, settings.audio.asset?.assetId]);

  async function runButton() {
    if (settings.button.action === 'top') {
      document.querySelector('.editor-preview-scroll')?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    try {
      if (!navigator.clipboard) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(Object.values(content).join('\n\n'));
      setCopyStatus('copied');
    } catch {
      setCopyStatus('error');
    }
  }

  return (
    <div
      key={transitionKey}
      className={`studio-template studio-layout-${settings.layout} studio-entrance-${settings.effects.entrance} ${settings.effects.scrollReveal ? 'studio-scroll-reveal' : ''} studio-transition-${settings.effects.pageTransition}`}
      style={style}
      data-editor-preview="true"
      data-template-id={template.id}
      data-template-version={template.version}
    >
      <div className="studio-template-inner">
        <div className="studio-visual">
          <div className="studio-image-frame">
            {primarySrc ? (
              primaryImage ? (
                // Private owner-checked assets are served by the same-origin route.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={primarySrc} alt={primaryAlt} style={cropStyle} />
              ) : (
                <Image src={primarySrc} alt={primaryAlt} fill sizes="(max-width: 800px) 90vw, 420px" />
              )
            ) : null}
            <span className="studio-visual-badge"><Icon name="sparkles" /> Made with MAKE SMILE</span>
          </div>
          {settings.images.length > 1 ? (
            <div className="studio-thumbnails" aria-label="Uploaded memories">
              {settings.images.slice(1).map((image) => {
                const src = privateAssetUrl(projectId, image.assetId, publicSlug);
                return src ? <img key={image.assetId} src={src} alt={image.alt} /> : null;
              })}
            </div>
          ) : null}
        </div>
        <div className="studio-copy">
          <p className="studio-kicker">{template.name}</p>
          <div className="studio-sections">
            {sections.map(({ section, field }) => (
              <section key={section.id} data-section-id={section.id} data-field-key={section.fieldKey} className="studio-section">
                <p className="studio-section-label">{section.label}</p>
                {field!.type === 'textarea' ? <p className="studio-section-text">{content[field!.key]}</p> : <h2>{content[field!.key]}</h2>}
              </section>
            ))}
            {sections.length === 0 ? <p className="studio-empty-section">Enable a section in the editor to bring your memory to life.</p> : null}
          </div>
          {settings.audio.enabled && settings.audio.asset ? (
            <div className="studio-audio">
              <audio
                ref={audioRef}
                controls
                preload="none"
                src={privateAssetUrl(projectId, settings.audio.asset.assetId, publicSlug) ?? undefined}
                aria-label={settings.audio.asset.name}
              />
            </div>
          ) : null}
          {settings.button.enabled ? (
            <div className="studio-button-row">
              <button type="button" className="button button-primary" onClick={runButton}>
                {settings.button.label} <Icon name={settings.button.action === 'copy' ? 'copy' : 'arrow-up-right'} />
              </button>
              <span className="sr-only" aria-live="polite">
                {copyStatus === 'copied' ? 'Memory copied to clipboard.' : copyStatus === 'error' ? 'Clipboard is unavailable. Select the text instead.' : ''}
              </span>
            </div>
          ) : null}
        </div>
      </div>
      {settings.effects.floatingHearts ? (
        <div className="studio-floating-hearts" aria-hidden="true">
          {Array.from({ length: 7 }, (_, index) => <span key={index} style={{ '--heart-index': index } as CSSProperties}><Icon name="heart" /></span>)}
        </div>
      ) : null}
      {settings.effects.confetti ? <Confetti count={18} /> : null}
    </div>
  );
}
