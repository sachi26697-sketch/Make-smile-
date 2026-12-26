import { z } from 'zod';
import {
  templateCategories,
  templateConfigSchema,
  templateLayouts,
  type DemoContent,
  type EditableField,
  type TemplateDefinition,
  type TemplateSummary,
  type TemplateTheme,
} from './types';

const text = (max: number, required = true) =>
  required ? z.string().trim().min(1).max(max) : z.string().trim().max(max);

const field = (
  key: string,
  label: string,
  maxLength: number,
  type: EditableField['type'] = 'text',
): EditableField => ({ key, label, type, required: true, maxLength });

const birthdaySchema = z.object({
  recipient: text(60),
  message: text(280),
  wish: text(180),
}).strict();
const proposalSchema = z.object({
  recipient: text(60),
  question: text(120),
  letter: text(420),
}).strict();
const valentinesSchema = z.object({
  recipient: text(60),
  greeting: text(120),
  note: text(280),
}).strict();
const marriageSchema = z.object({
  recipient: text(60),
  question: text(140),
  promise: text(280),
  answer: text(180),
}).strict();
const anniversarySchema = z.object({
  recipient: text(60),
  memory: text(360),
  secondMemory: text(360),
  note: text(240),
}).strict();
const forgivenessSchema = z.object({
  recipient: text(60),
  apology: text(300),
  promise: text(300),
  hope: text(300),
}).strict();
const loveLetterSchema = z.object({
  recipient: text(60),
  opening: text(280),
  middle: text(360),
  closing: text(280),
}).strict();
const friendshipSchema = z.object({
  recipient: text(60),
  laugh: text(240),
  listen: text(240),
  remember: text(240),
}).strict();
const festivalSchema = z.object({
  recipient: text(60),
  greeting: text(120),
  wish: text(240),
}).strict();
const congratulationsSchema = z.object({
  recipient: text(60),
  achievement: text(160),
  message: text(280),
}).strict();
const invitationSchema = z.object({
  recipient: text(60),
  event: text(120),
  details: text(280),
}).strict();
const gameSchema = z.object({
  recipient: text(60),
  title: text(100),
  message: text(220),
  winMessage: text(240),
}).strict();
const surpriseSchema = z.object({
  recipient: text(60),
  clue: text(180),
  first: text(240),
  second: text(240),
  third: text(240),
  keep: text(180),
}).strict();

const media = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'audio/mpeg', 'audio/wav', 'audio/ogg'];
const customization = (allowedFonts: string[], allowedColors: string[]) => ({
  allowedFonts,
  allowedColors,
  allowedMedia: media,
  allowedLayouts: [...templateLayouts],
});

const theme = (
  id: string,
  label: string,
  background: string,
  surface: string,
  textColor: string,
  font: TemplateTheme['font'],
): TemplateTheme => ({ id, label, background, surface, text: textColor, font });

