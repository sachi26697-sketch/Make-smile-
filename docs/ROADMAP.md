# Development Roadmap

**Status:** Phase 0 complete; Phase 1 public scope accepted; Phase 2 marketplace/demo implemented locally and awaiting approval; Phase 3 identity/data foundation, Phase 4 editor, Phase 5 payment/lifecycle, and Phase 6 publishing/QR code exist locally. Live external journeys, Phase 5/6 migration deployment, and launch remain open.

**Gate:** the earlier Phase 4 request explicitly authorized the visual editor/developer studio. Publishing migration deployment, payment/provider verification, expiry/deletion external journeys, and production launch require their own review and approval.

## Phase 0 — Research and architecture (complete)

**Delivered:**

- Reference and official-documentation research.
- Product requirements and original design direction.
- Reusable template engine/editor architecture.
- Technical architecture and database ER design.
- Folder structure and placeholder environment template.
- Authentication, payment, publishing, expiry, deletion, security, SEO, API, testing, and deployment documents.
- Roadmap, checklist, and risk/cost analysis.

**Exit criteria:** all required Phase 0 documents exist, open decisions are visible, and no application feature is represented as complete.

**Next gate:** completed; Phase 1 public foundation is active.

## Phase 1 — Foundation

**Purpose:** Establish a safe, reproducible application and data foundation.

**Public foundation delivered:** pinned installed dependencies; Next.js/TypeScript app; handcrafted global CSS design tokens with Tailwind v4 PostCSS configured; native motion; the accepted initial six templates and anonymous demos; optional Supabase browser/server clients and Auth routes; permanent unit/browser tests. Phase 2 subsequently expanded the local library to 13 templates.

**Remaining work:**

- Create isolated local/test Supabase resources and verify environment separation.
- Implement and verify Auth SSR session refresh, real account journeys, and recovery email delivery.
- Complete live RLS/grants and Auth/REST/Storage API security tests. Direct-Storage entitlement/object-existence hardening is now implemented and SQL-role tested; live API verification remains.
- Complete CI, formatting automation, production security review, and deployment hardening.

**Exit criteria and current evidence:**

- Application builds and tests pass locally; a clean-checkout/CI run is still pending.
- Four Phase 3 migration files and a rolled-back SQL-role/RLS verification script exist; the script passed on the connected project. Six Phase 4 migration files and their remote records also exist.
- Anonymous demos and local Auth/origin regression tests pass; authenticated basic flows remain unverified without a real isolated Auth journey.
- Source secret scan passes; no credentials or generated data have been committed, but CI and final review remain pending.

**Dependency:** Phase 0 approval is complete; external-service scope decisions and credentials remain open.

## Phase 2 — Interactive marketplace and template library (implemented locally; awaiting approval)

**Purpose:** Deliver the explicitly authorized discovery and demo experience without implying a creator publishing journey.

**Delivered locally:**

- A 13-template extensible registry covering every required category, with strict schemas, editable-field contracts, themes, versions, thumbnails, and preview routes.
- `/templates` search, category filters, featured/recent/popular/name sorting, responsive cards, and six-card pagination.
- Standalone `/templates/[slug]` detail pages and anonymous `/templates/[slug]/demo` routes with fictional read-only data.
- Distinct interactions, including a complete local matching game, plus responsive and reduced-motion support.
- Unit/browser tests and documentation synchronized with the implementation.

**Historical evidence:** 33 unit tests, 98 Playwright tests in development and 98 in the production build, 266 responsive viewport checks, type checking, and an optimized production build. Current expanded verification is **130 unit tests across 25 files** and a passing production build; the historical **112 browser tests** predate Phase 6. Final user approval is still pending.

## Current Phase 4 — Visual editor and developer studio (implemented locally)

**Purpose:** Deliver the explicitly requested professional visual website builder and developer studio for every initial template.

**Delivered locally:**

- Three-panel pages/sections, content, images, typography/theme/layout, motion, music, and button tools with a selected-element inspector.
- Desktop/tablet/mobile responsive live preview and a read-only locked studio with pricing CTA.
- Strict schema-driven editing and sanitization for every editable field, approved media, section management, safe local buttons, and reduced-motion behavior.
- Private draft creation, debounced autosave, manual save/status, local recovery, undo/redo, version history/restore, and owner-only private preview.
- Owner/active-entitlement checks, media ownership validation, private media delivery, guarded deletion, database payload guards, and direct-Storage entitlement/object-existence checks.
- Validation and server-rendered preview tests for every editable field across all 13 templates, plus locked-studio/responsive/API-auth browser coverage.

**Current evidence:** typecheck and production build pass, with **130 unit tests across 25 files**. Historical **112 Playwright tests against the rebuilt production server** predate Phase 6. Remote catalog and payload probes cover all 13 templates. Rolled-back Phase 4 Storage and version-history verification passed, including title preservation and restoration.

**Remaining gate:** a real isolated Auth user with a verified, unexpired entitlement must complete edit/save/recovery/history/media round-trips and real Storage API verification. Publishing is not part of this editor milestone.

## Phase 6 — Publishing, sharing, and QR (implemented locally; migration/live journey pending)

**Purpose:** Deliver immutable publication snapshots and shareable websites with explicit deployment and launch gates.

