# API Documentation

**Status:** Auth, project/editor, private-media, payment, lifecycle, admin, account-deletion, Phase 6 publishing/QR, public-media, and Phase 7 admin/catalog route handlers exist locally. They have unit/validation coverage and selected rolled-back SQL verification; real Supabase Auth/REST/Storage API, Razorpay, email, and production journeys remain unverified. The Phase 5 entitlement-window, Phase 6 publishing, and Phase 7 super-admin migrations are unapplied local drafts. Routes listed under “planned” below are not implemented.

## 1. Conventions

- Base URL: the canonical Next.js deployment origin; local development uses the configured local origin.
- Content type: `application/json` except multipart media uploads. Media delivery returns the approved bytes with private no-store headers.
- Authentication: Supabase SSR cookies for user routes. A verified Auth user is required; project mutations additionally require ownership and, where editing is involved, a current unexpired entitlement.
- Mutations require a same-origin `Origin` header appropriate to cookie authentication. The server derives the expected origin from the actual Host, not a client-supplied `X-Forwarded-Host`.
- IDs in examples are placeholders. Never use real credentials or user data in documentation.
- JSON bodies are strict and size-bounded. Content and settings are validated on the server; media references must belong to the same owned project and match uploaded metadata.
- Private responses use `Cache-Control: private, no-store, max-age=0`, `Pragma: no-cache`, and `Expires: 0`.
- Current route errors use a simple safe shape:

```json
{
  "error": "A human-readable, safe error message"
}
```

Use appropriate `400`, `401`, `403`, `404`, `409`, `410`, `413`, `429`, `500`, and `503` responses. Do not return another user's existence or private data in error messages. Provider details are not exposed. Publication/media conflicts use `409`; unavailable expired/disabled publications use `410`; deleted/unknown publications use `404`.

## 2. Implemented project and editor endpoints

| Method | Path | Auth / purpose |
| --- | --- | --- |
| GET | `/api/projects` | Verified user: list owned projects |
| POST | `/api/projects` | Verified user + same origin: create a private draft from an approved template |
| GET | `/api/projects/[projectId]` | Owner: read a draft, its settings, asset metadata, and current `canEdit` state |
| PUT | `/api/projects/[projectId]` | Owner + active entitlement + same origin: validate and save a complete draft |
| GET | `/api/projects/[projectId]/versions` | Owner + active entitlement: list up to 50 immutable draft snapshots |
| POST | `/api/projects/[projectId]/versions` | Owner + active entitlement + same origin: restore a version as a new draft version |
| GET | `/api/projects/[projectId]/assets` | Owner: list owned asset metadata |
| POST | `/api/projects/[projectId]/assets` | Owner + active entitlement + same origin: upload one approved image or audio file |
| GET | `/api/projects/[projectId]/assets/[assetId]` | Owner + active entitlement: download private asset bytes through the checked route |
| DELETE | `/api/projects/[projectId]/assets/[assetId]` | Owner + active entitlement + same origin: save a reference-free draft, then remove Storage bytes before metadata; published-media conflicts return `409` |
| POST | `/api/projects/[projectId]/publish` | Owner + active entitlement + same origin + valid canonical origin: validate and create/replace an approved publication snapshot |
| GET | `/api/projects/[projectId]/qr` | Verified owner + active owned publication: download the canonical PNG/SVG QR; private no-store/noindex headers |
| GET | `/api/public/[slug]/assets/[assetId]` | Anonymous only after active public snapshot/expiry and exact project asset-reference checks |

### Create a private draft

```json
{
  "templateSlug": "birthday-bloom",
  "title": "A personal occasion"
}
```

The server chooses the published template/version and default editable content/settings. It does not trust a browser-supplied owner, template version, entitlement, expiry, payment, or publication flag. Draft creation does not itself grant editing access.

### Save a draft

```json
{
  "mode": "autosave",
  "draft": {
    "title": "A personal occasion",
    "content": {
      "recipient": "Aarav",
      "message": "A validated birthday message",
      "wish": "A validated wish"
    },
    "settings": {
      "theme": "blush",
      "layout": "card",
      "accent": "#a43f58",
      "font": "display",
      "images": [],
      "sections": [
        { "id": "section-1", "label": "Recipient", "fieldKey": "recipient", "enabled": true },
        { "id": "section-2", "label": "Birthday message", "fieldKey": "message", "enabled": true },
        { "id": "section-3", "label": "Hidden wish", "fieldKey": "wish", "enabled": true }
      ],
      "effects": {
        "entrance": "fade",
        "floatingHearts": false,
        "confetti": false,
        "scrollReveal": true,
        "pageTransition": "fade"
      },
      "audio": { "enabled": false, "volume": 0.45, "asset": null },
      "button": { "enabled": true, "label": "Keep this memory", "action": "copy" }
    }
  }
}
```