const definitions: TemplateDefinition[] = [
  {
    id: 'tpl_birthday_bloom',
    slug: 'birthday-bloom',
    name: 'Birthday, beautifully said',
    category: 'birthday',
    description: 'A soft little birthday card with a wish waiting to be opened.',
    shortDescription: 'Flowers, a candle, and a handwritten wish for their big day.',
    previewImagePath: '/images/template-birthday-bloom.jpg',
    previewImageAlt: 'A cream birthday cake with blush flowers and a single candle',
    previewRoute: '/templates/birthday-bloom/demo',
    demoRoute: '/templates/birthday-bloom/demo',
    version: 1,
    publishedStatus: 'published',
    featured: true,
    addedOrder: 1,
    popularityRank: 2,
    interaction: 'Open a wish and watch a small confetti celebration.',
    accent: '#a43f58',
    config: { theme: 'blush', layout: 'card', accent: '#a43f58' },
    configSchema: templateConfigSchema,
    contentSchema: birthdaySchema,
    editableFields: [field('recipient', 'Recipient', 60), field('message', 'Birthday message', 280, 'textarea'), field('wish', 'Hidden wish', 180, 'textarea')],
    theme: theme('blush', 'Blush paper', '#fff9f2', '#fffdf9', '#28232d', 'display'),
    demoContent: {
      recipient: 'Aarav',
      message: 'Another year of your kind of magic. I hope today is as bright as you make everyone feel.',
      wish: 'Make a wish, Aarav. I already know what I am wishing for you.',
    },
    customizationSettings: customization(['display', 'hand'], ['#a43f58', '#f2b84b', '#633a5d']),
  },
  {
    id: 'tpl_proposal_letter',
    slug: 'proposal-letter',
    name: 'The question inside',
    category: 'romantic',
    description: 'A sealed letter for the question you have been carrying for a while.',
    shortDescription: 'An elegant envelope, a quiet moment, and a forever question.',
    previewImagePath: '/images/template-proposal-letter.jpg',
    previewImageAlt: 'A cream sealed envelope with rose petals and a gold ring',
    previewRoute: '/templates/proposal-letter/demo',
    demoRoute: '/templates/proposal-letter/demo',
    version: 1,
    publishedStatus: 'published',
    featured: true,
    addedOrder: 2,
    popularityRank: 1,
    interaction: 'Unfold a sealed letter to reveal the question and the note.',
    accent: '#9b5b78',
    config: { theme: 'rose', layout: 'letter', accent: '#9b5b78' },
    configSchema: templateConfigSchema,
    contentSchema: proposalSchema,
    editableFields: [field('recipient', 'Recipient', 60), field('question', 'The question', 120, 'textarea'), field('letter', 'Letter', 420, 'textarea')],
    theme: theme('rose', 'Rose envelope', '#f8edf0', '#fffdf9', '#28232d', 'editorial'),
    demoContent: {
      recipient: 'Meera',
      question: 'Will you be my forever?',
      letter: 'I do not need a perfect speech. I just want to keep choosing you—in the big moments and in every ordinary Tuesday after this one.',
    },
    customizationSettings: customization(['display', 'editorial', 'hand'], ['#9b5b78', '#e85d75', '#633a5d']),
  },
  {
    id: 'tpl_valentines_heartbeat',
    slug: 'valentines-heartbeat',
    name: 'A heartbeat just for you',
    category: 'valentines',
    description: 'A playful Valentine’s note with a heartbeat you can wake up.',
    shortDescription: 'Paper hearts, a glowing pulse, and a little note for someone loved.',
    previewImagePath: '/images/template-valentines-heart.jpg',
    previewImageAlt: 'Paper hearts, a blush envelope, and a velvet ribbon on a cream table',
    previewRoute: '/templates/valentines-heartbeat/demo',
    demoRoute: '/templates/valentines-heartbeat/demo',
    version: 1,
    publishedStatus: 'published',
    featured: false,
    addedOrder: 3,
    popularityRank: 4,
    interaction: 'Tap the heart to start a local animated heartbeat and reveal a note.',
    accent: '#a43f58',
    config: { theme: 'valentine', layout: 'story', accent: '#a43f58' },
    configSchema: templateConfigSchema,
    contentSchema: valentinesSchema,
    editableFields: [field('recipient', 'Recipient', 60), field('greeting', 'Greeting', 120), field('note', 'Love note', 280, 'textarea')],
    theme: theme('valentine', 'Velvet rose', '#fff1f2', '#fffdf9', '#28232d', 'editorial'),
    demoContent: {
      recipient: 'Meera',
      greeting: 'For the person who makes my heart feel at home.',
      note: 'You are my favorite hello, my favorite ordinary Tuesday, and my favorite reason to smile. Happy Valentine’s Day.',
    },
    customizationSettings: customization(['display', 'editorial', 'hand'], ['#a43f58', '#e85d75', '#633a5d']),
  },
  {
    id: 'tpl_marriage_promise',
    slug: 'marriage-promise',
    name: 'The forever, in three acts',
    category: 'marriage',
    description: 'A cinematic three-step proposal moment with rings, a question, and an answer.',
    shortDescription: 'A dark, golden story told one meaningful moment at a time.',
    previewImagePath: '/images/template-marriage-rings.jpg',
    previewImageAlt: 'Two gold rings, a sealed envelope, and red roses on a navy background',
    previewRoute: '/templates/marriage-promise/demo',
    demoRoute: '/templates/marriage-promise/demo',
    version: 1,
    publishedStatus: 'published',
    featured: false,
    addedOrder: 4,
    popularityRank: 10,
    interaction: 'Move through a three-part proposal story with back and next controls.',
    accent: '#c49a45',
    config: { theme: 'midnight', layout: 'story', accent: '#c49a45' },
    configSchema: templateConfigSchema,
    contentSchema: marriageSchema,
    editableFields: [field('recipient', 'Recipient', 60), field('question', 'Proposal question', 140, 'textarea'), field('promise', 'Promise', 280, 'textarea'), field('answer', 'Sample answer', 180, 'textarea')],
    theme: theme('midnight', 'Midnight gold', '#182536', '#22344a', '#fff9f2', 'editorial'),
    demoContent: {
      recipient: 'Meera',
      question: 'Will you be my forever?',
      promise: 'I will choose you in the big moments and in every ordinary Tuesday after this one.',
      answer: 'Yes—let’s make a life, not just a moment.',
    },
    customizationSettings: customization(['display', 'editorial'], ['#c49a45', '#fff9f2', '#9b5b78']),
  },
  {
    id: 'tpl_anniversary_letter',
    slug: 'anniversary-letter',
    name: 'A lifetime in little moments',
    category: 'anniversary',
    description: 'A tender photo-album story for all the ordinary days that became a lifetime.',
    shortDescription: 'Turn the pages of a memory album and keep the note that matters.',
    previewImagePath: '/images/template-anniversary-letter.jpg',
    previewImageAlt: 'Hands holding a note beside a photo album and wildflowers',
    previewRoute: '/templates/anniversary-letter/demo',
    demoRoute: '/templates/anniversary-letter/demo',
    version: 2,
    publishedStatus: 'published',
    featured: false,
    addedOrder: 5,
    popularityRank: 6,
    interaction: 'Page through two album memories and a closing anniversary note.',
    accent: '#587461',
    config: { theme: 'sage', layout: 'letter', accent: '#587461' },
    configSchema: templateConfigSchema,
    contentSchema: anniversarySchema,
    editableFields: [field('recipient', 'Couple or recipient', 60), field('memory', 'First memory', 360, 'textarea'), field('secondMemory', 'Second memory', 360, 'textarea'), field('note', 'Closing note', 240, 'textarea')],
    theme: theme('sage', 'Sage album', '#edf3ec', '#fffdf9', '#28232d', 'display'),
    demoContent: {
      recipient: 'Rhea & Kabir',
      memory: 'The first dance, the quiet coffee, the way home always felt like coming back to you.',
      secondMemory: 'The Sunday market, the mismatched playlist, the way every ordinary errand became ours.',
      note: 'Here is to every little moment still waiting for us. Happy anniversary.',
    },
    customizationSettings: customization(['display', 'editorial', 'hand'], ['#587461', '#c78a36', '#633a5d']),
  },
  {
    id: 'tpl_forgiveness_note',
    slug: 'forgiveness-note',
    name: 'A gentle way back',
    category: 'forgiveness',
    description: 'A thoughtful apology unfolded one honest step at a time.',
    shortDescription: 'A pressed-flower note for naming it, owning it, and making it right.',
    previewImagePath: '/images/template-forgiveness-letter.jpg',
    previewImageAlt: 'A blank paper note with a pressed blue flower beside an open door',
    previewRoute: '/templates/forgiveness-note/demo',
    demoRoute: '/templates/forgiveness-note/demo',
    version: 1,
    publishedStatus: 'published',
    featured: false,
    addedOrder: 6,
    popularityRank: 12,
    interaction: 'Open an apology and explore three guided reflection steps.',
    accent: '#55758a',
    config: { theme: 'morning', layout: 'letter', accent: '#55758a' },
    configSchema: templateConfigSchema,
    contentSchema: forgivenessSchema,
    editableFields: [field('recipient', 'Recipient', 60), field('apology', 'Own your part', 300, 'textarea'), field('promise', 'Promise to listen', 300, 'textarea'), field('hope', 'A gentle way forward', 300, 'textarea')],
    theme: theme('morning', 'Morning blue', '#eef4f5', '#fffdf9', '#28232d', 'hand'),
    demoContent: {
      recipient: 'Aisha',
      apology: 'I’m sorry for the words I said in the heat of the moment. I can see how they hurt you, and I do not want to hide behind a quick excuse.',
      promise: 'I want to listen without interrupting and understand what you need before I decide what comes next.',
      hope: 'I hope we can find a gentle way forward, at a pace that feels kind to both of us.',
    },
    customizationSettings: customization(['display', 'hand', 'editorial'], ['#55758a', '#78917d', '#633a5d']),
  },
  {
    id: 'tpl_love_letter_pages',
    slug: 'love-letter-pages',
    name: 'Words worth keeping',
    category: 'love-letters',
    description: 'A handwritten love letter gathered into three tender pages.',
    shortDescription: 'A ribboned letter you can read one page at a time.',
    previewImagePath: '/images/template-love-letter.jpg',
    previewImageAlt: 'Layered cream letter pages tied with a burgundy ribbon and wax seal',
    previewRoute: '/templates/love-letter-pages/demo',
    demoRoute: '/templates/love-letter-pages/demo',
    version: 1,
    publishedStatus: 'published',
    featured: false,
    addedOrder: 7,
    popularityRank: 9,
    interaction: 'Turn through three handwritten letter pages with previous and next controls.',
    accent: '#8f3f58',
    config: { theme: 'burgundy', layout: 'letter', accent: '#8f3f58' },
    configSchema: templateConfigSchema,
    contentSchema: loveLetterSchema,
    editableFields: [field('recipient', 'Recipient', 60), field('opening', 'Opening page', 280, 'textarea'), field('middle', 'Middle page', 360, 'textarea'), field('closing', 'Closing page', 280, 'textarea')],
    theme: theme('burgundy', 'Burgundy ribbon', '#f7ece8', '#fffdf9', '#28232d', 'hand'),
    demoContent: {
      recipient: 'Meera',
      opening: 'My dearest Meera, I keep finding new reasons to love the life we are making together.',
      middle: 'It is in the way you notice the small things, the way you make room for my ideas, and the way home feels whenever you are in it.',
      closing: 'Whatever comes next, I want to keep choosing you—with honesty, patience, and a little more laughter. Always, your favorite person.',
    },
    customizationSettings: customization(['display', 'editorial', 'hand'], ['#8f3f58', '#c49a45', '#633a5d']),
  },
  {
    id: 'tpl_friendship_note',
    slug: 'friendship-note',
    name: 'You make it brighter',
    category: 'friendship',
    description: 'A pocket-sized friendship note with a little joy to shuffle through.',
    shortDescription: 'Three favorite things about your person, one shuffle at a time.',
    previewImagePath: '/images/template-friendship-note.jpg',
    previewImageAlt: 'Three friends laughing together with paper hearts and confetti',
    previewRoute: '/templates/friendship-note/demo',
    demoRoute: '/templates/friendship-note/demo',
    version: 2,
    publishedStatus: 'published',
    featured: false,
    addedOrder: 8,
    popularityRank: 7,
    interaction: 'Shuffle through three local friendship notes and see each one announced.',
    accent: '#39745b',
    config: { theme: 'mint', layout: 'card', accent: '#39745b' },
    configSchema: templateConfigSchema,
    contentSchema: friendshipSchema,
    editableFields: [field('recipient', 'Friend', 60), field('laugh', 'The laugh', 240, 'textarea'), field('listen', 'The listener', 240, 'textarea'), field('remember', 'The reminder', 240, 'textarea')],
    theme: theme('mint', 'Mint scrapbook', '#eaf4ef', '#fffdf9', '#28232d', 'hand'),
    demoContent: {
      recipient: 'My favorite person',
      laugh: 'You make the ordinary days brighter without even trying.',
      listen: 'You notice the little things and somehow remember them later.',
      remember: 'Thank you for being my person, my laughter, and my favorite part of the day.',
    },
    customizationSettings: customization(['display', 'hand'], ['#39745b', '#d96f86', '#633a5d']),
  },
  {
    id: 'tpl_festival_lights',
    slug: 'festival-lights',
    name: 'A little festival magic',
    category: 'festival',
    description: 'Light a diya and send a little warmth through the screen.',
    shortDescription: 'Golden diyas, marigolds, and a wish for a brighter season.',
    previewImagePath: '/images/template-festival-lights.jpg',
    previewImageAlt: 'Glowing clay diyas and marigold flowers in warm golden light',
    previewRoute: '/templates/festival-lights/demo',
    demoRoute: '/templates/festival-lights/demo',
    version: 1,
    publishedStatus: 'published',
    featured: true,
    addedOrder: 9,
    popularityRank: 3,
    interaction: 'Light or blow out a diya to reveal a festival wish.',
    accent: '#9a681d',
    config: { theme: 'marigold', layout: 'card', accent: '#9a681d' },
    configSchema: templateConfigSchema,
    contentSchema: festivalSchema,
    editableFields: [field('recipient', 'Recipient', 60), field('greeting', 'Festival greeting', 120), field('wish', 'Festival wish', 240, 'textarea')],
    theme: theme('marigold', 'Marigold light', '#fff8e8', '#fffdf9', '#28232d', 'display'),
    demoContent: {
      recipient: 'Nisha',
      greeting: 'May this season fill your home with light.',
      wish: 'Wishing you a festival full of warm company, sweet moments, and a little extra sparkle.',
    },
    customizationSettings: customization(['display', 'hand', 'editorial'], ['#9a681d', '#d96f86', '#633a5d']),
  },
  {
    id: 'tpl_congratulations_confetti',
    slug: 'congratulations-confetti',
    name: 'Big news, lovely news',
    category: 'congratulations',
    description: 'A bright little ceremony for a new job, a big win, or good news.',
    shortDescription: 'A golden trophy and a confetti launch for someone’s big moment.',
    previewImagePath: '/images/template-congratulations.jpg',
    previewImageAlt: 'A golden trophy and colorful confetti on a bright blue background',
    previewRoute: '/templates/congratulations-confetti/demo',
    demoRoute: '/templates/congratulations-confetti/demo',
    version: 1,
    publishedStatus: 'published',
    featured: false,
    addedOrder: 10,
    popularityRank: 11,
    interaction: 'Launch a replayable confetti celebration and reveal the happy news.',
    accent: '#315f8a',
    config: { theme: 'confetti', layout: 'story', accent: '#315f8a' },
    configSchema: templateConfigSchema,
    contentSchema: congratulationsSchema,
    editableFields: [field('recipient', 'Recipient', 60), field('achievement', 'The big news', 160), field('message', 'Congratulations message', 280, 'textarea')],
    theme: theme('confetti', 'Bright confetti', '#eaf4ff', '#fffdf9', '#28232d', 'display'),
    demoContent: {
      recipient: 'Riya',
      achievement: 'You got the new job!',
      message: 'All that preparation and patience paid off. I cannot wait to hear every wonderful part of this next chapter.',
    },
    customizationSettings: customization(['display', 'hand'], ['#315f8a', '#f2b84b', '#a43f58']),
  },
  {
    id: 'tpl_celebration_invite',
    slug: 'celebration-invite',
    name: 'Come for the moment',
    category: 'invitations',
    description: 'An invitation with a little anticipation built in.',
    shortDescription: 'A beautiful envelope for gathering the people who matter.',
    previewImagePath: '/images/template-celebration-invite.jpg',
    previewImageAlt: 'A cream invitation envelope with blush flowers and a gold ribbon',
    previewRoute: '/templates/celebration-invite/demo',
    demoRoute: '/templates/celebration-invite/demo',
    version: 1,
    publishedStatus: 'published',
    featured: false,
    addedOrder: 11,
    popularityRank: 8,
    interaction: 'Unfold the invitation details and copy the complete fictional invitation.',
    accent: '#8c5a78',
    config: { theme: 'blush', layout: 'invitation', accent: '#8c5a78' },
    configSchema: templateConfigSchema,
    contentSchema: invitationSchema,
    editableFields: [field('recipient', 'Invitation label', 60), field('event', 'Event name', 120), field('details', 'Date, time, and place', 280, 'textarea')],
    theme: theme('blush', 'Garden invitation', '#f5eaf1', '#fffdf9', '#28232d', 'editorial'),
    demoContent: {
      recipient: 'You are invited',
      event: 'An evening of good food & great company',
      details: 'Saturday, 7:00 PM · The Garden Room · Come hungry, leave happy.',
    },
    customizationSettings: customization(['display', 'editorial', 'hand'], ['#8c5a78', '#c78a36', '#633a5d']),
  },
  {
    id: 'tpl_memory_game',
    slug: 'memory-game',
    name: 'Find your matching memory',
    category: 'games',
    description: 'A real little matching game for a quiet moment with a friend.',
    shortDescription: 'Flip, match, and reset a local eight-card memory game.',
    previewImagePath: '/images/template-memory-game.jpg',
    previewImageAlt: 'Eight patterned face-down memory cards and four colored tokens',
    previewRoute: '/templates/memory-game/demo',
    demoRoute: '/templates/memory-game/demo',
    version: 1,
    publishedStatus: 'published',
    featured: false,
    addedOrder: 12,
    popularityRank: 5,
    interaction: 'Play a complete local matching game with moves, matches, win state, and reset.',
    accent: '#5b4b8a',
    config: { theme: 'game', layout: 'game', accent: '#5b4b8a' },
    configSchema: templateConfigSchema,
    contentSchema: gameSchema,
    editableFields: [field('recipient', 'Player or recipient', 60), field('title', 'Game title', 100), field('message', 'Game instructions', 220, 'textarea'), field('winMessage', 'Win message', 240, 'textarea')],
    theme: theme('game', 'Card table', '#f0edf8', '#fffdf9', '#28232d', 'display'),
    demoContent: {
      recipient: 'You and your favorite person',
      title: 'Find your matching memory',
      message: 'Flip two cards at a time. Find all four pairs and see how few moves it takes.',
      winMessage: 'You found every pair. That is a very good memory indeed.',
    },
    customizationSettings: customization(['display', 'editorial'], ['#5b4b8a', '#39745b', '#c49a45']),
  },
  {
    id: 'tpl_surprise_ribbons',
    slug: 'surprise-ribbons',
    name: 'A surprise behind the ribbon',
    category: 'surprises',
    description: 'A magical gift-box moment where the ribbon chooses the surprise.',
    shortDescription: 'Pick a ribbon, open a little note, and keep the best part.',
    previewImagePath: '/images/template-surprise-box.jpg',
    previewImageAlt: 'An open purple gift box with ribbon, stars, and a sealed note',
    previewRoute: '/templates/surprise-ribbons/demo',
    demoRoute: '/templates/surprise-ribbons/demo',
    version: 1,
    publishedStatus: 'published',
    featured: true,
    addedOrder: 13,
    popularityRank: 13,
    interaction: 'Choose one of three ribbons to reveal a different fictional surprise.',
    accent: '#765083',
    config: { theme: 'dream', layout: 'surprise', accent: '#765083' },
    configSchema: templateConfigSchema,
    contentSchema: surpriseSchema,
    editableFields: [field('recipient', 'Recipient', 60), field('clue', 'A little clue', 180, 'textarea'), field('first', 'Blue ribbon surprise', 240, 'textarea'), field('second', 'Golden ribbon surprise', 240, 'textarea'), field('third', 'Rose ribbon surprise', 240, 'textarea'), field('keep', 'The best part', 180, 'textarea')],
    theme: theme('dream', 'Dreaming purple', '#f3edf7', '#fffdf9', '#28232d', 'editorial'),
    demoContent: {
      recipient: 'Aarav',
      clue: 'There is a little something waiting behind one of these ribbons. Choose with your heart.',
      first: 'A slow Sunday, your favorite breakfast, and nowhere else to be.',
      second: 'A tiny adventure for just the two of you—no plan required.',
      third: 'A pocketful of happy memories, wrapped with love.',
      keep: 'The best surprises are the ones that feel like you.',
    },
    customizationSettings: customization(['display', 'editorial', 'hand'], ['#765083', '#c49a45', '#a43f58']),
  },
];

