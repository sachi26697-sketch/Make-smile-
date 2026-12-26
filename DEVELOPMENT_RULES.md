# Development Rules

These rules apply to every future MAKE SMILE change. They are intentionally stricter than a typical prototype because payments, expiry, privacy, and user media are part of the product.

## 1. Phase and truthfulness

- Work only on the assigned Arena branch. Do not switch, rename, or push to another branch.
- Phase 0 is complete and the Phase 1 public foundation is accepted. The user authorized the Phase 2 marketplace/template-library/demo scope on 2026-12-25; that scope remains subject to explicit approval. Phase 3–6 application code and local migration drafts exist, but live external journeys, Phase 5/6 migration deployment, and launch are not verified or approved. The earlier editor authorization does not authorize publishing migration deployment or production launch.
- Distinguish **decided**, **proposed**, **planned**, **implemented**, and **verified in production** as defined in `brain.md`.
- Never describe a planned route, template, API, payment, job, or admin screen as complete without code and tests.
- Do not create placeholder pages that imitate finished functionality.
- Update `PROJECT_STATUS.md`, `CHANGELOG.md`, and the relevant domain document in the same change as implementation.

## 2. Research and decisions

- Research current official documentation before selecting an API or claiming a capability.
- Record source URL, research date, limitations, and any version-sensitive behavior in the relevant document.
- Do not invent Supabase, Razorpay, Vercel, email, QR, or deployment capabilities.
- Pin dependency versions during implementation and review breaking changes. Do not mix incompatible Supabase SSR or animation conventions.
- Explain major architectural decisions in the relevant document and, where useful, an architecture decision record.

## 3. Product and UX

- Keep the catalog and complete demos accessible without authentication.
- Build mobile-first. Test small screens, touch targets, keyboard navigation, zoom, and reduced motion.
- Use the original MAKE SMILE identity. The reference site is an interaction research input, not a design or code template.
- Avoid generic AI-generated default UI: no copied landing-page formula, decorative gradient-card grid, or unexamined stock layout.
- Use real content states: loading, empty, error, success, expired, disabled, and deleted. Never fake a successful action.
- Preserve user content and provide clear confirmation before destructive actions.

## 4. Security and privacy

- Never commit `.env` files, service role keys, Razorpay key secrets, webhook secrets, private keys, or credentials.
- Only variables with an intentional public prefix may reach browser code. Server-only clients must live behind server boundaries.
- Enable RLS on every exposed table and pair RLS with least-privilege grants. Test both allowed and denied operations.
- Do not trust browser-supplied user IDs, roles, prices, payment status, publication status, or expiry timestamps.
- Use verified Supabase Auth identity on the server. Do not trust `getSession()` for server authorization.
- Keep user media in private Storage. Do not make a private draft bucket public for convenience.
- Validate and sanitize all template JSON and user content. Do not execute arbitrary JSON as code or render unsanitized HTML.
- Log only the minimum operational metadata. Never log raw payment webhook bodies, signatures, secrets, card data, or private project content.
- Deletion must use the Storage API for objects, not direct SQL deletion of `storage.objects`.

## 5. Payments and lifecycle

- Create Razorpay orders on the server using amounts stored in the database, in INR paise.
- Verify checkout signatures on the server using the order ID from the database.
- Grant editing access only after verified successful payment; webhooks and checkout callbacks must be idempotent.
- Verify webhook signatures against the raw request body and deduplicate by provider event ID.
- Enforce expiry on every protected request and public share/media request; a cron job is not the only enforcement mechanism.
- Make deletion jobs retryable and idempotent. Disable access before attempting irreversible cleanup.
- Keep account deletion independent from project deletion.

## 6. Template engine and editor

- Use one registry and one configuration-driven editor. Template-specific code is limited to approved renderers and interaction components.
- Every template definition must include ID, name, category, description, preview image, demo route, configuration, editable content schema, customization settings, and published status.
- Validate content against the editable schema on both client and server.
- Use an allowlisted component/action registry; never evaluate user-provided code.
- Preview and published rendering must use the same renderer pipeline.
- Do not add a separate editor for each template.

## 7. Dependencies and code organization

- Use the requested stack first. Add a library only when it solves a real problem and the need is documented.
- Prefer small, typed modules over large route files or a new abstraction for every template.
- Keep server-only code out of client module graphs.
- Preserve the documented global CSS design tokens; Tailwind v4 PostCSS is configured for future utility styling, but the current interface uses handcrafted CSS classes. Use native CSS/IntersectionObserver for current interactions; any future animation library requires a documented need and reduced-motion coverage.
- Follow the planned structure in `FOLDER_STRUCTURE.md`; do not scatter routes or database logic across the repository.

## 8. Testing and delivery

- Add unit tests for pure business rules, integration tests for database/payment/lifecycle behavior, and Playwright tests for critical user journeys.
- Include RLS allow/deny tests, payment signature/webhook tests, expiry tests, deletion retry tests, mobile tests, and accessibility checks.
- Run formatting, type checking, tests, and a production build before marking an implementation complete.
- Use Preview deployments for validation and promote only reviewed changes. Never deploy live credentials through source code.
- Keep generated artifacts, databases, media, and large datasets out of Git unless an explicit external-storage convention is approved.

## 9. Documentation

- API contracts belong in `API_DOCUMENTATION.md`; database changes belong in `DATABASE_SCHEMA.md` and versioned migrations when implementation begins.
- Record security-relevant changes in `SECURITY.md` and the threat model.
- Record expiry/deletion behavior in `ACCESS_EXPIRY.md` and `AUTO_DELETION.md`.
- Do not skip documentation because a feature is small.
