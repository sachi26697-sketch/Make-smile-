# UI/UX Guidelines

**Status:** The public landing, marketplace, template detail, auth setup states, pricing preview, read-only demos, Phase 4 editor, and local Phase 6 publishing/sharing screens are implemented. Public demos and focused publishing/mock browser checks have local coverage; authenticated editor and real publishing/expiry/deletion journeys still need real-account and production verification.

## 1. Reference-site learning

The public page at `https://will-she-say-yes.vercel.app/` was reviewed as an interaction reference. Its observable content includes a proposal countdown, a locked photo reveal, a tap-to-send-courage interaction, voting dots, proposal tips, WhatsApp sharing, a gift-fund area using Razorpay, and wish/gift presentation. The page is a focused, content-led social experience.

MAKE SMILE will learn from those engagement patterns—clear narrative, immediate feedback, easy sharing, and meaningful interaction—without copying its source code, branding, exact layout, or proposal-specific content. A browser-based visual/interaction audit is still required before final design sign-off; the text extraction does not prove every animation or responsive behavior.

## 2. Original product direction

Use a **warm editorial memory-card** direction:

- A catalog of tactile, handcrafted-looking template cards rather than a generic SaaS dashboard.
- Large, readable occasion titles and a short narrative before calls to action.
- Warm paper textures, restrained confetti/line accents, and template-specific color palettes.
- Consistent MAKE SMILE navigation and share controls across templates.
- No copied reference logo, proposal wording, stock photo arrangement, or exact page structure.

The design system in `DESIGN_SYSTEM.md` defines the tokens and constraints.

## 3. Mobile-first layout

- Design at a 360–390 px viewport first, then expand to tablet and desktop.
- Use a single-column reading flow for demos and published memories.
- Keep primary actions in the normal document flow; avoid hover-only actions and fixed bottom bars that obscure content.
- Use a responsive catalog grid only when cards have enough content to benefit from it.
- Test 320 px width, 200% zoom, landscape phones, touch input, and long user-generated text.
- Use semantic headings, lists, buttons, links, forms, and landmarks rather than clickable generic containers.

## 4. Core screens and states

### Catalog

- Clear title, tagline, category filters, and template cards with preview image, name, description, and **Try demo** action.
- Real loading, empty, error, and no-results states.
- No login wall before a demo.

### Template demo

- Sample content is visibly identified as a demo where appropriate.
- Complete intended interaction, not a static screenshot or disabled button.
- Share and purchase actions are secondary to experiencing the demo.
- Reduced-motion users receive a stable, readable equivalent.

### Editor

- A three-region layout on larger screens: schema fields, live preview, and project actions.
- On mobile, use tabs or a clear field/preview switch without losing draft state.
- Show validation beside the relevant field, save status, and recovery from failed saves.
- Destructive actions require explicit confirmation and an explanation of expiry/deletion consequences.

### Publish and share

- Show the canonical public URL and a scannable QR code only after publication succeeds.
- Provide copy-link and native share actions where supported.
- Clearly show publication status, expiry time, and what happens next.
- Never show a QR code for a failed or disabled publication as though it were active.

### Expiry and deletion

- Use plain language: editing has ended, the shared site is disabled, and project data is being permanently deleted.
- Provide the account dashboard and support path without implying that data can be restored after permanent deletion.
- Manual deletion and account deletion are separate, confirmed actions.

## 5. Interaction and animation

- Use native CSS transitions/keyframes and IntersectionObserver for the current client interactions; Framer Motion is not installed.
- Prefer short opacity/transform transitions for entrance, disclosure, and feedback.
- Respect `prefers-reduced-motion` with a global media query; keep content visible, disable decorative animation/confetti, and use automatic scrolling.
- Do not autoplay video, parallax, infinite confetti, or large layout motion by default.
- Ensure reduced-motion mode never leaves content invisible or a button unusable.
- Provide immediate pressed/disabled/pending feedback for taps and form submissions.

## 6. Accessibility requirements

- WCAG 2.2 AA is the target for critical flows.
- Minimum readable body text, logical focus order, visible focus indicators, labelled inputs, and error announcements.
- Touch targets should be at least 44×44 CSS px where practical.
- Do not rely on color alone to communicate payment, publication, expiry, or validation state.
- Provide text alternatives for meaningful preview images and decorative-image handling.
- Test keyboard-only editing, dialogs, QR/share actions, and screen-reader announcements.

## 7. Content and trust

- Use plain, warm language; avoid dark patterns, false urgency, or misleading countdowns.
- Show the exact plan price and duration before payment.
- Clearly distinguish **draft**, **preview**, **published**, **expired**, **disabled**, and **deleted**.
- Explain that deletion is permanent and that backups/third-party caches may have separate retention limits.
- Do not collect visitor names, messages, votes, or payment details for a demo unless that behavior is explicitly implemented and disclosed.

## 8. UX acceptance checklist

- [x] Every public template demo works without login in desktop and mobile Chromium automated coverage; Safari/WebKit remains unverified.
- [x] Every implemented primary marketplace/demo action has a verified success/fallback state.
- [ ] Verify the remaining real Auth, payment, editor, publishing, expiry, and deletion actions with isolated real services and accounts.
- [ ] Editor works with keyboard, touch, and reduced motion.
- [ ] Publish success produces a real active URL and scannable QR code.
- [ ] Expiry immediately communicates disabled access and does not leave a fake active page.
- [ ] Manual project deletion and account deletion are distinct and confirmed.
- [ ] No placeholder page or nonfunctional control is presented as complete.
