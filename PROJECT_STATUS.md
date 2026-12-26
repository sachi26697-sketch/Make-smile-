# Project Status

**Last updated:** 2026-12-25
**Current branch:** `arena/2e2a6d1f-make-smile`
**Phase:** Phase 6 publishing/QR and Phase 7 super-admin code/SQL drafts exist locally; live external journeys, migration deployment, and production launch remain open.
**Change state:** application, tests, migrations, and documentation changes are committed on the assigned branch

## Status summary

| Area | Status | Evidence / limitation |
| --- | --- | --- |
| Phase 0 research and architecture | Complete | 32 Markdown documents; local-link and ER consistency audits passed |
| Phase 1 public scope | Accepted by user on 2026-12-25 | Verified public foundation and initial catalog |
| Phase 2 marketplace/demo scope | Implemented locally; approval gate remains | User authorized this scope on 2026-12-25; 13 templates, marketplace, details, and read-only demos are implemented |
| Visual editor | Implemented locally; explicitly authorized earlier | Three-panel studio, responsive canvas, schema-driven editing, private drafts, autosave/manual save, recovery, undo/redo, history/restore, media controls, and locked preview |
| Next.js application | Implemented and verified locally | Typecheck, **221 unit tests across 32 files**, and production build pass |
| Supabase Auth routes and UI | Implemented locally; live account journeys unverified | Browser/server clients, cookie-session proxy, forms, recovery/reset handlers, and protected dashboard shell exist |
| Session/origin handling | Implemented and regression-tested | Host-based same-origin checks and Host-based Auth redirects pass unit/browser tests and local/proxy-header probes |
| Database migrations and RLS | 17 local migration files; selected SQL verification passed | Phase 3/4/5 SQL checks passed in rollback. Phase 5 entitlement-window, Phase 6 publishing, and Phase 7 super-admin migrations are local drafts, not deployed migrations |
| Storage foundation and editor media | Implemented; live Storage API journeys unverified | Private buckets, owner/entitlement checks, file signatures, size limits, private delivery, guarded deletion, direct-Storage entitlement policy, and object-existence registration guard exist |
| Payments and lifecycle | Implemented locally; live provider/deployment unverified | Server routes, payment RPCs, expiry/deletion functions, admin controls, and recent-password guards exist. Razorpay, live Auth deletion, email, Storage API cleanup, and Vercel scheduling are not verified |
| Phase 6 publishing and QR | Implemented locally; migration/live journey open | Publish/QR routes, owner/public share pages, public snapshot/media boundaries, dashboard/editor flow, strict validation, canonical URL checks, and QR generation exist |
| Phase 7 super admin and catalog | Implemented locally; SQL/live journey open | Responsive `/admin`, verified-admin APIs, audited RPC draft, safe previews, suspension checks, dynamic catalog/version lookup, and legacy renderer compatibility exist; mocked/local contract tests pass |
| Public response and destructive-route security | Implemented and unit-tested | Public `410`/`404` handling, noindex/no-store headers, recent-password reauthentication, and published-media deletion guards have focused tests |
| Vercel deployment / production launch | Not performed | Local typecheck/build/mock checks only; no production deployment or launch approval |

## Current verification

