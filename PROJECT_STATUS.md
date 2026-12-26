# Project Status

**Last updated:** 2026-12-25
**Current branch:** `arena/2e2a6d1f-make-smile`
**Phase:** Phase 6 access-window correction and Phase 7 super-admin SQL are applied on Make smile, with targeted Phase 7 rollback validation; the current edited Phase 5/6 fixture files still need full reruns. Smile Creation still needs a schema-compatible apply decision. Live external journeys, production deployment, and launch remain open.
**Change state:** application, tests, migrations, and documentation changes are saved on the assigned branch; no new deployment was performed

## Status summary

| Area | Status | Evidence / limitation |
| --- | --- | --- |
| Phase 0 research and architecture | Complete | 32 Markdown documents; local-link and ER consistency audits passed |
| Phase 1 public scope | Accepted by user on 2026-12-25 | Verified public foundation and initial catalog |
| Phase 2 marketplace/demo scope | Implemented locally; approval gate remains | User authorized this scope on 2026-12-25; 13 templates, marketplace, details, and read-only demos are implemented |
| Visual editor | Implemented locally; explicitly authorized earlier | Three-panel studio, responsive canvas, schema-driven editing, private drafts, autosave/manual save, recovery, undo/redo, history/restore, media controls, and locked preview |
| Next.js application | Implemented and verified locally | Typecheck, **230 unit tests across 33 files**, and production build pass |
| Supabase Auth routes and UI | Implemented locally; live account journeys unverified | Browser/server clients, cookie-session proxy, forms, recovery/reset handlers, and protected dashboard shell exist |
| Session/origin handling | Implemented and regression-tested | Host-based same-origin checks and Host-based Auth redirects pass unit/browser tests and local/proxy-header probes |
| Database migrations and RLS | 20 local migration files; Make smile SQL applied, with rollback evidence | Phase 3/4/5 checks passed historically. Make smile now has Phase 5 entitlement-window, Phase 6 publishing/access-window fix, Phase 7 super-admin, publication-fix, and entitlement-scope-fix records. Earlier Phase 5/6 fixture versions passed; current edited fixture files await full reruns. Targeted Phase 7 rollback probes pass; Smile Creation is unchanged pending schema-compatible review |
| Storage foundation and editor media | Implemented; live Storage API journeys unverified | Private buckets, owner/entitlement checks, file signatures, size limits, private delivery, guarded deletion, direct-Storage entitlement policy, and object-existence registration guard exist |
| Payments and lifecycle | Implemented locally; live provider/deployment unverified | Server routes, payment RPCs, expiry/deletion functions, admin controls, and recent-password guards exist. Razorpay, live Auth deletion, email, Storage API cleanup, and Vercel scheduling are not verified |
| Phase 6 publishing and QR | Applied on Make smile; current fixture rerun and live journey open | Publish/QR routes, owner/public share pages, public snapshot/media boundaries, dashboard/editor flow, strict validation, canonical URL checks, and QR generation exist; an earlier saved fixture passed in rollback, while current stale-metadata/draft-version additions await a full rerun |
| Phase 7 super admin and catalog | Applied/validated on Make smile; live journey open | Responsive `/admin`, verified-admin APIs, audited RPCs, safe previews, suspension checks, dynamic catalog/version lookup, and legacy renderer compatibility exist; mocked/local contracts and rollback-only SQL probes pass; Smile Creation remains pending |
| Public response and destructive-route security | Implemented and unit-tested | Public `410`/`404` handling, noindex/no-store headers, recent-password reauthentication, and published-media deletion guards have focused tests |
| Vercel deployment / production launch | Not performed | Local typecheck/build/mock checks only; no production deployment or launch approval |

## Current verification

