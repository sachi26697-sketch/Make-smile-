# Changelog

All notable changes to MAKE SMILE are documented here. Dates use UTC. Phase 0 entries describe design artifacts, not deployed features.

## [Phase 6 publishing and QR] — 2026-12-25

### Added

- Added owner/entitlement-checked publish and QR routes, high-entropy slugs, canonical URL validation, immutable approved snapshots, owner/public sharing pages, and `/s/[slug]` public delivery.
- Added strict public snapshot parsing, public-safe settings projection, request-time availability/expiry handling, exact public media-reference checks, and published-media deletion guards.
- Added responsive dashboard/editor sharing UI, PNG/SVG QR generation with the installed `qrcode` dependency, and focused publishing/QR unit tests.
- Added `supabase/tests/phase6_publishing_verification.sql` and a combined rollback-only Phase 6 SQL behavior probe covering snapshot creation, owner metadata, cross-user denial, media deletion protection, expiry, and deleted-publication non-resurrection.
- Hardened the editor against duplicate in-flight publishes and ensured an older publish response cannot mark newer edits saved. Dashboard fallback now reports unavailable publishing state instead of guessing.

### Verified

- Typecheck and production build pass; **130 unit tests across 25 files** pass; focused Phase 5/6 suites pass **31/31**.
- The combined rollback-only SQL probe returned `phase6_publishing_verification_passed`; follow-up queries found zero new helper functions and zero disposable fixture rows.
- Historical 112 Playwright tests predating Phase 6 remain recorded. Focused desktop/mobile Chromium checks against the local mock passed active/expired rendering, canonical metadata, QR controls, and private-field exclusion; these are not live Supabase results.

### Remaining limits

- `20261226060000_phase6_publishing.sql` and `20261226050000_phase5_entitlement_window.sql` are unapplied local drafts. No migration deployment, real Supabase/Auth/Storage/payment journey, full Phase 6 E2E run, production deployment, or launch approval has occurred.

## [Phase 4 visual editor/developer studio] — 2026-12-25

### Added

- Added the schema-driven three-panel visual studio for all 13 initial templates, with responsive desktop/tablet/mobile preview, selected-element inspection, content/media/design/motion/music/button controls, and section management.
- Added private draft creation, owner/entitlement-checked project APIs, debounced autosave, manual save/status, local draft recovery, undo/redo, immutable version history/restore, and owner-only private preview.
- Added approved image/audio upload and validation, crop/reorder/remove/delete controls, private media delivery, guarded asset deletion, and safe local button actions without arbitrary JavaScript or HTML.
- Added Phase 4 catalog/editor/payload/deletion/Storage/version-history migrations, including direct-Storage active-entitlement checks, uploaded-object existence validation, and titled snapshot/restore behavior.
- Added locked anonymous studio previews and pricing CTAs; template detail copy now links to the implemented editor instead of saying it is unavailable.
- Added validation and server-rendered preview coverage for every editable field, locked-studio/responsive browser tests, migration regression tests, and a rolled-back Phase 4 Storage verification script.
- Updated the brain, README, status, roadmap, API, security, testing, and related domain documentation.

### Fixed

- Corrected the payload-guard JSON key alias (`jsonb_object_keys ... AS keys(key)`) and verified valid/default payloads for all 13 templates plus unknown-field rejection.
- Scoped streamed/hidden studio and pricing browser assertions so the full production suite is stable.
- Kept failed autosaves visible instead of automatically retrying a queued autosave, while preserving an explicit queued manual save; asset deletion now removes Storage bytes before metadata so failures remain retryable.
- Restored the pricing contract that future access requires verified payment.

### Verified

- Typecheck and optimized production build pass; **46 pages** are generated.
- **65 unit tests across 15 files** pass.
- **112 Playwright tests** pass against the rebuilt production server across desktop and mobile Chromium.
- Remote catalog/editor/payload/Storage/version-history state was inspected; rolled-back Storage and version-history verification passed, including active, cross-user, missing-object, existing-object, expired-entitlement, titled snapshots, and title/content restoration cases.

### Remaining limits

- Real Auth, verified payment/entitlement, Storage API, email, payment, publishing, QR, expiry/deletion workers, CI, and production deployment remain unverified or unimplemented.
- A real isolated owner with a verified unexpired entitlement is still required for successful authenticated editor and media round-trips. SQL-role verification is not a live account test.

## [Phase 3 identity/data foundation and verification] — 2026-12-25

### Added

- Added four versioned Supabase migrations for the identity, catalog, project, payment/entitlement, asset, publication, lifecycle, settings, support, and audit foundation, including RLS, Storage buckets/policies, and authorization helpers.
- Added the rolled-back `supabase/tests/phase3_rls_verification.sql` verification script; its SQL-role/claim assertions passed on the connected project with sampled fixtures cleaned up.
- Added Auth/session, same-origin, service-client, asset-validation, and origin regression coverage.

### Fixed

- Replaced forwarded-host trust with Host-based same-origin checks and preserved the public request origin in Auth confirmation/sign-out redirects instead of the internal `0.0.0.0` URL.
- Limited non-Secure cookie exceptions to explicit loopback HTTP URLs and added production cookie security regression tests.
- Scoped browser assertions to visible Next.js content so hidden streamed copies cannot cause intermittent marketplace, interaction, or reduced-motion failures.

