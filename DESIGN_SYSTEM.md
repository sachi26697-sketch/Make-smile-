# Design System

**Status:** Phase 1 public, Phase 2 marketplace/demo, Phase 4 visual-studio, and Phase 6 publishing/sharing visual languages are implemented with handcrafted global CSS. Production expiry/deletion visual journeys and external deployment remain verification gates.

## 1. Brand idea

MAKE SMILE should feel like a warm, personal memory card brought to life—not a generic AI dashboard and not a copy of the reference proposal site.

**Personality:** warm, expressive, thoughtful, celebratory, and trustworthy.

**Visual motif:** editorial typography, paper-like surfaces, fine line accents, and restrained celebratory details.

**Voice:** clear and human; short labels, honest status, no false urgency.

## 2. Color tokens

The implemented tokens live in `src/app/globals.css`; the table records the Phase 1 public palette.

| Token | Value | Use |
| --- | --- | --- |
| `ink` | `#28232D` | Primary text and high-contrast surfaces |
| `paper` | `#FFF9F2` | Main background |
| `surface` | `#FFFDF9` | Cards and editor panels |
| `coral` | `#E85D75` | Primary celebratory accent |
| `marigold` | `#F2B84B` | Secondary warm accent |
| `mint` | `#BFE3D0` | Success/supporting accent |
| `plum` | `#633A5D` | Template-specific depth and links |
| `muted` | `#6E6673` | Secondary text on light surfaces |
| `danger` | `#A93232` | Destructive actions and errors |

Template themes may introduce additional palettes, but text/background combinations must meet contrast requirements. Do not use low-contrast pastel text on white or color alone for status.

## 3. Typography

Implemented pairing:

- **Display:** Fraunces, for occasion titles and editorial emphasis.
- **Body/UI:** Manrope, for readable interface and form text.
- **Accent/handwriting:** DM Serif Display and Caveat through self-hosted `@fontsource` packages.
- **Fallback:** a system serif/sans stack that preserves layout if webfonts cannot load.

Font files are self-hosted through Fontsource, so there is no build-time Google Fonts fetch. Review licenses before adding more font packages; do not add one solely for decoration.

Type scale starting points:

| Role | Desktop | Mobile |
| --- | --- | --- |
| Display | 56–72 px | 36–44 px |
| Section title | 32–40 px | 26–30 px |
| Card title | 22–26 px | 20–22 px |
| Body | 18 px | 16–18 px |
| Caption | 14 px | 13–14 px |

## 4. Spacing, shape, and elevation

- Base spacing unit: 4 px; common values 4, 8, 12, 16, 24, 32, 48, 64.
- Cards: 16–24 px radius; buttons: 12–16 px radius; inputs: 10–12 px radius.
- Use borders and soft shadows sparingly; avoid a uniform stack of floating cards.
- Content max width for reading: approximately 65–75 characters.
- Editor panels may be denser than public reading pages but remain touch-friendly.

## 5. Components

### Button

- Primary: coral/plum background with accessible foreground and a clear pressed state.
- Secondary: outlined surface with visible focus.
- Destructive: danger color plus explicit confirmation text.
- Include icon + text where an icon alone would be ambiguous.

### Template card

- Preview image with a stable aspect ratio and meaningful alt text.
- Name, category, short description, and **Try demo** link.
- No fake rating, fake popularity count, or unsupported badge.

### Form field

- Persistent label, helper text, inline error, and valid/invalid state.
- Character limits and allowed media types shown before upload.
- Error messages explain how to recover.

### Status badge

Use text plus color for `draft`, `published`, `expired`, `disabled`, `deleting`, and `deleted`.

### Dialog

- Focus trapped and restored, labelled title, escape/close behavior, and destructive confirmation.
- Explain consequences before **Delete All My Project Data** or account deletion.

## 6. Motion tokens

- Entrance/disclosure: short native CSS opacity/transform animations; the hero uses a slightly longer 800 ms entrance.
- Exit: immediate React state removal or a native CSS transition where exit is meaningful; no Framer Motion `AnimatePresence` dependency.
- Tap feedback: subtle scale/opacity, never a large layout shift.
- Reduced motion: animation disabled, confetti hidden, automatic scrolling, and no invisible end states.
- Avoid continuous animation behind reading content.

## 7. Iconography and imagery

- Use a small consistent line-icon set with accessible labels.
- User images are optimized and cropped with a safe focal point; never stretch them.
- Template preview images must represent the actual demo rather than unrelated stock imagery.
- Do not copy reference-site images or branding.

## 8. Template theming contract

Templates may customize approved color, typography, layout, and interaction settings through `customization_settings`. They cannot inject arbitrary CSS/HTML, executable code, external tracking scripts, or unapproved components. The MAKE SMILE share header and expiry/disclosure behavior remain consistent.

## 9. Design review checklist

- [ ] Original MAKE SMILE identity is visible without copying the reference.
- [ ] Mobile reading order and touch targets are intentional.
- [ ] Color contrast and reduced-motion behavior are tested.
- [ ] Empty/error/success/expired states use the same visual language.
- [ ] Fonts, images, icons, and templates have approved licenses and sources.