This is a complete `birthday-bloom` draft; other templates require their own declared content keys and approved settings. `mode` is `autosave` or `manual`; manual saves create an immutable `project_versions` snapshot. The server validates the complete draft, not only the changed field, and returns `{ "saved": true, "mode": ..., "projectId": ..., "savedAt": ... }` only after the database save succeeds.

### Restore a version

```json
{
  "versionId": "placeholder-version-uuid"
}
```

The version must belong to the same project. History entries include `versionNumber`, `title`, `status`, and `createdAt`. Restoration writes the selected snapshot's title, content, and settings to the current draft and creates a new titled version; it never erases history. The response contains fresh owner-checked project and asset data.

### Upload and delete media

Uploads use multipart form data with exactly one `file` field. The server generates a random private object key, checks file size/type/signature, uploads through Supabase Storage, and registers metadata only if the object exists. Approved limits are 10 MB; images are JPEG/PNG/WebP/AVIF and audio is MP3/WAV/OGG.

Deletion requires a `draft` envelope containing the same complete, valid draft object shown above, with the relevant image or audio reference removed. The route saves that draft first, removes the owned object through the Storage API, and then deletes its metadata through `delete_project_asset`. If Storage cleanup fails, metadata is retained for a safe retry. “Remove from page” and “Delete upload” are intentionally separate client actions.

### Publish and share

`POST /api/projects/[projectId]/publish` accepts a strict `{ "draft": ... }` envelope containing the same complete validated draft used by the editor. The server derives the owner from the verified session and the publication state from the database; browser-supplied owner, payment, expiry, or publication flags are not trusted. A missing/invalid `NEXT_PUBLIC_APP_URL` fails with `503` before the publication RPC.

A successful `201` response has this shape (IDs and URLs are placeholders):

```json
{
  "published": true,
  "slug": "abcdefghijklmnopqrstuvwxyz12",
  "url": "/s/abcdefghijklmnopqrstuvwxyz12",
  "publicUrl": "https://makesmile.example/s/abcdefghijklmnopqrstuvwxyz12",
  "shareUrl": "/dashboard/projects/10000000-0000-4000-8000-000000000001/share",
  "publicShareUrl": "/share/abcdefghijklmnopqrstuvwxyz12",
  "qrPngUrl": "/api/projects/10000000-0000-4000-8000-000000000001/qr?format=png",
  "qrSvgUrl": "/api/projects/10000000-0000-4000-8000-000000000001/qr?format=svg",
  "accessExpiresAt": "2026-12-26T00:00:00.000Z"
}
```

The slug is generated from 32 random bytes encoded as base64url. Only slug-specific unique violations are retried, with a fresh slug and a bounded attempt count. The owner share page is private; `/share/[slug]` is a noindex sharing panel; `/s/[slug]` is the canonical public snapshot.

`GET /api/projects/[projectId]/qr?format=png|svg` returns image bytes, not a JSON QR payload. `download=1` selects attachment disposition. The QR encodes the exact absolute canonical `/s/[slug]` URL and is unavailable for expired, disabled, deleted, or unconfigured publications.

## 3. Implemented Auth endpoints

| Method | Path | Purpose / limitation |
| --- | --- | --- |
| POST | `/api/auth/signup` | Supabase sign-up with a Host-derived confirmation redirect; real email delivery unverified |
| POST | `/api/auth/login` | Supabase password sign-in with rate limiting |
| POST | `/api/auth/logout` | Supabase sign-out; same-origin mutation |
| GET | `/api/auth/session` | Safe configured/user session summary; anonymous responses contain a null user |
| POST | `/api/auth/recovery` | Password-recovery request with enumeration-resistant response; real email unverified |
| POST | `/api/auth/reset-password` | Verified-user password update after a recovery session |
| GET | `/auth/confirm` | PKCE/token exchange and safe local redirect |
| POST | `/auth/signout` | Same-origin form sign-out and safe redirect |

Auth routes use rate limits and safe next-path handling. A missing Supabase configuration produces an explicit setup/unavailable state rather than a fake successful login.

## 4. Implemented payment, lifecycle, admin, and account handlers