- `npm run typecheck`: passed.
- `npm test`: **230 tests passed across 33 files**, including Phase 7 local route/catalog/security contracts and publication/owner-scoping SQL regression assertions.
- Focused Phase 5/6 publishing/lifecycle suites: **31 tests passed across 4 files**.
- `npm run build`: passed after the Phase 6 editor/publishing and Phase 7 admin/catalog changes, including `/admin`, admin APIs, `/s/[slug]`, `/share/[slug]`, publish, QR, and public-media routes.
- Earlier saved versions of the Phase 5 entitlement-window and Phase 6 publishing fixtures passed in rolled-back remote transactions on Make smile, with zero disposable users/projects/sites/jobs after cleanup. The current locally edited fixture files have not been rerun in full; their new assertions remain pending validation.
- Phase 7 rollback-only probes passed `phase7_admin_user_behavior_passed`, `phase7_template_publication_behavior_passed`, and `phase7_entitlement_revoke_behavior_passed`. The valid owner current/future-window revoke probe verified public denial, future metadata preservation, current-row revocation, and future-row preservation. A cross-user fixture was rejected by the `(project_id,user_id)` foreign key, so cross-user revocation remains unproven live.
- Follow-up Phase 7 queries returned zero probe users, roles, projects, sites, entitlements, templates, and categories. All 27 administrative/helper functions passed service/anonymous privilege checks.
- After explicit user confirmation, the sole existing Make smile profile was promoted from `user` to `admin`; verification returned `admin_roles=1`, `user_roles=0`, and `profiles=1`. No new user or credential was created.
- A later explicit access restriction allows only `sachi26698@gmail.com` for the admin panel. The existing requested account was promoted and other admin roles were revoked without creating a user; verification returned `admin_roles=1`, `requested_admins=1`, `other_admins=0`, and `profiles=2`.
- The admin page fallback now distinguishes anonymous sign-in (`401`), authenticated non-admin restriction (`403`), and unavailable configuration (`503`); `tests/unit/phase7-admin-page.test.ts` covers these states and successful guard rendering.
- The recorded SQL fixtures and rollback probes are database behavior evidence, not live Auth/REST/Storage verification; current edited Phase 5/6 fixture additions remain pending full reruns.
- Historical full Playwright run against the rebuilt production server: **112 tests passed** across desktop Chromium and iPhone 13-emulated Chromium. This predates Phase 6; full Phase 6 `npm run test:e2e` has not been rerun.
- Custom desktop/mobile Chromium checks against the local mock fixture passed active/expired rendering, canonical metadata, share URLs, QR PNG/SVG download controls, and exclusion of `owner_id`, `project-assets`, `storagePath`, and `access_entitlements` from rendered HTML. These are mock results, not live Supabase verification.
- Saved remote rollback verifications passed for Phase 3 RLS, Phase 4 Storage/version history, and Phase 5 payments, multi-entitlement, and lifecycle behavior: `phase3_rls_verification_passed`, `phase4_storage_verification_passed`, `phase4_version_history_verification_passed`, `phase5_payments_verification_passed`, `phase5_multi_entitlement_verification_passed`, and `phase5_lifecycle_verification_passed`.
- Earlier targeted rollback transactions passed for payment extension, future starts, publishing windows, and final expiry. An earlier saved version of `supabase/tests/phase5_entitlement_window_verification.sql` also passed in rollback and returned `phase5_entitlement_window_verification_passed`; the current edited version awaits a full rerun.
- `tests/unit/editor.test.ts` and `tests/unit/editor-preview.test.ts` round-trip every editable field of all 13 templates through strict validation and server-rendered preview.

## Migration records

Remote Phase 4 migration records: `phase4_editor` = `20261226033128`; `phase4_asset_delete` = `20261226033221`; `phase4_payload_guards` = `20261226033319`; `phase4_payload_guard_fix` = `20261226033358`; `phase4_storage_guards` = `20261226034357`; `phase4_version_history` = `20261226041518`.

Remote Phase 5 migration records: `phase5_payments` = `20261226043315`; `phase5_lifecycle` = `20261226043354`; `phase5_hardening` = `20261226043704`; `phase5_editor_expiry` = `20261226044042`; `phase5_entitlement_window` = `20261226093613`.

