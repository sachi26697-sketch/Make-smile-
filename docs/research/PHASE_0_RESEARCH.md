# Phase 0 Research Report

**Research date:** 2026-12-25 (UTC)

**Scope:** Reference interaction analysis and current official documentation for the requested MAKE SMILE stack.

**Status:** Historical Phase 0 research complete. Current implementation status: [PROJECT_STATUS.md](../../PROJECT_STATUS.md).

## 1. Method and evidence limits

The reference page's publicly returned content was reviewed at `https://will-she-say-yes.vercel.app/`. The analysis below distinguishes observable content from behavior that still needs a real browser/mobile audit. No reference source code, branding, images, or exact layout will be copied.

Official documentation was reviewed for Next.js, Supabase Auth/SSR/Postgres/RLS/Storage/Cron, Razorpay Orders/Payments/Webhooks, Vercel Deployments/Environment Variables/Schedules, Motion accessibility, node-qrcode, Tailwind CSS, Vitest, and Playwright. Documentation changes over time; exact dependency versions and version-sensitive behavior must be rechecked during Phase 1.

## 2. Reference website analysis

| Observed area | Reference pattern | MAKE SMILE design response | Validation still needed |
| --- | --- | --- | --- |
| Narrative presentation | Proposal story, countdown, photo reveal, and locked content create anticipation | Use a clear occasion narrative and meaningful reveals in individual templates, with MAKE SMILE catalog navigation | Browser test reveal states, timing, and reduced motion |
| Interactive feedback | Tap-to-send-courage and voting dots provide immediate engagement | Use accessible tap/press feedback and allowlisted local demo interactions; do not imply persistent voting unless built | Test touch, keyboard, duplicate actions, and backend scope |
| Social sharing | WhatsApp/remind/share actions make the experience distributable | Provide copy-link/native share and canonical QR sharing without copying the reference layout | Test mobile share targets and canonical URLs |
| Content-led cards | Photos, tips, wishes, and gift areas organize the page | Use original editorial memory-card layouts and template-specific content schemas | Visual/responsive audit and asset licensing |
| Payment entry point | Gift fund references Razorpay | Keep Razorpay server verification and captured-status checks; reference payment features are not automatically in scope | Test actual Razorpay Test mode integration |
| Mobile engagement | Short actions and social prompts encourage return visits | Mobile-first reading flow, touch targets, and clear next actions | Device/browser matrix and accessibility testing |

### 2.1 Requested visual and interaction dimensions

| Dimension | Evidence available in Phase 0 | What remains unverified / design rule |
| --- | --- | --- |
| Visual presentation | The returned content is a single narrative proposal page with photo, countdown, voting, tips, sharing, and gift sections | Exact colors, spacing, imagery treatment, and responsive composition require a browser visual audit; MAKE SMILE uses its own editorial system |
| Typography combinations | Text content is available, but computed font families, weights, and fallbacks are not exposed by the text extraction | No reference font combination is claimed; MAKE SMILE proposes and license-reviews its own display/body pairing |
| Interactive buttons | Labels such as Send a tip, Chip in for the gift, Add your dot, and Share on WhatsApp are observable | Visual states, disabled states, touch behavior, and accessibility require browser testing; every MAKE SMILE action needs a real state |
| Animations | Countdown, locked reveal, tap, and voting concepts imply interaction, but exact animation behavior is not established by text extraction | Do not copy or invent reference motion; implement accessible entrance/feedback motion with reduced-motion alternatives |
| Page transitions | The text extraction does not establish route transitions or shared-layout behavior | Browser/route audit required; MAKE SMILE will test real App Router navigation rather than claiming a reference transition |
| Mobile responsiveness | The reference is a social sharing experience, but no device/browser test was performed in Phase 0 | MAKE SMILE has an explicit mobile-first requirement and a device/viewport test matrix |

**Original identity decision:** MAKE SMILE will use a warm editorial memory-card visual system and a catalog-first product structure. It will not reproduce the reference site's proposal wording, branding, source, or exact layout.

## 3. Official documentation findings

### 3.1 Next.js architecture and App Router