| Method | Path | Auth / purpose |
| --- | --- | --- |
| POST | `/api/payments/orders` | Verified user/context: server-created Razorpay order |
| POST | `/api/payments/verify` | Verified user/context: checkout signature and captured-status verification |
| POST | `/api/webhooks/razorpay` | Raw-body signature and idempotent webhook processing |
| POST | `/api/projects/[projectId]/deletion` | Owner + confirmation + recent-password reauthentication |
| POST | `/api/account/deletion` | Verified user + confirmation + recent-password reauthentication |
| GET | `/api/account/notifications` | Verified user's own notification metadata |
| PATCH | `/api/account/notifications` | Verified user + same origin: mark one owned notification as read |
| GET/POST | `/api/cron/process` | `CRON_SECRET` via Bearer authorization or `X-Cron-Secret`; bounded lifecycle cleanup |
| GET | `/api/admin/overview` | Verified admin operational overview |
| GET | `/api/admin/data` | Verified admin allowlisted resource reads with exact counts and bounded pagination |
| POST | `/api/admin/manage` | Verified admin + same-origin validated/audited mutations; recent-password checks for destructive actions |
| POST | `/api/admin/preview` | Verified admin + same-origin signed JPEG/PNG/WebP preview upload |
| POST | `/api/admin/actions` | Compatibility endpoint for existing admin workflows using audited RPCs |

Admin data parameters are `resource`, `page`, `pageSize`, `search`, and `status`; resource names and status values are allowlisted. The workspace covers catalog/access/support/commerce/trust workflows without exposing service credentials or making payments/orders editable. These handlers are local implementations; live provider, Auth deletion, Storage cleanup, email, Vercel scheduler, and Phase 7 database journeys remain unverified.

## 5. Planned endpoints — not implemented

These paths remain architecture targets and must not be treated as available:

| Method | Planned path | Auth / purpose |
| --- | --- | --- |
| GET | `/api/templates` | Anonymous published-template listing/filtering |
| GET | `/api/templates/[slug]` | Anonymous published template/demo configuration |
| GET | `/api/projects/[projectId]/preview` | Owner preview renderer data (the current preview is a page route) |
| POST | `/api/projects/delete-all` | Verified user + reauthentication |
| DELETE | `/api/account` | Verified user + reauthentication |
| GET | `/api/media/[projectId]/[mediaId]` | Owner or active published-site media delivery |
| POST | `/api/cron/cleanup` | `CRON_SECRET` bearer bounded cleanup worker |

## 6. Payment and webhook handlers

`POST /api/payments/orders` and `POST /api/payments/verify` are implemented locally. Verification uses the order ID from the server database, verifies the checkout HMAC-SHA256 signature, and confirms captured status before creating access. Browser success fields alone never grant entitlement.

`POST /api/webhooks/razorpay` is implemented locally and must preserve the raw request body for HMAC-SHA256 verification with `X-Razorpay-Signature` and `RAZORPAY_WEBHOOK_SECRET`. Parse JSON only after verification. Deduplicate using the provider event ID and return a fast, non-sensitive 2xx response for valid events. See `PAYMENT_SYSTEM.md`. Live Razorpay Test/Live journeys remain unverified.

## 7. Scheduler handler

`GET/POST /api/cron/process` is the implemented local cleanup route. It requires the configured `CRON_SECRET` through `Authorization: Bearer <CRON_SECRET>` or `X-Cron-Secret`, processes a bounded batch, and returns only a generic operational result. It must not accept a user-supplied project ID or return private queue details. Request-time expiry checks remain authoritative if scheduling is delayed. Vercel scheduling is not configured.

## 8. Pagination, idempotency, and media delivery

- Project lists are owner-scoped; version lists are bounded to 50. Future list endpoints need explicit page/cursor bounds.
- Manual version creation and restore must remain idempotent under retries; payment/webhook/publish/delete operations have their own server/database idempotency and conflict rules.
- Uploads use server-generated object keys. Retries must not create duplicate metadata or orphan objects.
- Private media is delivered only after ownership and active entitlement checks. Published-media delivery separately checks active publication, expiry, project ownership, and the exact snapshot asset reference.
- Do not expose private bucket URLs directly or use shared caching for authorized responses.

## 9. API testing requirements

Every implemented endpoint needs contract tests for success, validation, authentication, authorization, expiry, replay where applicable, and failure. Current local coverage includes **226 unit tests across 33 files**, anonymous project API denial, cross-origin mutation rejection, strict editor validation, asset signatures, publish/QR contracts, public availability, and SQL-role owner/entitlement/Storage checks. A combined rollback-only Phase 6 SQL behavior probe also passed; its fixtures were rolled back. Real Auth/REST/Storage/email/Razorpay tests, full Phase 6 browser/E2E journeys, scheduler deployment tests, and cross-user live-media tests remain required before production claims.
