# Phase-wise Implementation Checklist

**Status:** Phase 0 complete; Phase 1 public scope accepted; Phase 2 marketplace/demo, Phase 4 editor, Phase 5 payment/lifecycle, and Phase 6 publishing/QR code are implemented locally. Phase 5/6 migration drafts remain unapplied; real external journeys, deployment, and production launch remain incomplete or unauthorized.

## Phase 0 — Research and architecture

- [x] P0-01 Reference page content analyzed; original identity constraint recorded.
- [x] P0-02 Official Next.js/Supabase/Razorpay/Vercel/QR/testing documentation researched.
- [x] P0-03 Product requirements and business plans documented.
- [x] P0-04 Technical architecture and request flows documented.
- [x] P0-05 Database tables, relationships, RLS strategy, and ER diagram documented.
- [x] P0-06 Complete planned folder structure documented.
- [x] P0-07 All required AI Brain documents created.
- [x] P0-08 Security architecture and threat model documented.
- [x] P0-09 Development roadmap and phase-wise checklist created.
- [x] P0-10 Risk, cost, dependency, and limitation analysis created.
- [x] P0-11 `.gitignore` and placeholder-only `.env.example` created.
- [x] P0-12 Open decisions and non-implemented status recorded.
- [x] P0-13 User approves Phase 0 and authorizes Phase 1.

## Phase 1 — Foundation

- [x] F-01 Pin installed Next.js, React, Tailwind, Supabase SSR, Zod, and test dependencies; native CSS/IntersectionObserver replaces Framer Motion.
- [x] F-02 Create Next.js App Router, TypeScript, Tailwind, and design-token foundation.
- [ ] F-03 Create isolated development/test Supabase resources and verify environment separation.
- [x] F-04 Add versioned schema, constraints, indexes, functions, RLS, grants, Storage, and version-history migrations. Four Phase 3 and six Phase 4 migration files have remote records.
- [x] F-05 Pass the saved SQL-role/RLS allow/deny and cross-user verification in a rolled-back transaction; live Auth/REST verification remains separate.
- [x] F-06 Implement browser/server/service Supabase clients with server boundaries. Real privileged access still requires configuration and verification.
- [ ] F-07 Implement and verify Supabase Auth SSR and version-correct session refresh. Next.js 16 `proxy.ts` exists; real sessions are untested.
- [ ] F-08 Implement and test signup/login/confirmation/recovery/sign-out with real Supabase. Forms/routes exist; real journeys remain incomplete.
- [x] F-09 Add security headers, origin checks, rate limits, and error handling with local regression coverage. Production hardening remains pending.
- [x] F-10 Add real templates and anonymous demos with tests. The initial six-template catalog was accepted; the authorized Phase 2 library now contains 13 templates.
- [ ] F-11 Establish CI, formatting, type checking, secret scanning, and test commands. Local checks and a one-off secret scan pass; CI/formatting automation remains pending.

**Phase 1 public-foundation evidence:** the accepted initial foundation had a clean local build, 30 unit tests, 52 browser tests in development and production, responsive/reduced-motion checks, production HTTP smoke tests, and a zero-finding source secret scan. **Full Phase 1 exit remains blocked** by real Preview auth, Supabase/RLS resources and tests, CI, and security approval. The user accepted the public scope on 2026-12-25. See [PROJECT_STATUS.md](../PROJECT_STATUS.md).

## Phase 2 — Interactive marketplace and template library (implemented locally; awaiting approval)

- [x] C-01a Build the public catalog and complete anonymous demos — expanded from Phase 1 F-10.
- [x] C-01b Provide all 13 required categories with distinct designs and interactions.
- [x] C-01c Extend the registry with strict schemas, editable fields, themes, versions, routes, and curated ordering.
- [x] C-01d Add marketplace search, filters, sorting, featured/recent/popular collections, responsive cards, and pagination.
- [x] C-01e Add standalone template details and anonymous read-only demos with fictional data.
- [x] C-01f Add unit/browser tests and responsive/reduced-motion coverage. See [PROJECT_STATUS.md](../PROJECT_STATUS.md) for current evidence.
- [ ] User approves the completed Phase 2 marketplace/demo scope.

## Phase 4 — Visual editor and developer studio (implemented locally)

The earlier Phase 4 request explicitly authorized this editor scope; it does not by itself authorize publishing migration deployment or production launch.

