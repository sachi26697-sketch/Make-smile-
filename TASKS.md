# Tasks

**Status convention:** `[x]` means the scoped code, tests, and documentation are complete locally. `[ ]` means the task remains unfinished or requires an external service, real-account verification, or explicit approval. Historical phase labels are retained for traceability.

**Current phase:** Phase 5/6/7 SQL is applied on Make smile, including the Phase 6 access-window correction and two Phase 7 corrective migrations. Targeted Phase 7 rollback probes passed; the current edited Phase 5/6 fixture files have not been rerun in full. Smile Creation still needs a schema-compatible apply review because its independent `sc` schema is incompatible with these migrations. Live external journeys, production deployment, and launch remain open.

## Approval gate

- [x] User approves Phase 0 and authorizes Phase 1 foundation work.
- [x] User reviews and accepts the Phase 1 public scope on 2026-12-25.
- [x] User authorizes Phase 2 marketplace, template-library, and demo work on 2026-12-25.
- [ ] User approves the completed Phase 2 marketplace/demo scope.
- [x] User explicitly authorizes the earlier Phase 4 visual editor/developer studio work.
- [ ] User separately authorizes publishing migration/deployment/launch; local Phase 6 implementation does not grant that approval.
- [ ] User selects the transactional email provider and verified sender domain.
- [ ] User approves the minimized payment/audit retention policy with the appropriate owner/legal review.
- [x] User accepts the initial six-template public catalog and sample content.
- [x] Upload limits and approved media signatures are implemented (10 MB; JPEG/PNG/WebP/AVIF images and MP3/WAV/OGG audio); moderation and future multiplayer scope remain open.
- [ ] User confirms or renames the GitHub repository to `make-smile`.

## Phase 0 — Research and architecture (complete)

- [x] Review the reference page's public content and record observable interaction patterns without copying it.
- [x] Research official Next.js, Supabase, Razorpay, Vercel, Motion, QR, and testing documentation.
- [x] Write product requirements, original design direction, reusable template/editor architecture, database model/RLS/ER source, and authentication/payment/publishing/expiry/deletion/security/SEO/API/testing/deployment designs.
- [x] Write the roadmap, phase-wise checklist, folder structure, placeholder environment template, and risk/cost analysis.
- [x] Record open decisions instead of inventing capabilities or claiming implemented features.

## Phase 1 — Foundation (public scope accepted; external services incomplete)

- [x] Pin installed Next.js, React, Tailwind, Supabase SSR, Zod, Vitest, and Playwright versions; use native CSS/IntersectionObserver instead of Framer Motion.
- [x] Create the Next.js App Router foundation, TypeScript configuration, Tailwind setup, and original design tokens.
- [ ] Create isolated development and test Supabase projects; configure Auth, Storage, and environment separation. A connected project exists, but environment isolation is not verified.
- [x] Add versioned PostgreSQL migrations for the foundation schema, indexes, constraints, functions, RLS, Storage, and least-privilege grants. Twenty local migration files exist; recorded Phase 3–7 remote records have been reconciled. Do not blindly replay them.
- [x] Add saved SQL-role/RLS and subsequent Storage/version-history/payment/lifecycle verification scripts; their rolled-back remote runs passed as recorded in `PROJECT_STATUS.md`.
- [x] Implement browser, server, and service-only Supabase clients with strict server boundaries and unit coverage. Real privileged access still requires configuration and verification.
- [ ] Implement and verify Supabase Auth SSR session refresh using the file convention matching the pinned Next.js version. The Next.js 16 `proxy.ts` exists, but real sessions are untested.
- [ ] Implement and verify sign-up, sign-in, email confirmation, sign-out, and account recovery using real Supabase flows. Forms/routes exist; real journeys remain incomplete.
- [x] Add security headers, Host-based CSRF/origin checks, rate limiting, and centralized error handling, with local unit/browser regression coverage. Production hardening remains a separate gate.
- [x] Add the initial real local template definitions and anonymous demos with tests; the initial six-template public catalog was accepted, and the authorized Phase 2 library now contains 13 templates.
- [ ] Establish CI, formatting, type checking, secret scanning, and test commands. Local commands and a one-off secret scan pass; CI and formatting automation remain pending.

## Phase 2 — Interactive marketplace and template library (implemented locally; awaiting approval)

- [x] Build the public catalog and complete anonymous demos — completed in the Phase 1 public foundation and expanded for Phase 2.
- [x] Provide all 13 required categories with one genuinely distinct template per category.
- [x] Extend the extensible registry with unique IDs/slugs, categories, metadata, thumbnails, preview routes, strict content/configuration schemas, editable fields, themes, statuses, versions, and curated ordering.
- [x] Add `/templates` search, category filters, featured/recent/popular/name sorting, responsive gallery, and six-card pagination.
- [x] Add standalone `/templates/[slug]` detail pages and anonymous `/templates/[slug]/demo` routes.
- [x] Make every demo fictional, read-only, anonymous, responsive, and incapable of modifying or publishing an original template.
- [x] Add distinct interactions, including a real local matching game, and return paths to the marketplace.
- [x] Add unit and browser tests, update documentation, and verify the production build. Final results are recorded in `PROJECT_STATUS.md`.
- [ ] User approves the completed Phase 2 marketplace/demo scope.

