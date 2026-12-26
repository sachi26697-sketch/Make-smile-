# Technical Architecture

**Status:** Phase 0 target architecture with local Phase 1–6 foundation, marketplace/demo, editor, payment/lifecycle, and publishing/QR implementations. Final Phase 2 approval is pending; real external services, Phase 5/6 migration deployment, and production launch remain unverified or unauthorized.

**Goal:** A reusable, secure, mobile-first platform with anonymous demos and temporary paid editing access.

The current local runtime contains the public landing page, a 13-template marketplace, standalone template details, anonymous read-only demos, pricing previews, a locked three-panel visual studio, authenticated private draft/editor/preview/share routes, Supabase browser/server clients, Auth routes, and an authenticated dashboard shell. Supabase PostgreSQL/Storage foundation, Phase 4 editor/payload/Storage/version-history guards, Phase 5 payment/lifecycle handlers, and Phase 6 publishing/QR routes are implemented locally and partially verified with unit and rolled-back SQL tests. Live Razorpay, real Auth/Storage/email journeys, production publishing, Vercel scheduling, and deployment are not connected or verified.

## 1. System context

```mermaid
flowchart LR
    V["Visitor browser"] -->|"Catalog, demos, share links"| N["Next.js App Router on Vercel"]
    C["Creator browser"] -->|"Auth cookies + editor requests"| N
    A["Administrator browser"] -->|"Verified admin requests"| N
    N -->|"Cookie sessions / verified identity"| SA["Supabase Auth"]
    N -->|"Public reads / RLS"| DB["Supabase PostgreSQL"]
    N -->|"Server-only controlled access"| DB
    N -->|"Private media and signed delivery"| ST["Supabase Storage"]
    N -->|"Server-only orders and verification"| RP["Razorpay"]
    S["Vercel Schedule"] -->|"Bearer CRON_SECRET"| N
    N -->|"Outbox adapter only after approval"| EM["Transactional email provider"]
    DB -->|"Durable queue state"| N
```

The browser never receives the Supabase service role key, Razorpay key secret, webhook secret, cron secret, or email API key. Public template reads may use the publishable key with RLS; private operations are mediated by server code.

## 2. Runtime boundaries

### Server Components

Use for catalog data, template metadata, project dashboard reads, public share-page data, and SEO metadata. They keep secrets and database access on the server and reduce client JavaScript.

### Client Components

Use only for browser interaction: editor controls, animation, gestures, local demo state, checkout UI, and other event-driven behavior. Interactive template islands must be explicit and allowlisted.

### Route Handlers and server actions

Use Route Handlers for webhooks, raw request bodies, media delivery, scheduled cleanup, and APIs that need precise HTTP control. Use server actions only for ordinary authenticated mutations with origin checks and validated inputs. Every mutation must verify identity, ownership, entitlement, and schema on the server.

### Service-only server module

`src/server/supabase` contains separate browser, user-scoped server, and service-role client factories. The service client is imported only by server routes, scheduled workers, and admin operations. It bypasses RLS, so every service-role operation must include explicit authorization and validation.

## 3. Request flows

### Public catalog and demo

1. The current local server reads published records from `src/lib/templates/registry.ts`; a future database-backed catalog must use an anon/authenticated client with narrow RLS.
2. The catalog renders without requiring a session.
3. The demo route loads the same registry, validates sample content/configuration, and passes the template version to the renderer allowlist.
4. Interactive demo state stays local unless a template explicitly declares a separately designed backend interaction.
5. No draft project, user media, payment, or admin data is included in the public response.

### Creator editing

1. The server verifies the Supabase Auth user and loads the owned project; an owner without a current entitlement receives the read-only locked state.
2. An active, unexpired entitlement is required for editable controls, every editing mutation, and the local Phase 6 publishing mutation.
3. The editor sends a strict, schema-validated draft envelope to a server mutation with same-origin protection.
4. The server revalidates the schema, sanitizes approved values, checks media ownership, and saves through an owner/entitlement-checked RPC; database payload triggers provide a second boundary.
5. Private preview uses the section-driven editor renderer. The local Phase 6 publication flow stores an approved immutable snapshot and renders it through the same validated template boundary; the database migration remains an unapplied draft.

The payment, publish/share, and expiry/deletion flows below have local handlers/RPCs and tests as described in `PROJECT_STATUS.md`; live provider, Storage, scheduler, and production journeys remain verification gates. Current editor/media/public expiry enforcement is request-time and database-backed as described in the creator-editing flow.

