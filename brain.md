# MAKE SMILE — AI Brain

**Tagline:** Create a smile. Share a memory.

**Phase:** Phase 6 publishing/QR implementation and SQL draft exist locally; the visual editor, marketplace, identity/data foundation, payments, and lifecycle code also exist locally. Real external journeys, Phase 5/6 migration deployment, and production launch remain open.

**Document date:** 2026-12-25

**Status:** Phase 0 complete; Phase 1 public scope accepted; Phase 2 discovery/demo scope authorized and implemented locally; the earlier Phase 4 request explicitly authorized the visual editor/developer studio. Phase 3–6 application code and 16 local migration files exist. The editor, payment/lifecycle handlers, and Phase 6 publishing/QR flow are implemented locally with unit and selected rolled-back SQL evidence. Real Auth, verified payment/entitlement, Storage API, email, Razorpay, live publishing, and production journeys are not claimed as verified. The Phase 5 entitlement-window and Phase 6 publishing migrations are unapplied drafts.

## Purpose of this file

This is the navigation and operating contract for future engineering work on MAKE SMILE. It is not a claim that the product is live. Every feature must be implemented, tested, and documented before its status is changed to complete.

## Product vision

MAKE SMILE is a multi-template interactive website platform for personal occasions. Visitors can browse ready-made template demos without an account. A creator selects a template, purchases a one-time editing plan, customizes a project in a visual editor, previews it, and publishes a unique shareable website with a QR code.

The required categories are birthday wishes, romantic proposals, Valentine's Day, marriage proposals, anniversary, sorry and forgiveness, love letters, friendship, festival wishes, congratulations, invitations, interactive games, and special surprises. **All 13 categories now have one distinct published local template and anonymous demo.** The schema-driven visual editor, private draft workflow, and local Phase 6 publishing/QR flow are implemented; the Phase 6 database migration and live creator journey are not deployed or verified.

## Non-negotiable product rules

1. Public template discovery and complete demos must work without login or signup.
2. Demo content is fictional and read-only. Local state may power reveals, paging, animation, clipboard actions, and the matching game; it must never modify or publish an original template.
3. Editing access starts only after verified successful payment. A verified project owner must also have a valid, unexpired editing entitlement, rechecked on every editor load and mutation.
4. Before payment, show a beautiful locked editor preview with a pricing CTA; the preview is read-only and grants no access.
5. The three one-time plans are ₹299 / 24 hours, ₹499 / 168 hours, and ₹999 / 30 days.
6. Expiry revokes editing, disables the published website, triggers notification and deletion workflows, and leaves the user account separate.
7. Project deletion and account deletion are independent operations.
8. The template engine and editor must be configuration-driven and reusable.
9. Mobile-first, accessible, original design is required. Do not copy the reference site's source, branding, or exact layout.
10. No fake features, fake success states, placeholder pages presented as complete, or undocumented capabilities.
11. Never allow arbitrary user-supplied JavaScript or HTML in editor content or configuration.
12. Never commit `.env` files, service role keys, Razorpay secrets, webhook secrets, or other private credentials.

## Architecture at a glance

- **Application:** Next.js App Router, React, TypeScript, handcrafted global CSS design tokens with Tailwind v4 PostCSS configured, and native CSS/IntersectionObserver motion; Framer Motion is not used.
- **Template registry:** `src/lib/templates/registry.ts` is the local source of truth. Every record has a stable ID/slug, category, metadata, thumbnail, preview/demo route, strict content and configuration schemas, editable-field contract, theme, status, version, and curated marketplace ordering.
- **Marketplace:** `/templates` provides search, all 13 category filters, featured/recent/popular/name sorting, responsive cards, and six-card pagination. `/templates/[slug]` provides detail pages; `/templates/[slug]/demo` provides read-only demos.
- **Renderer boundary:** `src/components/templates/template-demo.tsx` uses an explicit ID/version allowlist. Registry data is never evaluated as code. The editor uses the section-driven `EditorTemplate` canvas and the same allowlisted template entry point.
- **Visual studio:** `/studio?template=[slug]` is an anonymous locked three-panel preview. Authenticated owner routes are `/dashboard/projects/[projectId]/edit` and `/dashboard/projects/[projectId]/preview`; private draft creation is available from the dashboard.
- **Editor model:** `src/lib/editor/model.ts` and `src/server/editor.ts` provide strict client/server validation, sanitization, owner/entitlement checks, media ownership checks, autosave/manual-save envelopes, version restore, and private asset delivery.
- **Identity and data:** Supabase Auth with SSR cookie sessions, Supabase PostgreSQL with RLS, and private Supabase Storage foundation are implemented locally. Sixteen versioned migration files exist; Phase 3/4 and recorded Phase 5 migrations have remote records, while the Phase 5 entitlement-window and Phase 6 publishing drafts are unapplied. SQL-role/RLS and selected Phase 4/5 verification passed; live Auth/REST/Storage API/email journeys are not yet verified.
- **Payments:** Razorpay server-created orders, server-side signature/status verification, and signed, idempotent webhook handlers are implemented locally, not connected to a verified live provider journey. No browser success field can grant access.
- **Publishing and QR:** Phase 6 publish/QR routes, owner/public share pages, strict snapshot/media validation, canonical URL checks, and server-side `qrcode` generation are implemented locally. The Phase 6 SQL migration is an unapplied draft; live publishing and production canonical QR scanning remain open.
- **Hosting:** Vercel with isolated Preview and Production environments is the target. A local `next start` check is not a deployment.
- **Background work:** Database-backed deletion and notification queues and the local `/api/cron/process` handler exist. Request-time entitlement checks enforce editing/media/public expiry even if a scheduler is delayed; Vercel scheduling and live cleanup remain unverified.