## Phase 3 foundation — implemented locally; live verification pending

- [x] Add identity, catalog, project, payment/entitlement, asset, publication, lifecycle, settings, support, and audit foundation migrations.
- [x] Add owner/anonymous RLS, narrow grants, private/public Storage buckets, and authorization helper functions.
- [x] Add Supabase browser/server/service clients, Auth routes/UI, protected dashboard shell, and owner-checked listing plus owner/entitlement-checked upload route code.
- [x] Pass the saved rolled-back SQL-role/RLS verification script on the connected project.
- [x] Tighten direct-client Storage writes with active-entitlement checks and verify object existence during asset registration; the recorded Phase 4 Storage guards were applied and SQL-role tested.
- [ ] Verify real Auth, REST, Storage API, cookie refresh, and email journeys in an isolated test project.
- [ ] Complete environment separation and production security review before launch.

## Phase 4 — Visual editor and developer studio (implemented locally)

- [x] Build the schema-driven three-panel visual editor for all 13 initial templates, with pages/sections, content, images, typography/theme/layout, animations, music, and safe buttons.
- [x] Add desktop/tablet/mobile live preview and a selected-element properties/design inspector.
- [x] Support text editing, image upload/replace/crop/reorder/remove/delete, section enable/disable/reorder/edit/reset, entrance/floating-heart/confetti/scroll/page-transition effects, user-controlled audio, and safe local button actions.
- [x] Validate client and server payloads, sanitize content, validate configuration, enforce media ownership, and never accept arbitrary user JavaScript or HTML.
- [x] Enforce authenticated project ownership and a current, unexpired editing entitlement on editor mutations; recheck authorization on loads/mutations and direct Storage access.
- [x] Show a beautiful read-only locked editor preview with a pricing CTA before payment; do not grant access from the preview or sign-up alone.
- [x] Implement private draft creation, debounced autosave, manual save, visible save status, draft recovery, undo/redo, version history/restore, and owner-only private preview.
- [x] Add private asset upload/delivery and retry-safe guarded deletion that saves a validated draft without the reference, removes Storage bytes before metadata, and retains metadata if Storage cleanup fails.
- [x] Add database catalog seeds, editor RPCs, payload guards, guarded asset deletion, direct-Storage entitlement/object-existence checks, and titled version snapshots/restores.
- [x] Test every editable field through strict validation and server-rendered preview across all 13 templates; test locked studio/responsive behavior and anonymous/cross-origin denial.
- [ ] Verify successful edit/save/recovery/history/media round-trips with a real isolated Auth user and verified, unexpired entitlement.
- [ ] Verify real Storage API upload/download/delete behavior and real email delivery in an isolated environment.

## Phase 5 — Payments, entitlement windows, expiry, deletion, and admin (SQL applied on Make smile; live verification pending)

- [x] Add the three approved one-time plans to the database and server-side plan catalog.
- [x] Implement server-created Razorpay orders using integer INR paise and database amounts.
- [x] Implement Razorpay Checkout and server-side checkout signature verification.
- [x] Verify captured payment status before creating an active entitlement.
- [x] Implement raw-body Razorpay webhook signature verification and event-ID idempotency.
- [x] Handle `payment.authorized`, `payment.captured`, `payment.failed`, and `order.paid` without assuming fixed event order.
- [x] Add payment reconciliation, failure states, and safe retry behavior in local handlers/RPCs.
- [x] Test that no access is granted from browser-supplied success fields alone through local contract/security tests.
- [x] Implement request-time expiry checks for editor, share, and media boundaries; lifecycle functions and the `/api/cron/process` handler exist locally.
- [x] Apply the Phase 5 entitlement-window migration on Make smile as `20261226093613`/`phase5_entitlement_window`; earlier saved fixture versions passed in rollback, while the current edited fixture awaits a full rerun.
- [x] Implement idempotent project deletion jobs, Storage API deletion code, database cleanup, audit records, manual project deletion, and independent account deletion handlers with reauthentication.
- [x] Add in-app notification metadata and server-verified admin overview/action handlers.
- [ ] Verify live Razorpay Test mode, duplicate/out-of-order webhooks, captured-status lookup, real expiry/deletion/concurrency/failure behavior, Storage API cleanup, Auth deletion, email delivery, and Vercel scheduling.
- [ ] Select the email provider/sender domain and approve minimized payment/audit retention with the appropriate owner/legal review.

## Phase 6 — Publishing, public snapshots, sharing, and QR (SQL applied on Make smile; live journey and current fixture rerun pending)