### Payment

1. The server creates a Razorpay order for the selected plan and owned project context.
2. The browser receives only the order ID and public checkout configuration.
3. Checkout returns payment/order/signature fields to the server.
4. The server verifies the signature using the order ID stored in its database and verifies captured payment status.
5. A transaction creates the entitlement. A browser success message alone never grants access.
6. Signed webhooks reconcile asynchronous status and retries idempotently.

### Publish and share

1. The server verifies ownership and active editing access.
2. The project content, settings, template version, and approved media references are stored as an immutable publication snapshot.
3. A high-entropy slug and canonical `/s/[slug]` URL are generated.
4. The public server route checks that the snapshot is active and `access_expires_at > now()` on every request.
5. QR generation encodes the canonical HTTPS URL, not a secret, draft URL, or tracking parameter.

### Expiry and deletion

1. Request-time checks reject editing and public share/media access as soon as the entitlement expires.
2. The scheduled worker claims due deletion jobs in bounded batches.
3. It disables publication and revokes access before irreversible cleanup.
4. It deletes Storage objects through the Storage API and records each result.
5. After media cleanup, it deletes project data in a database transaction and writes a minimal audit event.
6. Notification outbox entries are retried independently; failure does not roll back completed deletion.

See `ACCESS_EXPIRY.md` and `AUTO_DELETION.md` for the exact state machines and limitations.

## 4. Route map

Implemented routes are marked below. Every unmarked future route is an architecture target, not an existing page or handler.

| Status | Route | Audience | Authentication | Purpose |
| --- | --- | --- | --- | --- |
| Implemented | `/`, `/templates`, `/templates/[slug]`, `/templates/[slug]/demo` | Public | None | Landing page, catalog, details, and complete demos |
| Implemented | `/pricing` | Public | None | One-time plan previews |
| Implemented locally | `/s/[slug]` | Public | None; active snapshot/expiry check | Active published website; migration/live journey pending |
| Implemented locally | `/share/[slug]`, `/dashboard/projects/[projectId]/share` | Public/owner | Public noindex panel or verified owner | Sharing and QR panel |
| Implemented locally | `/api/projects/[projectId]/publish`, `/api/projects/[projectId]/qr`, `/api/public/[slug]/assets/[assetId]` | Creator/public | Owner/entitlement or active publication as appropriate | Publish, QR, and controlled public media |
| Implemented | `/login`, `/signup`, `/forgot-password`, `/reset-password` | Public/auth | None | Supabase Auth entry and recovery UI |
| Implemented | `/auth/confirm`, `/auth/signout`, `/api/auth/*` | Public/auth | PKCE/token exchange or verified user as appropriate | Confirmation, sign-out, session, and Auth mutations |
| Implemented | `/dashboard` | Creator | Verified user | Owned project list and private draft creation |
| Implemented | `/studio?template=[slug]` | Public | None | Read-only locked three-panel editor preview with pricing CTA |
| Implemented | `/dashboard/projects/[projectId]/edit` | Creator | Owner; editable state requires active entitlement | Visual editor or locked preview |
| Implemented | `/dashboard/projects/[projectId]/preview` | Creator | Owner | Private draft preview |
| Implemented | `/api/projects` and `/api/projects/[projectId]` | Creator | Verified user/owner; mutations also require entitlement | Private draft creation, listing, reading, and saving |
| Implemented | `/api/projects/[projectId]/versions` | Creator | Owner + active entitlement | Draft history and restore |
| Implemented | `/api/projects/[projectId]/assets` | Creator | Owner; mutations require active entitlement | Private asset listing/upload |
| Implemented | `/api/projects/[projectId]/assets/[assetId]` | Creator | Owner + active entitlement | Private media delivery and guarded deletion |
| Implemented locally | `/account`, `/admin` | Creator/administrator | Verified user/admin as appropriate | Account and audited administration UI; live journeys pending |
| Implemented locally | `/api/webhooks/razorpay` | Razorpay | Webhook signature | Raw-body payment events; live provider verification pending |
| Implemented locally | `/api/cron/process` | Scheduler | `CRON_SECRET` via Bearer or `X-Cron-Secret` | Bounded cleanup worker trigger; Vercel schedule not configured |
| Implemented locally | `/api/public/[slug]/assets/[assetId]` | Authorized visitor | Active publication and snapshot reference check | Controlled published media delivery |