export const templates: TemplateDefinition[] = definitions;

export function getPublishedTemplates(): TemplateDefinition[] {
  return templates.filter((template) => template.publishedStatus === 'published');
}

export function getTemplateBySlug(slug: string): TemplateDefinition | undefined {
  return templates.find((template) => template.slug === slug && template.publishedStatus === 'published');
}

export function getTemplateById(id: string): TemplateDefinition | undefined {
  return templates.find((template) => template.id === id && template.publishedStatus === 'published');
}

export function getTemplateSummaries(): TemplateSummary[] {
  return getPublishedTemplates().map((template) => {
    const {
      contentSchema: _contentSchema,
      demoContent: _demoContent,
      configSchema: _configSchema,
      config: _config,
      customizationSettings: _settings,
      editableFields: _editableFields,
      theme: _theme,
      ...summary
    } = template;
    return {
      ...summary,
      categoryLabel: templateCategories.find((category) => category.id === template.category)?.label ?? template.category,
    };
  });
}

export function getTemplatesByCategory(category: string): TemplateSummary[] {
  return getTemplateSummaries().filter((template) => template.category === category);
}

export function validateTemplateContent(slug: string, content: DemoContent) {
  const template = getTemplateBySlug(slug);
  if (!template) return { success: false as const, error: 'Template not found' };
  const result = template.contentSchema.safeParse(content);
  if (!result.success) return { success: false as const, error: result.error.issues[0]?.message ?? 'Invalid template content' };
  return { success: true as const, content: result.data as Record<string, string>, template };
}

export function validateTemplateConfig(slug: string, config: unknown) {
  const template = getTemplateBySlug(slug);
  if (!template) return { success: false as const, error: 'Template not found' };
  const result = template.configSchema.safeParse(config);
  if (!result.success) return { success: false as const, error: result.error.issues[0]?.message ?? 'Invalid template configuration' };
  return { success: true as const, config: result.data, template };
}