Remote Phase 6 migration records: `phase6_publishing` = `20261226093630`; `phase6_access_window_fix` = `20261226100909`. The local access-window source is `supabase/migrations/20261226093640_phase6_access_window_fix.sql`; its local filename and remote apply record are distinct. The Phase 5 and Phase 6 publishing local sources are `supabase/migrations/20261226050000_phase5_entitlement_window.sql` and `supabase/migrations/20261226060000_phase6_publishing.sql` respectively.

Remote Phase 7 migration records on Make smile: `phase7_super_admin` = `20261226101058`; `phase7_publication_fix` = `20261226101340`; `phase7_entitlement_scope_fix` = `20261226101512`.

The local Phase 7 files are the current corrected/corrective sources: `supabase/migrations/20261227000000_phase7_super_admin.sql`, `supabase/migrations/20261227000100_phase7_publication_fix.sql`, and `supabase/migrations/20261227000200_phase7_entitlement_scope_fix.sql`. The remote original was applied before the two corrective migrations; do not resend these already-applied migrations. Smile Creation (`rmbewwsxzfljfdnzdvbu`) remains at `20261225143926`; its separate `sc` schema means these Make smile migrations must not be replayed there. Any Smile Creation Phase 7 work needs a separate schema-compatible review and apply decision. No new Vercel deployment occurred.

## What remains unverified or blocked

- Real sign-up, login, email confirmation, recovery, sign-out, session refresh, and authenticated dashboard behavior require an isolated real Supabase Auth journey. No live account or email delivery has been verified.
- A real authenticated owner with a verified, unexpired entitlement is still required to test successful edit/save/draft-recovery/undo/redo/history/restore/media round-trips and expiry mutation blocking. SQL-role tests do not prove live Auth/REST behavior.
- Real Storage API upload/download/delete journeys remain unverified even though SQL-role Storage policy and object-registration checks passed.
- Live Razorpay Checkout/signatures/captured-payment lookup/webhooks, real publishing/republish/expiry/public-media/QR journeys, email notifications, Storage API cleanup, Auth deletion, CI, Preview/Production deployment, and launch approval remain unverified or unauthorized.
- Environment mappings, including the service-role configuration and secrets, still require verification before live authenticated/provider journeys. Scratch mock/dummy environment testing is not live Supabase verification; never commit or expose service-role credentials.
- Smile Creation (`rmbewwsxzfljfdnzdvbu`) was not migrated or behavior-tested because its independent `sc`/`sc_*` schema is incompatible with the Make smile SQL. It requires a separate schema-compatible migration and review.
- The original open decisions remain: transactional email provider/sender domain, minimized payment/audit retention policy, moderation/future multiplayer scope, and GitHub repository naming. The implemented upload limit is 10 MB with approved image/audio signatures.
- CI, formatting automation, production domains, monitoring, rollback, and launch approval have not been configured.

## Historical Phase 2 evidence

The earlier marketplace milestone recorded **33 unit tests across six files**, **98 Playwright tests in development and 98 in production**, **266 responsive viewport checks**, type checking, and a 36-page build. The preceding foundation milestone recorded **54 unit tests across 12 files**, **106 Playwright tests**, and a 44-page build. Those are historical results; current expanded verification is listed above.

## Next gate

The Phase 2 marketplace/demo scope remains subject to explicit user approval. Make smile Phase 5/6/7 SQL is already applied; do not replay those migrations. Earlier Phase 5/6 fixture versions and targeted Phase 7 probes provide rollback-level evidence, but the current edited Phase 5/6 fixture files need full reruns. Complete isolated real Auth/REST/Storage/email/Razorpay tests, a real verified-entitlement publishing/QR/expiry/deletion journey, Phase 7 admin browser validation, and full Phase 6/7 E2E coverage before claiming those journeys are verified. Smile Creation needs its own schema-compatible migration review. Keep production deployment and launch behind explicit review and approval gates; no new Vercel deployment occurred.