The Phase 0 route list was a contract for Phase 1+ implementation. `PROJECT_STATUS.md` is authoritative for the routes that now exist.

## 5. Data and caching decisions

- Public template catalog data can be cached only with explicit revalidation and publication invalidation.
- Editor, account, payment, and admin responses must never be shared cached responses.
- Expiry-sensitive share and media responses start as dynamic/`no-store`; optimization is allowed only after expiry and invalidation tests prove correctness.
- Do not use a long-lived in-memory queue as the source of truth on Vercel. PostgreSQL is the durable queue and state machine.
- Serverless functions must be stateless and bounded. Cleanup jobs process small batches and checkpoint progress.
- Avoid caching authenticated responses behind a CDN. If caching is introduced later, test cookie refresh, expiry, and cross-user leakage explicitly.

## 6. Scheduler decision

**Local handler:** `GET/POST /api/cron/process` processes bounded, idempotent database jobs and returns only a generic operational result. It accepts the configured `CRON_SECRET` through Bearer authorization or `X-Cron-Secret`.

**Primary proposed production scheduler:** Vercel **Schedules** (the current scheduling API) may invoke that handler on the production deployment with the `CRON_SECRET`; no Vercel schedule is configured yet.

**Why:** it reuses the Next.js server code and avoids a second runtime. The schedule must be configured for the selected Vercel plan; Hobby has different frequency/jitter restrictions from paid plans. Exact timing is not a correctness guarantee because all access checks happen at request time.

**Alternative researched, not active:** Supabase Cron/pg_cron can invoke SQL or Edge Functions. It is useful when a Supabase-native worker is preferred, but Storage deletion still requires an API call and Vault/pg_net introduces additional secret-handling concerns. Do not run both schedulers against the same queue. Any fallback requires an approved architecture update and tests.

No production `vercel.json` schedule is created yet. See `DEPLOYMENT_GUIDE.md` and the official Vercel Schedules documentation in the research report.

## 7. Dependency decisions

| Dependency | Decision | Reason |
| --- | --- | --- |
| Next.js App Router + TypeScript | Required | Requested stack; server/client boundaries and typed routes |
| Tailwind CSS v4 PostCSS | Configured; current UI uses global CSS | Plugin is installed, but no Tailwind utility import is used; handcrafted design tokens in `globals.css` and `experiences.css` remain authoritative |
| Native CSS + IntersectionObserver | Implemented animation approach | No animation dependency; content remains visible and reduced-motion rules are browser-tested |
| `@supabase/supabase-js` + `@supabase/ssr` | Required | Supabase Auth, Data API, Storage, and cookie-based SSR |
| Razorpay server SDK or verified REST adapter | Required server integration | Order creation, status fetch, and signature helpers; raw webhook body remains mandatory |
| `qrcode` | Additional, justified | Server-side PNG/SVG QR generation without an external QR API |
| Zod 4.6.7 | Implemented runtime schema validator | Validate template definitions, editor drafts/settings, Auth input, and API payloads; reject unknown fields and unsafe configuration |
| Transactional email SDK | Optional, only after provider approval | Notification requirement needs a provider; outbox remains provider-neutral |
| Vitest + Playwright | Development only | Unit/integration and real-browser critical journey testing |

Do not add a state manager, rich-text editor, UI kit, QR API, or separate template framework without a documented need.

## 8. Security and reliability boundaries

- PostgreSQL RLS and grants protect direct API access; service-role code has additional explicit checks.
- Private Storage objects are never made public merely to simplify publishing. Authorized media delivery checks active publication or ownership.
- Public share slugs are high entropy; IDs are not a substitute for authorization.
- Template JSON is data, not executable code. Use an allowlist of renderers and actions.
- Payment state transitions and deletion jobs are idempotent and retryable.
- Audit logs retain minimal metadata and intentionally do not cascade away when project/account rows are deleted.
- Backups, CDN caches, logs, and third-party copies require a separate retention/deletion disclosure; application deletion cannot guarantee their immediate erasure.

## 9. Architecture artifacts

- [Research report](docs/research/PHASE_0_RESEARCH.md)
- [Database schema and ER diagram](DATABASE_SCHEMA.md)
- [Security architecture](SECURITY.md)
- [Threat model](docs/security/threat-model.md)
- [Folder structure](FOLDER_STRUCTURE.md)
- [API contract](API_DOCUMENTATION.md)
- [Deployment guide](DEPLOYMENT_GUIDE.md)