- [x] Implement immutable publish snapshots, high-entropy public slugs, owner/public share routes, and the canonical `/s/[slug]` route.
- [x] Generate QR codes on the server with the installed `qrcode` library; test PNG/SVG/data-URL generation and canonical target validation.
- [x] Implement authorized public media delivery in addition to the existing private draft media route, including snapshot reference/project/media-type checks.
- [x] Add Open Graph/Twitter metadata, canonical URLs, robots/noindex handling for share and unavailable routes; sitemap/robots App Router files remain planned.
- [x] Add publish/QR route, public snapshot, QR generation, dashboard, editor, and responsive mock checks. Current full unit result: **230 tests across 33 files**; typecheck and production build pass.
- [x] Earlier versions of the saved rollback-only Phase 6 fixture passed on Make smile, covering snapshot creation, owner metadata, cross-user denial, published-media deletion protection, expiry, and deleted-publication non-resurrection; follow-up found no helper functions or fixture rows.
- [ ] Rerun the current edited `supabase/tests/phase6_publishing_verification.sql` in a full rollback transaction; its new stale-metadata/current-entitlement and linked-draft-version assertions have not been rerun in full since those edits.
- [x] Apply `supabase/migrations/20261226060000_phase6_publishing.sql` on Make smile as remote `20261226093630`/`phase6_publishing` and `supabase/migrations/20261226093640_phase6_access_window_fix.sql` as remote `20261226100909`/`phase6_access_window_fix`; do not resend either migration.
- [ ] Prove with real isolated Auth/entitlement/Storage/payment fixtures that draft edits do not leak into a publication until republish and that expiry disables public access/media immediately.
- [ ] Scan the QR code against the production canonical HTTPS URL and complete full Phase 6 desktop/mobile E2E coverage; scratch mock checks are not live evidence.
- [ ] Deploy only after security review, environment configuration, and explicit approval.

## Phase 7 — Super admin, catalog, and administration (SQL applied/validated on Make smile; live journey pending)

- [x] Implement the responsive `/admin` workspace, verified-admin APIs, service-only user directory, audited catalog/access/moderation/lifecycle RPCs, safe previews, suspension checks, and dynamic catalog/version lookup.
- [x] Record the original Phase 7 apply on Make smile as remote `20261226101058`/`phase7_super_admin`; the current local `supabase/migrations/20261227000000_phase7_super_admin.sql` includes later corrections and must not be replayed. Apply the corrective `20261227000100_phase7_publication_fix.sql` as `20261226101340`/`phase7_publication_fix` and `20261227000200_phase7_entitlement_scope_fix.sql` as `20261226101512`/`phase7_entitlement_scope_fix`. Do not resend these migrations.
- [x] Pass rollback-only probes `phase7_admin_user_behavior_passed`, `phase7_template_publication_behavior_passed`, and `phase7_entitlement_revoke_behavior_passed`; verify 27 administrative/helper functions have no browser/service privilege violations and follow-up fixture cleanup returned zero rows. The valid owner revoke probe confirmed public denial, future metadata preservation, current-row revocation, and future-row preservation; cross-user behavior remains unproven because the project/owner foreign key rejects that fixture.
- [x] Add local route/catalog/security contracts and static regression assertions for the publication ID lookup and five entitlement owner filters. The full local suite passes **230 tests across 33 files** plus typecheck; these assertions are not live SQL evidence.
- [ ] Verify real admin Auth/password reauthentication, suspended sessions, browser/REST/Storage mutations, payment/entitlement preservation, deletion workflows, responsive admin journeys, and full Phase 7 E2E coverage.
- [ ] Review and apply a schema-compatible Phase 7 migration to Smile Creation (`rmbewwsxzfljfdnzdvbu`) separately; it remains at `20261225143926`, and Make smile SQL must not be replayed into its independent `sc`/`sc_*` schema.

## Production hardening and launch (separate gate; not started)

- [ ] Complete unit, integration, RLS, payment, expiry, deletion, accessibility, mobile, and end-to-end tests in CI.
- [ ] Complete threat-model review, dependency audit, secret scan, and penetration testing of critical flows.
- [ ] Verify backup/restore and deletion behavior across backups, logs, CDNs, and third-party providers.
- [ ] Configure production domains, DNS, Vercel environments, Razorpay live webhooks, and email domain verification.
- [ ] Run a production smoke test and document rollback, incident response, and support procedures.
- [ ] Obtain explicit approval before production launch.

## Definition of done for every task

1. The behavior matches the relevant requirements document.
2. Authorization and security tests cover allowed and denied cases.
3. Loading, empty, error, success, expired, and destructive states are real and tested where applicable.
4. Documentation and environment placeholders are updated.
5. Relevant unit/integration/E2E tests and the production build pass.
6. The change is reviewed on the assigned branch; no credentials or generated artifacts are committed.