See [TECHNICAL_ARCHITECTURE.md](TECHNICAL_ARCHITECTURE.md) and [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md).

## Documentation map

| Area | Source of truth |
| --- | --- |
| Research and reference analysis | [docs/research/PHASE_0_RESEARCH.md](docs/research/PHASE_0_RESEARCH.md) |
| Product scope | [PRODUCT_REQUIREMENTS.md](PRODUCT_REQUIREMENTS.md) |
| System and runtime design | [TECHNICAL_ARCHITECTURE.md](TECHNICAL_ARCHITECTURE.md) |
| Database and ER model | [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md) |
| Visual and interaction design | [UI_UX_GUIDELINES.md](UI_UX_GUIDELINES.md), [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) |
| Authentication | [AUTHENTICATION.md](AUTHENTICATION.md) |
| Payments | [PAYMENT_SYSTEM.md](PAYMENT_SYSTEM.md) |
| Expiry and deletion | [ACCESS_EXPIRY.md](ACCESS_EXPIRY.md), [AUTO_DELETION.md](AUTO_DELETION.md) |
| Template engine and editor | [TEMPLATE_ENGINE.md](TEMPLATE_ENGINE.md), [WEBSITE_EDITOR.md](WEBSITE_EDITOR.md) |
| Publishing and QR | [PUBLISHING_SYSTEM.md](PUBLISHING_SYSTEM.md) |
| Administration | [ADMIN_PANEL.md](ADMIN_PANEL.md) |
| Security | [SECURITY.md](SECURITY.md), [docs/security/threat-model.md](docs/security/threat-model.md) |
| SEO and APIs | [SEO.md](SEO.md), [API_DOCUMENTATION.md](API_DOCUMENTATION.md) |
| Testing | [TESTING_STRATEGY.md](TESTING_STRATEGY.md) |
| Deployment and configuration | [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md), [ENVIRONMENT_VARIABLES.md](ENVIRONMENT_VARIABLES.md) |
| Folder plan | [FOLDER_STRUCTURE.md](FOLDER_STRUCTURE.md) |
| Roadmap and risks | [TASKS.md](TASKS.md), [docs/ROADMAP.md](docs/ROADMAP.md), [docs/RISK_COST_ANALYSIS.md](docs/RISK_COST_ANALYSIS.md) |

## Status language

Use these labels literally in documentation and status updates:

- **Phase 0 decided:** an architecture decision made for review; not necessarily implemented.
- **Proposed — approval needed:** a product, legal, vendor, or design choice still requiring approval.
- **Planned:** intended future work with acceptance criteria in `TASKS.md`.
- **Implemented:** code exists in this repository and has passed the relevant checks.
- **Verified in production:** a production deployment and operational checks have been completed.

No feature may be marked Implemented or Verified in production from documentation alone. The registry's `publishedStatus` means inclusion in the public local catalog; it does not mean a user project has been published.

## Phase 2 marketplace status and gate

Phase 0 is complete. The user accepted the Phase 1 public foundation on 2026-12-25 and then explicitly authorized the Phase 2 marketplace/template-library/demo work. That authorized scope includes:

- 13 distinct local templates, one in every required category.
- A searchable, filterable, sortable, paginated public marketplace.
- Standalone template detail pages and anonymous read-only demos with fictional data.
- Distinct interactions including disclosures, a heartbeat, a three-act proposal, album pages, guided apology steps, letter pages, friendship shuffle, a diya toggle, confetti, invitation copy, a real local matching game, and ribbon choices.
- Responsive and reduced-motion browser coverage.