- `npm run typecheck`: passed.
- `npm test`: **221 tests passed across 32 files**, including Phase 7 local route/catalog/security contracts.
- Focused Phase 5/6 publishing/lifecycle suites: **31 tests passed across 4 files**.
- `npm run build`: passed after the Phase 6 editor/publishing and Phase 7 admin/catalog changes, including `/admin`, admin APIs, `/s/[slug]`, `/share/[slug]`, publish, QR, and public-media routes.
- A combined rollback-only Phase 6 SQL behavior probe passed `phase6_publishing_verification_passed` for snapshot creation, owner metadata, cross-user denial, published-media deletion protection, expiry, and deleted-publication non-resurrection. Follow-up queries returned `phase6_helper_count = 0` and zero disposable users/projects/sites. No migration was committed.
- The reusable Phase 6 fixture is `supabase/tests/phase6_publishing_verification.sql`; it is available for a deliberate transactional rerun. The combined probe is database behavior evidence, not live Auth/REST/Storage verification.
- Historical full Playwright run against the rebuilt production server: **112 tests passed** across desktop Chromium and iPhone 13-emulated Chromium. This predates Phase 6; full Phase 6 `npm run test:e2e` has not been rerun.
- Custom desktop/mobile Chromium checks against the local mock fixture passed active/expired rendering, canonical metadata, share URLs, QR PNG/SVG download controls, and exclusion of `owner_id`, `project-assets`, `storagePath`, and `access_entitlements` from rendered HTML. These are mock results, not live Supabase verification.
- Saved remote rollback verifications passed for Phase 3 RLS, Phase 4 Storage/version history, and Phase 5 payments, multi-entitlement, and lifecycle behavior: `phase3_rls_verification_passed`, `phase4_storage_verification_passed`, `phase4_version_history_verification_passed`, `phase5_payments_verification_passed`, `phase5_multi_entitlement_verification_passed`, and `phase5_lifecycle_verification_passed`.
- Earlier targeted rollback transactions passed for payment extension, future starts, publishing windows, and final expiry. The complete saved `supabase/tests/phase5_entitlement_window_verification.sql` fixture is available for a single-transaction rerun.
- `tests/unit/editor.test.ts` and `tests/unit/editor-preview.test.ts` round-trip every editable field of all 13 templates through strict validation and server-rendered preview.

## Migration records and drafts

Remote Phase 4 migration records: `phase4_editor` = `20261226033128`; `phase4_asset_delete` = `20261226033221`; `phase4_payload_guards` = `20261226033319`; `phase4_payload_guard_fix` = `20261226033358`; `phase4_storage_guards` = `20261226034357`; `phase4_version_history` = `20261226041518`.

Remote Phase 5 migration records: `phase5_payments` = `20261226043315`; `phase5_lifecycle` = `20261226043354`; `phase5_hardening` = `20261226043704`; `phase5_editor_expiry` = `20261226044042`.

The local `20261226050000_phase5_entitlement_window.sql`, `20261226060000_phase6_publishing.sql`, and `20261227000000_phase7_super_admin.sql` drafts have no committed remote migration record. Do not blindly replay migrations; reconcile remote IDs and obtain explicit approval before applying them. Phase 7 has not been executed locally or remotely.

## What remains unverified or blocked

- Real sign-up, login, email confirmation, recovery, sign-out, session refresh, and authenticated dashboard behavior require an isolated real Supabase Auth journey. No live account or email delivery has been verified.
- A real authenticated owner with a verified, unexpired entitlement is still required to test successful edit/save/draft-recovery/undo/redo/history/restore/media round-trips and expiry mutation blocking. SQL-role tests do not prove live Auth/REST behavior.
- Real Storage API upload/download/delete journeys remain unverified even though SQL-role Storage policy and object-registration checks passed.
- Live Razorpay Checkout/signatures/captured-payment lookup/webhooks, real publishing/republish/expiry/public-media/QR journeys, email notifications, Storage API cleanup, Auth deletion, CI, Preview/Production deployment, and launch approval remain unverified or unauthorized.
- The local `.env.local` lacks `SUPABASE_SERVICE_ROLE_KEY`; scratch mock/dummy environment testing is not live Supabase verification. A missing service configuration produces a truthful `503`, not a guessed public state.
- The original open decisions remain: transactional email provider/sender domain, minimized payment/audit retention policy, moderation/future multiplayer scope, and GitHub repository naming. The implemented upload limit is 10 MB with approved image/audio signatures.
- CI, formatting automation, production domains, monitoring, rollback, and launch approval have not been configured.

## Historical Phase 2 evidence

The earlier marketplace milestone recorded **33 unit tests across six files**, **98 Playwright tests in development and 98 in production**, **266 responsive viewport checks**, type checking, and a 36-page build. The preceding foundation milestone recorded **54 unit tests across 12 files**, **106 Playwright tests**, and a 44-page build. Those are historical results; current expanded verification is listed above.

## Next gate

The Phase 2 marketplace/demo scope remains subject to explicit user approval. Phase 5/6/7 code and SQL drafts are implemented locally, but none of those drafts is deployed. Complete isolated real Auth/REST/Storage/email/Razorpay tests, a real verified-entitlement publishing/QR/expiry/deletion journey, Phase 7 admin browser/SQL validation, and full Phase 6/7 E2E coverage before claiming those journeys are verified. Keep migration apply, production deployment, and launch behind their own review and explicit approval gates.