### Verified

- Typecheck and optimized production build pass; 44 static pages are generated.
- **54 unit tests across 12 files** pass.
- **106 Playwright tests** pass against the rebuilt production server across desktop and mobile Chromium.
- Focused repeated runs pass for marketplace pagination and the memory game (40/40 across desktop/mobile) and reduced motion (40/40 desktop/mobile).

### Remaining limits

- Live Auth, REST, Storage API, cookie-refresh, and email journeys are not verified. SQL-role/RLS simulation is not a live account test.
- At that Phase 3 milestone, direct-client Storage writes still needed active-entitlement enforcement, and asset registration still needed object-existence validation; the later Phase 4 Storage migration addresses both.
- At that Phase 3 milestone, payments, the visual editor, publishing, QR, expiry/deletion workers, admin, CI, and production deployment remained unimplemented or unauthorized; the later Phase 4 entry records the editor work.

## [Phase 0] — 2026-12-25

### Added

- Added `brain.md` and the complete required Phase 0 documentation set.
- Added `docs/research/PHASE_0_RESEARCH.md` with reference analysis, official documentation sources, limitations, dependencies, and open decisions.
- Added `TECHNICAL_ARCHITECTURE.md` and `DATABASE_SCHEMA.md`, including a Mermaid database ER diagram at `docs/database/er-diagram.mmd`.
- Added `FOLDER_STRUCTURE.md` with the planned Next.js, Supabase, testing, and documentation layout.
- Added `SECURITY.md` and `docs/security/threat-model.md`.
- Added `docs/ROADMAP.md`, `docs/IMPLEMENTATION_CHECKLIST.md`, and `docs/RISK_COST_ANALYSIS.md`.
- Added `.gitignore` and placeholder-only `.env.example`.

### Not implemented

- No application source, template demos, authentication, database migrations, payments, editor, publishing, QR generation, scheduled jobs, admin panel, or deployment were implemented.

## [Phase 2 marketplace] — 2026-12-25

### Added

- Added a 13-template extensible registry with strict content/configuration schemas, editable-field contracts, themes, versions, preview routes, and curated marketplace ordering.
- Added `/templates`, standalone `/templates/[slug]` detail pages, and 13 anonymous read-only demo routes with fictional sample data.
- Added search, category filters, featured/recent/popular/name sorting, responsive cards, and six-card pagination.
- Added distinct interactions including a heartbeat, three-act proposal, album pages, guided apology, paged love letter, friendship shuffle, confetti, ribbon choices, and a complete local matching game.
- Added seven optimized template preview images and responsive/reduced-motion styling in `src/app/experiences.css`.

### Verified

- Type checking and the optimized production build pass; 36 pages are generated.
- All 33 unit tests across six files pass.
- All 98 Playwright tests pass against development and all 98 pass against the production build.
- All 266 responsive viewport combinations pass across desktop and mobile Chromium projects.
- Production HTTP smoke checks and security headers pass.

### Not implemented at that milestone

- The visual editor, publishing, payments, QR, real Supabase projects/migrations/RLS/Storage, expiry/deletion jobs, admin, CI, and Vercel deployment remained incomplete or unauthorized at the Phase 2 milestone. The final Phase 2 marketplace scope awaits user approval; the later Phase 3 foundation entry above records the subsequent work.

## [Phase 1 public foundation] — 2026-12-25

### Added

- Added the runnable Next.js App Router foundation, original public design, pricing preview, optional Supabase browser/server clients, Auth routes, and dashboard shell.
- Added the initial six local interactive template demos with strict Zod content validation and allowlisted renderers; Phase 2 expanded these to 13.
- Added permanent Vitest and Playwright suites; the initial 30 unit tests and 52 browser tests included reduced motion and 140 responsive viewport checks.
- Added blank-only `.env.example` values so an unfinished environment copy cannot enable optional services.

### Changed

- Replaced Framer Motion with native CSS/IntersectionObserver interactions and removed the animation dependency.
- Optimized seven JPEGs from 1,603,274 to 1,241,218 bytes without changing dimensions.
- Clarified that pricing is a preview, checkout is disabled, and account creation alone does not grant editing access.

### Fixed

- Removed the 360px category-scroller overflow and preserved horizontal category scrolling.
- Closed the mobile menu after same-page anchor navigation and retained Escape-to-close behavior.
- Restricted demo generation to the published registry routes; unknown demos return a real 404.

### Verified

- Type checking and optimized production build pass.
- All 52 Playwright tests pass against development and the production build.
- Production public routes return 200, unknown demos return 404, and anonymous dashboard access returns a 307 login redirect.
- A 135-file `detect-secrets` source scan reported zero potential findings.

### Not implemented at that milestone

- Real Supabase projects, migrations, RLS, Storage, verified account journeys, CI, payments, editor, publishing, QR, expiry/deletion jobs, admin, and deployment remained incomplete or unauthorized at the Phase 1 milestone. See the later Phase 3 entry for the current foundation status.
