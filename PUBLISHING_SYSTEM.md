# Publishing System

**Status:** Phase 6 publishing/QR implementation exists locally and has unit, typecheck, production-build, and rollback-only SQL behavior coverage. The Phase 6 migration is an unapplied local draft. No production deployment, live Supabase/Auth/Storage publication journey, or launch approval has occurred.

## 1. Publish requirements

A project can be published only when:

- The verified user owns it.
- The template/version is approved and published.
- The complete content and settings pass server-side schema validation.
- Every referenced image/audio asset belongs to the same project and matches its registered path and media type.
- The user has a current, unexpired editing entitlement; a future `starts_at` window does not grant access early.

Publishing captures an approved snapshot of the template version, title, content, settings, and media references. Draft edits after publication do not alter that snapshot until the user explicitly republishes. Republishing atomically replaces the current snapshot and retains the existing slug; a deleted publication is not resurrected.

The server route is `POST /api/projects/[projectId]/publish`. It authorizes the editor draft, verifies the user, requires a valid canonical `NEXT_PUBLIC_APP_URL`, and calls the service-only `publish_project_snapshot` RPC. It retries only slug-specific unique conflicts, up to four times, with a fresh random slug.

## 2. Share URL and owner controls

- Canonical public route: `/s/[slug]`.
- Public sharing panel: `/share/[slug]`; it is `noindex` and links to the canonical published page.
- Private owner sharing dashboard: `/dashboard/projects/[projectId]/share`.
- Generated slugs use 32 random bytes encoded as base64url (43 URL-safe characters), with a database uniqueness constraint. Sequential project IDs are not public slugs.
- The canonical origin comes from `NEXT_PUBLIC_APP_URL`. Publishing and QR generation fail closed with `503` when it is missing or invalid; they do not silently publish a localhost or preview URL.
- The URL contains no payment ID, service key, draft token, or tracking parameter.
- The editor navigates to the returned owner `shareUrl`; the response also contains relative `url`, absolute `publicUrl`, `publicShareUrl`, QR paths, and `accessExpiresAt`.

## 3. QR code generation

The server-only `qrcode` Node library is used; no external QR image API is required.

- `GET /api/projects/[projectId]/qr?format=png` returns a 2048-pixel PNG.
- `GET /api/projects/[projectId]/qr?format=svg` returns scalable SVG.
- `download=1` selects an attachment; otherwise the response is inline.
- Error correction is `M`, the quiet zone is preserved, and modules/background use high contrast.
- The encoded target is the exact absolute canonical `/s/[slug]` URL, never a secret or request-derived host.
- QR generation requires a verified owner, an active owned publication, current entitlement/public availability, and a valid canonical URL. Expired, disabled, deleted, or unconfigured cases do not produce a seemingly active QR download.
- PNG/SVG responses use private no-store and `noindex, nofollow` headers.

## 4. Public share route

The server performs availability and validation checks on every request:

1. Resolve the slug through the service-only `get_public_site_snapshot` RPC.
2. Require an active publication, an unexpired snapshot, a current entitlement, and an approved template/version.
3. Validate the complete snapshot again with the editor schema.
4. Project only public-safe settings; private Storage paths are not sent to browser HTML.
5. Render the snapshot through the allowlisted template renderer and emit snapshot-derived metadata.

Disabled/expired sites return a real `410 Gone` state with `noindex` and no-store behavior when the service status lookup is available. Deleted sites and unknown slugs return `404`; missing service configuration returns a truthful `503`, not a guessed availability state.

## 5. Media in published sites

User media remains in private Storage. `GET /api/public/[slug]/assets/[assetId]` first resolves the active public snapshot, then requires an exact asset reference in that snapshot, the same project, and matching registered media type before downloading through the service client. It does not expose private bucket URLs or use shared caching for authorized responses. Private owner media continues to use the separate owner/entitlement-checked project asset route.

The asset deletion route and database guards prevent deleting bytes still referenced by an active published snapshot. A revision without the asset must be published before deletion; conflicts are returned as `409` by the Next.js route.

## 6. Sharing and SEO

- Provide copy-link and native share actions where supported.
- `/s/[slug]` emits Open Graph/Twitter metadata from the approved snapshot without private fields; `/share/[slug]` and owner dashboards are `noindex`.
- Canonical and QR URLs use the configured production origin.
- Include only active published sites in a future sitemap. Sitemap/robots App Router files remain planned; robots directives are not a privacy control.
- See `SEO.md` for indexing and disabled-page behavior.

## 7. Expiry and withdrawal

At expiry, request-time checks disable public access immediately even if the cleanup worker is delayed. The lifecycle worker subsequently queues/deletes snapshot and project data according to the lifecycle implementation. Manual project deletion follows the same disable-and-queue path. A cached old response, signed URL, or QR image is not proof that the site remains active.

## 8. Publishing tests and release gates

Implemented local coverage includes slug entropy/conflict handling, canonical URL validation, publish/QR route contracts, QR PNG/SVG generation, strict public snapshot parsing, public-safe settings, availability status handling, and responsive mock browser checks.

A combined rollback-only Phase 6 SQL probe passed `phase6_publishing_verification_passed` for snapshot creation, owner metadata, cross-user denial, published-media deletion protection, expiry, and deleted-publication non-resurrection. A follow-up query found zero new helper functions and zero disposable fixture rows. The reusable fixture is `supabase/tests/phase6_publishing_verification.sql`; it is not a live Auth/REST/Storage journey.

Before release, still require real isolated Auth/entitlement/Storage/payment publication and expiry journeys, QR scanning against the production canonical URL, full Phase 6 E2E coverage, a deliberate reviewed migration apply in a test environment, and explicit deployment/launch approval.
