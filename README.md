# MAKE SMILE

**Create a smile. Share a memory.**

MAKE SMILE is a multi-template interactive website platform. Visitors can explore ready-made demos without an account; the intended creator journey is to purchase temporary editing access, customize a project, preview it, and publish a unique shareable website with a QR code.

> **Current local scope:** The app includes an original landing page, a database-backed/static-fallback interactive marketplace, standalone template details, anonymous read-only demos with fictional content, pricing previews, a locked three-panel visual studio, authenticated private draft/editor routes, Phase 3–6 database/payment/lifecycle/publishing code, local Phase 6 publish/QR/public-share routes, and a local Phase 7 super-admin workspace/API. Saved SQL-role/RLS, payload-guard, Storage-role, version-history, payment, multi-entitlement, targeted entitlement-window, and a combined Phase 6 rollback-only behavior probe pass. Phase 5 entitlement-window, Phase 6 publishing, and Phase 7 super-admin migrations are unapplied drafts; Phase 7 has local mocked/contract tests but no live SQL validation. Live Auth/REST/Storage API/email journeys, Razorpay checkout/webhooks, real publishing, and production deployment remain **unverified or not deployed**.

## Run locally

```bash
npm ci
npm run dev
```

Open `http://localhost:3000`. No environment values are required for the public landing page, marketplace, demos, or locked studio. To configure optional Supabase Auth, copy `.env.example` to `.env.local` and fill only the values you intend to use. The example ships with blank values so an unfinished copy does not enable a service.

### Current routes

- `/` — original landing page, category discovery, pricing preview, and FAQ
- `/templates` — searchable marketplace with all 13 categories, sorting, curated collections, and pagination
- `/templates/[slug]` — standalone template details, editable-field contracts, demo and locked-studio links
- `/templates/[slug]/demo` — 13 anonymous, fictional, read-only interactive demos
- `/studio?template=[slug]` — anonymous, read-only three-panel locked editor preview with pricing CTA
- `/pricing` — one-time plan previews with template/plan context; account creation alone does not unlock editing
- `/login` and `/signup` — Supabase form when configured, otherwise an explicit setup notice
- `/forgot-password` and `/reset-password` — recovery and password-reset UI/handlers; real email delivery remains unverified
- `/admin` — verified-admin responsive workspace with live operational metrics, searchable resource tables, editors, and guarded actions
- `/api/admin/overview`, `/api/admin/data`, `/api/admin/manage`, `/api/admin/preview`, and compatibility `/api/admin/actions` — server-verified admin reads, audited mutations, and signed preview uploads; the Phase 7 migration is not applied
- `/dashboard` — server-side anonymous redirect to `/login?next=/dashboard`; authenticated account shell and private draft creator when configured
- `/dashboard/projects/[projectId]/edit` — owner-only editor; editable controls require a current entitlement, otherwise a locked preview is shown
- `/dashboard/projects/[projectId]/preview` — owner-only private draft preview; never publishes
- `/dashboard/projects/[projectId]/share` — private owner sharing/QR dashboard
- `/share/[slug]` — noindex public sharing/QR panel; `/s/[slug]` is the canonical published snapshot
- `/api/projects/[projectId]/publish` — owner/entitlement-checked publication snapshot creation/replacement
- `/api/projects/[projectId]/qr` — owner-only canonical PNG/SVG QR downloads for an active publication
- `/api/public/[slug]/assets/[assetId]` — active-publication-checked media delivery
- `/api/projects` — verified-user project listing and private draft creation
- `/api/projects/[projectId]` — owner draft read and owner/entitlement-checked save
- `/api/projects/[projectId]/versions` — owner/entitlement-checked history and restore
- `/api/projects/[projectId]/assets` — owner asset listing and owner/entitlement-checked upload
- `/api/projects/[projectId]/assets/[assetId]` — private owner/entitlement-checked media delivery and guarded deletion
- `/s/[slug]` — request-time published snapshot delivery; existing disabled/expired snapshots return `410` with `noindex`, while deleted/unknown snapshots return `404` when Supabase service configuration is available
- `/api/payments/orders`, `/api/payments/verify`, `/api/webhooks/razorpay` — server-side order, signature, captured-payment, and webhook processing; live Razorpay is not verified
- `/api/account/deletion`, `/api/projects/[projectId]/deletion`, `/api/admin/actions` — destructive actions require confirmation and recent-password reauthentication
- `/api/cron/process` — `CRON_SECRET`-protected lifecycle cleanup worker

The template slugs are:

| Category | Slug |
| --- | --- |
| Birthday | `birthday-bloom` |
| Romantic proposal | `proposal-letter` |
| Valentine's Day | `valentines-heartbeat` |
| Marriage proposal | `marriage-promise` |
| Anniversary | `anniversary-letter` |
| Sorry / forgiveness | `forgiveness-note` |
| Love letter | `love-letter-pages` |
| Friendship | `friendship-note` |
| Festival | `festival-lights` |
| Congratulations | `congratulations-confetti` |
| Invitation | `celebration-invite` |
| Interactive game | `memory-game` |
| Special surprise | `surprise-ribbons` |

Every public demo is read-only. Its controls stay in the browser tab; no message, vote, payment, edit, save, or publication is sent or saved. The game is local-only, not multiplayer. The locked studio is also read-only and does not create a project or grant access.

## Stack

Next.js App Router · React · TypeScript · handcrafted global CSS design tokens with Tailwind v4 PostCSS configured · native CSS and IntersectionObserver motion · Supabase SSR/Auth and PostgreSQL/Storage foundation · Zod · Vitest · Playwright

Framer Motion is not a dependency. The visual editor, draft persistence, media routes, database guards, server-side payment verification, Phase 6 publishing/QR generation, and lifecycle worker code are implemented locally. Live Razorpay/email/Storage journeys, Vercel scheduling, Phase 5/6 migration deployment, and production deployment remain separate external gates.

## Verification

```bash
npm run typecheck
npm test
npx playwright install chromium
npm run test:e2e
npm run build
```

Playwright starts `npm run dev` automatically when no server is running. To test a production build, run `npm run build` and `npm run start` first; the runner reuses the existing local server. Both projects use Chromium: desktop and iPhone 13 emulation.

Current local evidence: type checking and the optimized production build pass; **230 unit tests across 33 files** pass, including Phase 7 admin/catalog/security contracts. Historical **112 Playwright tests** pass against the rebuilt production server across desktop and mobile Chromium, but that run predates Phase 6. Focused Phase 6 mock desktop/mobile Chromium checks cover active/expired pages, canonical metadata, QR controls, and private-field exclusion. The editor suite checks every editable field through validation and server-rendered preview, all 13 locked canvases, responsive device controls, and anonymous/cross-origin API denial. Historical Phase 2 development/production and responsive evidence is recorded in `PROJECT_STATUS.md`. Phase 7 live SQL/Auth/Storage/admin browser journeys remain open integration gates.

See [TESTING_STRATEGY.md](TESTING_STRATEGY.md) for coverage and deferred integration tests, and [PROJECT_STATUS.md](PROJECT_STATUS.md) for current evidence and blockers.

## Start here

- [AI Brain](brain.md) — product contract, navigation, and status language
- [Phase 0 research](docs/research/PHASE_0_RESEARCH.md) — reference analysis and official documentation findings
- [Technical architecture](TECHNICAL_ARCHITECTURE.md) — system design and request flows
- [Template engine](TEMPLATE_ENGINE.md) — registry, schemas, renderer allowlist, editor contract, and demo contract
- [Visual editor](WEBSITE_EDITOR.md) — studio features, persistence, security, and verification limits
- [Database schema and ER diagram](DATABASE_SCHEMA.md) — conceptual model plus Phase 3/4 migrations and verification limits
- [Phase 7 super admin](PHASE7_SUPER_ADMIN.md) — local workspace/API/catalog implementation, safety contracts, and deployment boundary
- [Folder structure](FOLDER_STRUCTURE.md) — planned and current repository layout
- [Security architecture](SECURITY.md) — trust boundaries and controls
- [Development roadmap](docs/ROADMAP.md) — phases and acceptance gates
- [Current status](PROJECT_STATUS.md) — implemented, verified, and unfinished work

## Repository and secret safety

The current sandbox remote is `sachi26697-sketch/Make-smile-`; it has not been renamed to the requested `make-smile` repository name. `.env.example` contains blank placeholders only. `.gitignore` excludes local environment files, private keys, dependencies, and generated test/build output. Never commit Supabase service role keys, Razorpay secrets, webhook secrets, or other credentials.

## Phase gate

Phase 0 is complete. The user accepted the Phase 1 public scope and explicitly authorized the Phase 2 marketplace/template-library/demo work on 2026-12-25. Phases 3–6 application code and 16 local migration files exist, with recorded SQL-role and targeted lifecycle verification plus a combined Phase 6 rollback-only behavior probe passing. The `20261226050000_phase5_entitlement_window.sql` and `20261226060000_phase6_publishing.sql` migrations are local drafts and have not been deployed. Real Auth/entitlement/Storage API journeys, live Razorpay/email delivery, full Phase 6 E2E, production deployment, and launch remain separate gates. No production deployment or launch approval has been performed.
