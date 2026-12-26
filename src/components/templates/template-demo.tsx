'use client';

import type { ComponentType } from 'react';
import { getDefaultEditorSettings, type EditorSettings } from '@/lib/editor/model';
import type { DemoContent } from '@/lib/templates/types';
import { hydrateTemplate, type TemplateClientDefinition } from '@/lib/templates/client';
import { getTemplateById } from '@/lib/templates/registry';
import { EditorTemplate } from './editor-template';
import { BirthdayDemo, FestivalDemo, InvitationDemo, ProposalDemo } from './demo-card-experiences';
import { MemoryGameDemo } from './demo-game';
import {
  AnniversaryDemo,
  CongratulationsDemo,
  ForgivenessDemo,
  FriendshipDemo,
  LoveLetterDemo,
  MarriageProposalDemo,
  SurpriseDemo,
  ValentinesDemo,
} from './demo-story-experiences';
import type { DemoProps } from './demo-shared';
import { isLegacyTemplateRendererKey, type LegacyTemplateRendererKey } from '@/lib/templates/renderer-contract';

type RendererEntry = { version: number; Component: ComponentType<DemoProps> };

// This is an allowlist, not an evaluator: registry IDs can never execute code.
const renderers: Record<LegacyTemplateRendererKey, RendererEntry> = {
  tpl_birthday_bloom: { version: 1, Component: BirthdayDemo },
  tpl_proposal_letter: { version: 1, Component: ProposalDemo },
  tpl_valentines_heartbeat: { version: 1, Component: ValentinesDemo },
  tpl_marriage_promise: { version: 1, Component: MarriageProposalDemo },
  tpl_anniversary_letter: { version: 2, Component: AnniversaryDemo },
  tpl_forgiveness_note: { version: 1, Component: ForgivenessDemo },
  tpl_love_letter_pages: { version: 1, Component: LoveLetterDemo },
  tpl_friendship_note: { version: 2, Component: FriendshipDemo },
  tpl_festival_lights: { version: 1, Component: FestivalDemo },
  tpl_congratulations_confetti: { version: 1, Component: CongratulationsDemo },
  tpl_celebration_invite: { version: 1, Component: InvitationDemo },
  tpl_memory_game: { version: 1, Component: MemoryGameDemo },
  tpl_surprise_ribbons: { version: 1, Component: SurpriseDemo },
};

export function TemplateDemo({ template: providedTemplate, templateId, version, content, accent, settings, projectId, publicSlug, transitionKey }: {
  template?: TemplateClientDefinition;
  templateId: string;
  version: number;
  content: DemoContent;
  accent: string;
  settings?: EditorSettings;
  projectId?: string;
  publicSlug?: string;
  transitionKey?: number;
}) {
  const template = providedTemplate ? hydrateTemplate(providedTemplate) : getTemplateById(templateId);
  const rendererKey = template?.rendererKey || (template?.metadataSource === 'database' ? 'generic' : templateId);
  const renderer = isLegacyTemplateRendererKey(rendererKey) ? renderers[rendererKey] : undefined;
  if (settings) {
    if (!template || template.version !== version) return <p className="form-error" role="alert">This editor template is not available.</p>;
    return <EditorTemplate template={template} content={content} settings={settings} projectId={projectId} publicSlug={publicSlug} transitionKey={transitionKey} />;
  }
  // Database-only templates use the same safe, text-only generic renderer as
  // the editor. An explicit renderer key selects only from the same allowlist.
  if (template && rendererKey === 'generic') {
    return <EditorTemplate template={template} content={content} settings={getDefaultEditorSettings(template)} projectId={projectId} publicSlug={publicSlug} transitionKey={transitionKey} />;
  }
  if (!renderer || renderer.version !== version) return <p className="form-error" role="alert">This demo renderer is not available for this template version.</p>;
  const Renderer = renderer.Component;
  return (
    <div className="demo-readonly" data-demo-mode="readonly" data-template-id={templateId} data-template-version={version}>
      <Renderer content={content} accent={accent} />
    </div>
  );
}

export type { DemoProps } from './demo-shared';