**Delivered locally:**

- Owner/entitlement-checked publishing, high-entropy slugs, public `/s/[slug]`, noindex `/share/[slug]`, owner sharing dashboard, and server-side QR codes.
- Authorized media delivery for active published sites in addition to the existing private draft media route, with snapshot/project/media-type checks and deletion protection.
- Canonical metadata, Open Graph/Twitter cards, robots/noindex handling, strict snapshot parsing, and public-safe settings. Sitemap/robots App Router files remain planned.
- Unit/publish/QR tests, typecheck/build, focused mock browser checks, and a combined rollback-only SQL behavior probe.

**Remaining exit criteria:**

- Deliberately review/reconcile/apply the Phase 6 migration only with explicit approval in an appropriate test environment.
- A real template can be edited, previewed, published, shared, and scanned via QR against the production canonical URL with real isolated Auth/entitlement/Storage/payment fixtures.
- Cross-user and invalid-content live tests pass; drafts never leak into public share pages, and expiry disables publication/media immediately.
- Full Phase 6 E2E, production deployment, and launch approval are complete.

**Dependency:** payment/entitlement workflow, environment separation, security review, and explicit migration/deployment/launch approval.

## Phase 3 foundation — implemented locally; live verification pending

**Delivered locally:** four Phase 3 migrations, RLS/grants, private/public Storage buckets and policies, authorization helpers, Supabase clients, Auth routes/UI, protected dashboard shell, and owner/entitlement-checked asset routes. Phase 4 adds the editor catalog/persistence/Storage migrations.

**Current evidence:** the saved rolled-back SQL-role/RLS verification script passed on the connected project. Typecheck, **130 unit tests across 25 files**, and the production build pass locally; historical 112 browser tests predate Phase 6.

**Remaining work:** isolated real Auth/REST/Storage/email journeys, environment separation, and production security review. This foundation does not authorize payments, publishing, or launch.

## Phase 5 — Payments and temporary access (implemented locally; live provider verification pending)

**Purpose:** Connect the approved one-time plans to secure Razorpay payment and entitlement state.

**Delivered locally:**

- Server-created orders using database amounts in paise.
- Checkout signature verification and captured-status confirmation.
- Raw-body webhook verification, event idempotency, and reconciliation handlers/RPCs.
- Entitlement creation and request-time access checks, including entitlement start/expiry windows.
- Payment failure/retry behavior and local contract/security tests.

**Remaining verification:**

- No access may be granted without verified successful payment in the live provider journey.
- Duplicate/out-of-order webhooks, captured-status lookup, Test/Live separation, and entitlement duration/expiry boundaries require real Razorpay Test-mode verification.

**Dependency:** Phase 1 auth/data foundation; coordinates with the publishing workflow.

## Phase 5 — Expiry, deletion, notifications, and admin (implemented locally; live verification pending)

**Purpose:** Implement the temporary-access and privacy lifecycle. This lifecycle work is distinct from the earlier Phase 4 editor milestone.

**Delivered locally:**

- Request-time expiry for editor, share, public-media, and lifecycle boundaries.
- Bounded `/api/cron/process` handler, deletion jobs, Storage API deletion code, database cleanup, and audit records.
- In-app notification metadata and server-verified admin overview/action handlers.
- Manual project deletion and independent account deletion handlers with recent-password reauthentication.

**Remaining exit criteria:**

- Expiry immediately disables access/publication even if scheduling fails; real concurrency/failure and Vercel scheduling tests remain.
- Retry/concurrency tests must prove safe deletion and audit behavior with real Storage/Auth services.
- Account deletion must remove owned Storage objects before Auth deletion in the live journey.
- Notification delivery requires the approved email provider/sender domain; notification and admin flows need truthful live success/failure verification.

**Dependency:** Phases 1–3 and approval of email/retention policies.

## Production hardening and launch (separate gate; not started)

**Purpose:** Validate security, reliability, accessibility, deployment, and support readiness.

**Work:**

- Complete unit/integration/E2E/accessibility/mobile/security suites.
- Threat-model review, dependency audit, penetration testing, and secret scan.
- Backup/restore and third-party retention review.
- Production domains, DNS, Vercel environments, Razorpay Live webhooks, and email verification.
- Monitoring, rollback, incident response, support runbooks, and launch smoke tests.

**Exit criteria:** all launch checklist items in `DEPLOYMENT_GUIDE.md` are complete and the user explicitly approves production launch.

## Cross-cutting workstreams

- **Design:** original brand, template previews, responsive states, accessibility, and asset licensing.
- **Security/privacy:** RLS, Storage, payments, deletion, logging, and third-party retention review.
- **Documentation:** update domain docs, status, changelog, API contracts, and runbooks with every implementation change.
- **Operations:** environment isolation, monitoring, reconciliation, backup/restore, and incident response.

## Sequencing principle

The 13-template discovery scope and local editor, payment/lifecycle, and Phase 6 publishing/QR implementations exist. The complete creator release journey still requires real Auth/entitlement/Storage/Razorpay verification, full Phase 6 E2E and production QR checks, deliberate Phase 5/6 migration review/apply, expiry/deletion external verification, and explicit deployment/launch approval.