- [x] C-02 Build the schema-driven three-panel editor with draft autosave, validation, media, responsive preview, recovery, undo/redo, and version history.
- [x] C-03 Enforce authentication, project ownership, and active entitlement on editor mutations; recheck editable state on load and direct Storage access.
- [x] C-03b Preserve project titles in manual version snapshots and restore the selected title/content as a new version; verify with a rolled-back SQL test.
- [x] Test every editable field through strict validation and server-rendered canvas rendering across all 13 templates.
- [x] Add locked anonymous studio preview, pricing CTA, private draft creation, and owner-only private preview.
- [x] Add private asset upload/delivery and guarded deletion, payload triggers, direct-Storage entitlement checks, and object-existence registration checks.
- [ ] Verify successful edit/save/recovery/history/media round-trips with a real isolated Auth user and verified, unexpired entitlement.
- [ ] Verify real Storage API upload/download/delete behavior and real email delivery.

### Phase 6 — Publishing, sharing, and QR (implemented locally; migration/live journey pending)

- [x] C-04 Implement immutable approved publication snapshots and high-entropy slugs locally.
- [x] C-05 Implement public `/s/[slug]` with active/expiry checks locally; real Supabase delivery remains pending.
- [x] C-06 Implement server-side PNG/SVG QR generation and target-validation tests locally.
- [ ] C-06b Scan the QR code against the production canonical HTTPS URL and complete full Phase 6 E2E.
- [x] C-07 Implement authorized private draft-media and local published-site media delivery; real Storage API journeys remain pending.
- [x] C-08a Add canonical metadata, Open Graph/Twitter cards, and robots/noindex handling locally.
- [ ] C-08b Add sitemap/robots App Router files for indexable published routes.
- [ ] C-09 Review/reconcile/apply the Phase 6 migration and complete real publish/republish/expiry/deletion journeys with explicit approval.

**Current local evidence:** typecheck, **130 unit tests across 25 files**, and a passing production build. Focused desktop/mobile mock Chromium checks cover active/expired pages, canonical metadata, QR controls, and private-field exclusion; historical 112 Playwright tests predate Phase 6. A combined rollback-only Phase 6 SQL behavior probe passed and left no helper functions or fixture rows. **Publishing exit evidence:** a real end-to-end demo → edit → preview → publish → share → QR journey with security tests remains pending and separately gated.

## Phase 5 — Payments and access (implemented locally; live provider verification pending)

- [x] P-01 Add the three approved plans and server-side amounts.
- [x] P-02 Implement server-created Razorpay orders locally.
- [x] P-03 Implement checkout signature verification and captured-status check locally.
- [x] P-04 Implement raw-body webhook signature verification and event idempotency locally.
- [x] P-05 Handle payment/order events, retries, and out-of-order delivery in local handlers/RPCs.
- [x] P-06 Create entitlements only after verified successful payment in the local workflow.
- [x] P-07 Add local reconciliation and failure states; Test/Live environment isolation remains an external configuration gate.
- [ ] P-08 Pass live payment tampering, replay, duplicate, signature, captured-status, and expiry-boundary tests with Razorpay Test mode.

**Phase 5 exit evidence:** a real Razorpay Test-mode journey must prove no access without verified successful payment and safe webhook/retry behavior.

## Phase 5 lifecycle — Expiry, deletion, notifications, and admin (implemented locally; live verification pending)

This lifecycle checklist is distinct from the earlier Phase 4 editor milestone in the task roadmap.

- [x] L-01 Enforce request-time expiry on editor, share, public-media, and lifecycle boundaries locally.
- [ ] L-02 Configure and verify the protected Vercel Schedules cleanup trigger; the local `/api/cron/process` handler exists.
- [x] L-03 Implement local idempotent Storage/database deletion code and audit events; real Storage/API concurrency verification remains pending.
- [ ] L-04 Implement the approved notification outbox/email adapter with retries; in-app notification metadata exists, but no email provider is connected.
- [x] L-05 Implement the local manual **Delete All My Project Data** handler with reauthentication; live journey remains pending.
- [x] L-06 Implement the local independent account-deletion handler; real Auth Admin API and Storage cleanup remain pending.
- [x] L-07 Build local server-verified admin overview/action handlers with audited actions; live operational review remains pending.
- [ ] L-08 Add production monitoring, alerts, failure recovery, and operational runbooks.

**Lifecycle exit evidence:** real expiry, retry, concurrency, manual deletion, account deletion, Storage cleanup, and notification failure tests must pass.

## Production hardening and launch (separate gate; not started)

- [ ] H-01 Complete all critical automated and manual QA.
- [ ] H-02 Complete threat-model, dependency, secret, and penetration review.
- [ ] H-03 Verify backup/restore and third-party retention/deletion limits.
- [ ] H-04 Configure production Vercel, domain, DNS, Supabase, Razorpay Live, and email resources.
- [ ] H-05 Verify scheduler, notifications, expiry, deletion, SEO, and QR in production-like Preview.
- [ ] H-06 Complete monitoring, rollback, incident response, and support runbooks.
- [ ] H-07 Obtain explicit production launch approval.

**Launch rule:** no checkbox may be inferred from documentation alone; attach code/test/deployment evidence.