The final Phase 2 marketplace scope is still awaiting explicit user approval. Current local verification is **130 unit tests across 25 files**, a passing production build, and historical **112 Playwright tests** across desktop and mobile Chromium (which predates Phase 6). Historical Phase 2 development/production and 266-viewport evidence is retained in `PROJECT_STATUS.md`.

## Phase 4 visual editor status

The current user request explicitly authorizes the Phase 4 professional visual website builder/developer studio. Implemented locally:

- Three-panel pages/sections, content, media, design, motion, music, and button tools; selected-element inspector; desktop/tablet/mobile canvas.
- Every template's editable fields, strict schema validation, sanitization, section enable/disable/reorder/reset, approved image/audio controls, crop/reorder/remove/delete, safe local buttons, and reduced-motion behavior.
- Debounced autosave, manual save, visible status, local draft recovery, undo/redo, immutable manual-save history/restore, and owner-only private preview.
- Owner and active-entitlement checks on editor mutations, validated asset references, private media routes, payload triggers, guarded deletion, and direct-Storage entitlement/object-existence checks.
- Schema-driven validation and server-rendered preview tests for every editable field across all 13 templates; locked-studio and responsive browser coverage for all templates.

Remote migration records include `phase4_editor` (`20261226033128`), `phase4_asset_delete` (`20261226033221`), `phase4_payload_guards` (`20261226033319`), `phase4_payload_guard_fix` (`20261226033358`), `phase4_storage_guards` (`20261226034357`), and `phase4_version_history` (`20261226041518`). Rolled-back Storage verification passed for active, cross-user, missing-object, existing-object, and expired-entitlement cases. Rolled-back version-history verification passed for titled manual snapshots and title/content restoration as a new version.

**Remaining gate:** a real isolated Auth user with a verified, unexpired entitlement is still required to exercise successful edit/save/recovery/history/media round-trips and real Storage API behavior. Live payment/provider, publishing, email, CI, and production deployment remain open. No live account has been simulated. A local `next start` verification is not a production deployment or launch approval.

## Phase 6 publishing and QR status

Implemented locally:

- `POST /api/projects/[projectId]/publish` with verified owner/current entitlement, strict draft/media validation, canonical-origin fail-closed behavior, bounded slug-conflict retries, and immutable approved snapshots.
- Owner dashboard/editor sharing flow, `/s/[slug]` canonical public snapshots, noindex `/share/[slug]` sharing panels, and owner-only PNG/SVG QR downloads.
- Public-safe settings projection, request-time expiry/availability handling, exact public media-reference checks, and published-media deletion guards.
- **130 unit tests across 25 files**, typecheck, and production build pass. A combined rollback-only Phase 6 SQL behavior probe passed `phase6_publishing_verification_passed`; follow-up queries found zero new helper functions and zero fixture rows.

The Phase 6 migration `20261226060000_phase6_publishing.sql` is an unapplied local draft. Full Phase 6 E2E, real Auth/entitlement/Storage/payment publication and expiry journeys, production QR scanning, deliberate migration apply, deployment, and launch remain separate gates.

## Open decisions requiring explicit approval

1. Transactional email provider, verified sender domain, and notification delivery policy. Resend is researched as a proposed adapter, not connected.
2. Retention and access policy for minimized payment reconciliation records and audit logs. Project content/media deletion must not be delayed by this decision.
3. Upload limits are implemented at 10 MB with approved image/audio signatures. Moderation policy and whether any future multiplayer game needs server-side state remain open; the current matching game is local-only.
4. Confirmation or renaming of the GitHub repository to the requested `make-smile` name. The current sandbox remote is `sachi26697-sketch/Make-smile-`; no remote rename was performed.
5. Final dependency versions for future Razorpay/email services (the installed QR packages are `qrcode` 1.5.4 with `@types/qrcode` 1.5.5 (lockfile-resolved versions)) and real-Supabase verification of the Next.js 16 session-refresh convention (`proxy.ts`; use `middleware.ts` only if Next.js 15 is deliberately pinned).

## Working agreement for future agents

Read `DEVELOPMENT_RULES.md`, `TASKS.md`, and the relevant domain document before changing code. Update `PROJECT_STATUS.md` and `CHANGELOG.md` when work changes state. Keep documentation and code in the same change. Run the relevant tests before claiming completion. Do not switch branches or push to another branch during this Arena session. Preserve the explicit approval gates for marketplace completion, publishing migration/deployment, payments/provider verification, and production launch. Local Phase 6 implementation does not authorize migration deployment or production launch.