Official sources: [Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components), [Route Handlers](https://nextjs.org/docs/app/getting-started/route-handlers), [Dynamic Routes](https://nextjs.org/docs/app/api-reference/file-conventions/dynamic-routes), [Caching](https://nextjs.org/docs/app/getting-started/caching).

Findings:

- Server Components are the default and are appropriate for database/secret access; Client Components are needed for state, events, browser APIs, and animation.
- Route Handlers provide Web Request/Response APIs for custom HTTP endpoints and are not cached by default in the documented model; caching behavior is version/config dependent.
- Dynamic segments use `[param]`; metadata and route params have version-specific async behavior.
- Cache Components/`use cache` and related APIs are version-sensitive. Do not assume an older caching example applies to the pinned release.

**Decision:** use Server Components for data/secrets, small Client Component islands for interaction, Route Handlers for webhooks/raw bodies/media/scheduler, and explicit dynamic/no-store behavior for expiry-sensitive responses. Pin Next.js before writing cache code.

### 3.2 Supabase Auth and SSR

Official sources: [Server-Side Rendering](https://supabase.com/docs/guides/auth/server-side), [Creating a Supabase client for SSR](https://supabase.com/docs/guides/auth/server-side/creating-a-client?environment=route-handler&framework=nextjs), [User sessions](https://supabase.com/docs/guides/auth/sessions), [User Management](https://supabase.com/docs/guides/auth/managing-user-data).

Findings:

- SSR uses cookie-based sessions through `@supabase/ssr`; the current Next.js example uses `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- Server Components cannot write cookies; a session refresh Proxy/Middleware step is required. Next.js 16 uses `proxy.ts`; Next.js 15 and earlier use `middleware.ts`.
- `@supabase/ssr` releases before 1.0 may include breaking changes; review upgrade notes.
- Do not trust `getSession()` for server authorization. Use verified claims (`getClaims()`) or a fresh `getUser()` lookup as appropriate.
- Auth user deletion invalidates future session renewal but does not retroactively invalidate every already-issued JWT. Sensitive operations need bounded token lifetime/session checks.

**Decision:** use separate browser/server/service clients, PKCE, verified server identity, and the session-refresh convention matching the pinned Next.js major version.

### 3.3 PostgreSQL schema, indexes, and RLS

Official sources: [Tables and data](https://supabase.com/docs/guides/database/tables), [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security), [Securing your API](https://supabase.com/docs/guides/database/hardening-data-api), [Indexes](https://supabase.com/docs/guides/database/postgres/indexes).

Findings:

- RLS and grants are separate controls. Enable RLS on every exposed table and grant only required operations; adding a policy does not revoke broad default grants.
- Use `USING`/`WITH CHECK` appropriately, separate operation policies, and `(select auth.uid())` patterns where recommended.
- Index columns used by policies and queries; avoid unindexed cross-table policy scans where possible.
- Security-definer functions can cross table boundaries but require careful ownership, `search_path`, execution grants, and tests.

**Decision:** use normalized lifecycle tables, immutable publication snapshots, integer paise, explicit indexes, and server-mediated private mutations. Deny direct client access to privileged tables.

### 3.4 Supabase Storage security

Official sources: [Storage Access Control](https://supabase.com/docs/guides/storage/access-control), [Storage permissions](https://supabase.com/docs/guides/storage/security/permissions), [Smart CDN](https://supabase.com/docs/guides/storage/cdn/smart-cdn), [Upload FAQ](https://supabase.com/docs/guides/storage/uploads/faq).

Findings:

- Storage supports RLS policies on `storage.objects`; service keys bypass RLS and must remain server-side.
- Public buckets skip some policy checks; private objects and signed URLs have different access behavior.
- Signed URL expiry does not necessarily purge CDN/browser copies. Object deletion initiates invalidation, which can take time to propagate.
- Do not directly delete Storage metadata with SQL; use Storage APIs and account for partial/orphaned uploads.

**Decision:** private user-media bucket, server-mediated validated uploads, random object keys, checked media delivery, and Storage API deletion with retryable metadata.

### 3.5 Razorpay payment verification and webhooks

Official sources: [Integration Steps](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps), [Create an Order](https://razorpay.com/docs/us/api/orders/create/?preferred-country=US), [About Webhooks](https://razorpay.com/docs/webhooks), [Validate and Test Webhooks](https://razorpay.com/docs/webhooks/validate-test), [Payments Webhook Events](https://razorpay.com/docs/webhooks/payments/?preferred-country=IN).

Findings:

- Create an order on the server for each payment attempt; amount is in the currency's smallest unit (INR paise).
- Verify the checkout signature on the server using the database order ID, payment ID, and key secret. Browser fields are untrusted.
- Webhook signatures use HMAC-SHA256 over the **raw request body** with the distinct webhook secret and `X-Razorpay-Signature`.
- Webhooks can be duplicated/retried and delivered out of order. Non-2xx/timeout responses are failures; Razorpay documents retries for up to 24 hours and expects a timely 2xx response.
- Subscribe to relevant payment/order events and reconcile with API status when needed. Test and Live webhooks/credentials are separate.

**Decision:** server orders, signature + captured-status verification before entitlement, raw-body webhook verification, event-ID idempotency, and asynchronous bounded processing.

### 3.6 Vercel deployment, environment variables, and scheduling

Official sources: [Deploying Git Repositories](https://vercel.com/docs/deployments/git), [Environment variables](https://vercel.com/docs/environment-variables), [Schedules](https://vercel.com/docs/schedules), [Schedules Configuration](https://vercel.com/docs/schedules/configuration), [Generated URLs](https://vercel.com/docs/deployments/generated-urls).

Findings:

- Vercel provides Local, Preview, and Production environments and Git-based preview/production deployments.
- Environment variables are encrypted at rest; changes apply to new deployments, so redeploy after changes. Keep credentials out of browser HTML/JS/API responses.
- Current Schedules configuration supports path targets and `requestMethod`; path schedules can use `CRON_SECRET` bearer authentication. Schedules replace legacy Cron Jobs.
- Schedules run on production for the legacy cron model; plan-specific frequency/jitter restrictions apply, including Hobby limitations.
- Generated deployment URLs may have `noindex` behavior; use a canonical production domain for sharing/SEO.

**Decision:** use Vercel for hosting and proposed Schedules for cleanup, with a secret-checked server route and request-time expiry enforcement. Validate exact schedule syntax/plan limits before deployment.

### 3.7 Scheduled expiry and cleanup alternatives

Official sources: [Supabase Cron](https://supabase.com/docs/guides/cron), [Cron quickstart](https://supabase.com/docs/guides/cron/quickstart), [Scheduling Edge Functions](https://supabase.com/docs/guides/functions/schedule-functions).

Findings:

- Supabase Cron uses pg_cron and can invoke SQL or Edge Functions through pg_net.
- Edge Function scheduling with Vault secrets introduces additional secret-handling considerations; Supabase documents that decrypted keys can be visible to roles with database access while requests wait.
- Storage deletion still requires a Storage API call, so a database-only cron function is insufficient for the full lifecycle.

**Decision:** Vercel Schedules is the primary proposed trigger to reuse Next.js server code. Supabase Cron is a researched alternative only, not an active second worker. Request-time checks remain mandatory.

### 3.8 QR code generation

Official source: [node-qrcode GitHub README](https://github.com/soldair/node-qrcode).

Findings:

- The `qrcode` package supports server-side `toDataURL()` (PNG data URL) and `toString()` with SVG output.
- Error correction levels range from L (~7%) to H (~30%); M is the default and a reasonable initial choice.
- Capacity depends on content/version/error correction; preserve a quiet zone and test scanning.

**Decision:** generate QR codes on the server with `qrcode`, encode only the canonical public URL, and avoid an external QR image service.

### 3.9 SEO and public dynamic routes

Official sources: [Metadata and OG images](https://nextjs.org/docs/app/getting-started/metadata-and-og-images), [generateMetadata](https://nextjs.org/docs/app/api-reference/functions/generate-metadata), [robots.txt](https://nextjs.org/docs/app/api-reference/file-conventions/metadata/robots), [Dynamic Route Segments](https://nextjs.org/docs/app/api-reference/file-conventions/dynamic-routes).

Findings:

- Metadata APIs are supported in Server Components; dynamic metadata can use route params and data fetching.
- App Router supports `robots` and `sitemap` metadata files and dynamic OG images.
- Crawlers may expect metadata in the initial head; streaming metadata behavior is version/browser-dependent.

**Decision:** use server-generated metadata with the same active/expiry checks as public pages, canonical URLs, robots/sitemap, and correct disabled/deleted statuses.

### 3.10 Data deletion and privacy

Official sources: [Supabase User Management](https://supabase.com/docs/guides/auth/managing-user-data), [Storage Upload FAQ](https://supabase.com/docs/guides/storage/uploads/faq), [Storage Smart CDN](https://supabase.com/docs/guides/storage/cdn/smart-cdn).

Findings:

- Use `auth.admin.deleteUser()` from a server with a service role key; do not expose that key or directly manipulate Auth with client code.
- Auth user deletion can be blocked while the user owns Storage objects; remove/reassign objects first.
- Existing access tokens can remain valid until expiry; session checks and short token lifetimes are needed for sensitive operations.
- Application deletion cannot instantly erase backups, logs, CDN/browser caches, or third-party provider copies.

**Decision:** separate project and account deletion, clean Storage before Auth deletion, preserve minimal audit evidence, and disclose residual retention limits in the privacy policy.

### 3.11 Automated testing

Official sources: [Vitest Getting Started](https://vitest.dev/guide/), [Playwright Installation](https://playwright.dev/docs/intro), [Playwright Writing Tests](https://playwright.dev/docs/writing-tests), [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security).

Findings:

- Vitest provides TypeScript-friendly unit testing and requires a compatible Vite/Node runtime.
- Playwright supports real browser and mobile emulation with isolated contexts and web-first assertions.
- Supabase recommends SQL tests under `supabase/tests` for RLS allow/deny behavior and `supabase test db`.

**Decision:** use Vitest + Playwright + Supabase database tests, with dedicated payment, expiry, deletion, security, mobile, and accessibility suites.

### 3.12 Tailwind CSS and Motion

Official sources: [Tailwind CSS with Next.js](https://tailwindcss.com/docs/installation/framework-guides/nextjs), [Motion accessibility](https://motion.dev/docs/react-accessibility).

Findings:

- Current Tailwind Next.js guidance uses `@tailwindcss/postcss`, `postcss.config.mjs`, and `@import "tailwindcss"`.
- Motion documents `MotionConfig reducedMotion="user"` and `useReducedMotion` for accessible animation. Package/import naming and versions must be checked against the selected release.

**Decision:** use the requested Tailwind/Motion stack with design tokens and reduced-motion support; pin one compatible package/import convention during Phase 1.

## 4. Limitations, risks, and external dependencies

| Dependency/area | Limitation or risk | Required handling |
| --- | --- | --- |
| Vercel serverless | No reliable long-lived in-memory worker; schedule timing/plan limits vary | Durable Postgres queue, bounded batches, request-time expiry, monitoring |
| Supabase Auth | Existing JWTs can remain valid after user deletion; SSR packages have upgrade sensitivity | Short tokens, session checks, pinned versions, upgrade review |
| Supabase RLS | Broad default grants can bypass the intended policy if not revoked | Explicit grants + RLS + allow/deny tests |
| Supabase Storage | CDN/signed URL/browser copies and ownership constraints affect deletion | Storage API deletion, object cleanup before Auth deletion, privacy disclosure |
| Razorpay | Webhook retries/out-of-order events, account approval, fees, settlement dependencies | Signature + captured-status checks, idempotency, reconciliation, Test/Live isolation |
| Vercel Schedules | Plan-specific frequency/jitter and production-only behavior | Validate plan/config; alert on missed runs; never rely on scheduler for access control |
| Email provider | Not selected/connected; domain verification and delivery quotas | Provider-neutral outbox; approval and delivery tests before claiming notification |
| QR library | Capacity/error correction and scanning depend on content/output | Server generation, canonical URL, M/H correction as appropriate, scan tests |
| Third-party copies | Backups/logs/CDN/email copies may outlive application deletion | Document retention and deletion limitations; approve privacy policy |
| Repository name | Current remote is `Make-smile-`, requested target is `make-smile` | Confirm/rename through GitHub approval; no remote change in Phase 0 |

## 5. Official pricing references for the later cost review

- [Supabase Pricing](https://supabase.com/pricing)
- [Vercel Pricing](https://vercel.com/pricing)
- [Razorpay Pricing](https://razorpay.com/pricing/)
- [Resend Documentation](https://resend.com/docs/introduction) and its current pricing/quota pages must be checked if selected.

Prices are time-sensitive and region/plan/usage dependent. The risk/cost document labels research snapshots and does not treat them as billing quotes.

## 6. Research conclusions carried into architecture

1. Use a server-first Next.js architecture with small client interaction islands.
2. Use Supabase Auth SSR cookies, verified identity, explicit RLS/grants, and private Storage.
3. Use Razorpay server orders + signature/captured-status verification + raw-body idempotent webhooks.
4. Use durable database queues and request-time expiry; do not rely on a scheduler alone.
5. Use server-side QR generation and canonical public dynamic routes with metadata.
6. Treat deletion as a multi-stage, retryable workflow with separate account deletion and explicit third-party retention limitations.
7. Keep all unimplemented capabilities clearly marked and resolve the listed approval items before Phase 1.
