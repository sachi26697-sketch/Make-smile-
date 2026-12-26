// Phase 1 content module.
// Keep this shape stable so a future admin repository can replace it without
// changing the landing page components. This is local content, not a fake CMS.
export const homepageContent = {
  navigation: {
    home: { label: 'Home', href: '/' },
    explore: { label: 'Explore', href: '/templates' },
    categories: { label: 'Categories', href: '/#categories' },
    pricing: { label: 'Pricing', href: '/pricing' },
  },
  hero: {
    eyebrow: 'Interactive memories, made personal',
    title: 'Make Every',
    titleAccent: 'Moment Special.',
    description:
      'Turn birthdays, big questions, and little everyday joys into beautiful interactive websites. Choose a feeling, make it yours, and share a memory that stays with them.',
    primaryCta: { label: 'Explore Templates', href: '/templates' },
    secondaryCta: { label: 'Try a little joy', href: '/templates/birthday-bloom/demo' },
    image: '/images/hero-celebration.jpg',
    imageAlt: 'Two friends laughing together with flowers and golden confetti',
    note: 'A little joy, just for you.',
    badge: 'Made to be shared',
  },
  featured: {
    eyebrow: 'A little inspiration',
    title: 'Find the feeling behind the moment.',
    description:
      'From a first hello to a forever question, start with a thoughtful experience and make every word your own.',
    templateSlugs: ['proposal-letter', 'birthday-bloom', 'festival-lights'],
  },
  categories: {
    eyebrow: 'For every kind of feeling',
    title: 'What are you celebrating?',
    description: 'Pick a category and discover a starting point, not a finished story.',
  },
  howItWorks: {
    eyebrow: 'Simple by design',
    title: 'From a feeling to a memory in three little steps.',
    steps: [
      {
        number: '01',
        title: 'Find your feeling',
        description: 'Browse original interactive templates and try every demo—no account needed.',
      },
      {
        number: '02',
        title: 'Make it personal',
        description: 'In a later phase, choose the words, colors, and little details that make the moment yours.',
      },
      {
        number: '03',
        title: 'Share the smile',
        description: 'Publish a unique website and invite someone to open a memory with a link or QR code.',
      },
    ],
  },
  gallery: {
    eyebrow: 'The template edit',
    title: 'Something special for every story.',
    description: 'Each card opens a real, interactive demo. Search the full marketplace or take a look around before you make it yours.',
  },
  benefits: {
    eyebrow: 'Why MAKE SMILE',
    title: 'Less scrolling. More feeling.',
    quote: 'The best messages are the ones that sound like you.',
    items: [
      {
        title: 'Try before you commit',
        description: 'Every sample experience is open to visitors, so you can explore without signing up.',
      },
      {
        title: 'Personal, never generic',
        description: 'A reusable design system with room for the names, words, colors, and memories that matter.',
      },
      {
        title: 'Made for the little screen',
        description: 'Thoughtful mobile-first layouts, gentle motion, and sharing that works beyond the desktop.',
      },
    ],
  },
  pricing: {
    eyebrow: 'A little time to make it yours',
    title: 'One-time plans. No endless subscription.',
    description: 'Choose the amount of editing time that feels right. Future access requires verified payment; creating an account alone does not unlock editing.',
    note: 'Plan preview only. Checkout and the visual editor are not enabled in this preview; creating an account does not grant access.',
    plans: [
      { id: '1_day', name: '1 Day', price: '₹299', duration: '24 hours', description: 'A quick, thoughtful wish.', featured: false },
      { id: '7_days', name: '7 Days', price: '₹499', duration: '168 hours', description: 'Time to make it feel just right.', featured: true },
      { id: '1_month', name: '1 Month', price: '₹999', duration: '30 days', description: 'A whole month of little details.', featured: false },
    ],
  },
  faq: {
    eyebrow: 'A few good questions',
    title: 'Before you make a little magic.',
    items: [
      {
        question: 'Can I try a template without an account?',
        answer: 'Yes. Every template card on this page opens a real interactive demo, and browsing never requires a login.',
      },
      {
        question: 'What can I make personal?',
        answer: 'The intended editor will let you shape the names, messages, colors, and approved media for your occasion. The visual editor is a later phase; this phase is the discovery experience.',
      },
      {
        question: 'Are the plans subscriptions?',
        answer: 'No. The three plans are one-time editing windows: 24 hours, 168 hours, or 30 days. The prices shown here are a preview, not an active checkout.',
      },
      {
        question: 'How will I share a finished website?',
        answer: 'Publishing provides a unique public link while access is active. Recipients do not need an account, and the link is disabled at expiry.',
      },
      {
        question: 'What happens when editing time ends?',
        answer: 'The intended lifecycle revokes editing, disables the published site, and queues project media and data for audited deletion while keeping the user account separate.',
      },
    ],
  },
} as const;

export type HomepageContent = typeof homepageContent;
