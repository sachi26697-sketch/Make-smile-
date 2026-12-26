// Renderer identifiers are data, never executable code. Keep this list in sync
// with the explicit component allowlist in template-demo.tsx.
export const legacyTemplateRendererKeys = [
  'tpl_birthday_bloom',
  'tpl_proposal_letter',
  'tpl_valentines_heartbeat',
  'tpl_marriage_promise',
  'tpl_anniversary_letter',
  'tpl_forgiveness_note',
  'tpl_love_letter_pages',
  'tpl_friendship_note',
  'tpl_festival_lights',
  'tpl_congratulations_confetti',
  'tpl_celebration_invite',
  'tpl_memory_game',
  'tpl_surprise_ribbons',
] as const;

export const templateRendererKeys = [...legacyTemplateRendererKeys, 'generic'] as const;
export type LegacyTemplateRendererKey = (typeof legacyTemplateRendererKeys)[number];
export type TemplateRendererKey = (typeof templateRendererKeys)[number];

export function isLegacyTemplateRendererKey(value: unknown): value is LegacyTemplateRendererKey {
  return typeof value === 'string' && (legacyTemplateRendererKeys as readonly string[]).includes(value);
}

export function isTemplateRendererKey(value: unknown): value is TemplateRendererKey {
  return typeof value === 'string' && (templateRendererKeys as readonly string[]).includes(value);
}
