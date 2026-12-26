# Architecture Decision Records

**Status:** Phase 0 decisions for review; not implementation completion records.

## ADR-001 — Next.js App Router with server-first boundaries

**Decision:** Use Next.js App Router, TypeScript, Server Components for data/secrets, and Client Components only for interaction.

**Rationale:** Supports the requested stack, reduces browser JavaScript, and keeps credentials out of client bundles.

**Consequence:** Cache and session-refresh behavior must be tested against the pinned Next.js version.

## ADR-002 — Supabase Auth SSR with separate clients

**Decision:** Use `@supabase/ssr` cookie sessions, browser/server clients, and a server-only service client.

**Rationale:** Provides Auth integration with Next.js while preserving a clear privileged boundary.

**Consequence:** Use the correct Proxy/Middleware convention and verified identity checks; review package upgrades.

## ADR-003 — RLS plus server-mediated private mutations

**Decision:** Enable RLS and least-privilege grants on every exposed table; private writes go through validated server operations.

**Rationale:** Prevents broad client updates from changing ownership, prices, expiry, or deletion state.

**Consequence:** More server code and integration tests are required, but direct API exposure is reduced.

## ADR-004 — Immutable publication snapshots

**Decision:** Store drafts separately from published snapshots and include the template version.

**Rationale:** Draft edits must not silently alter an existing shared memory; expiry can disable the snapshot independently.

**Consequence:** Publishing requires an explicit atomic snapshot operation and cache strategy.

## ADR-005 — Private Storage with checked media delivery

**Decision:** Keep user media private and use a checked media route for owner or active-publication access.

**Rationale:** Makes a public bucket unnecessary and avoids exposing draft objects.

**Consequence:** Signed URL/CDN/browser retention must be tested and disclosed; deletion uses Storage APIs.

## ADR-006 — Razorpay verified captured payment before access

**Decision:** Create orders server-side, verify checkout signatures, confirm captured status, and process signed idempotent webhooks.

**Rationale:** Browser callback fields and authorized-only events are not sufficient proof for paid access.

**Consequence:** Requires reconciliation and careful handling of retries/out-of-order events.

## ADR-007 — Vercel Schedules as primary cleanup trigger

**Decision:** Use a secret-checked Next.js cleanup route invoked by Vercel Schedules; Supabase Cron is an alternative only.

**Rationale:** Reuses the application server code and avoids a second always-on runtime.

**Consequence:** Plan-specific timing/jitter and scheduler outages require durable queues and request-time expiry checks.

## ADR-008 — Zero-grace default deletion with staged cleanup

**Decision:** Queue project deletion immediately at expiry/manual request; disable access first, delete Storage objects, then delete rows and audit.

**Rationale:** Matches the requested lifecycle while respecting the lack of atomic Postgres/Storage transactions.

**Consequence:** Cleanup is eventually consistent and retryable; any grace period requires explicit approval.

## ADR-009 — Server-side `qrcode` generation

**Decision:** Generate PNG/SVG QR codes on the server with `qrcode`, encoding the canonical public URL.

**Rationale:** Avoids an external QR API and keeps secrets/share logic server-controlled.

**Consequence:** QR capacity, error correction, quiet zone, and scanning need tests.

## ADR-010 — Provider-neutral notification outbox

**Decision:** Store notification intent in Postgres and use an approved server-side email adapter later.

**Rationale:** Supabase Auth does not provide the required custom expiry notification workflow by itself; a provider must be selected rather than invented.

**Consequence:** Email provider, verified domain, quotas, and delivery semantics remain approval items.

## ADR-011 — Original editorial design system

**Decision:** Use a warm editorial memory-card identity with mobile-first layouts and reduced-motion support.

**Rationale:** Learns from the reference's engagement patterns without copying its branding/layout and avoids generic default UI.

**Consequence:** Final visual assets, fonts, and template-specific designs require design review and licensing.
