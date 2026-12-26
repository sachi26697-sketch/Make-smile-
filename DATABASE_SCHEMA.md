# Database Schema

**Status:** Phase 0 conceptual design, Phase 3 foundation, Phase 4 editor guards, Phase 5 payment/lifecycle, Phase 6 publishing, and Phase 7 super-admin schema drafts are present locally. Seventeen versioned migration files exist; recorded Phase 3/4/5 migrations have remote records, while `20261226050000_phase5_entitlement_window.sql`, `20261226060000_phase6_publishing.sql`, and `20261227000000_phase7_super_admin.sql` are unapplied drafts. SQL-role/RLS, payload-guard, Storage-role, version-history, payment/lifecycle, and combined Phase 6 rollback verification passed as recorded; Phase 7 has local contract tests only. Live Auth/REST/Storage API behavior and Phase 7 SQL execution remain unverified.

**Database:** Supabase PostgreSQL with Row Level Security (RLS) and private Supabase Storage.

## Implementation source of truth — 2026-12-25

The executable schema is in the four Phase 3 files (`20261225000100_phase3_schema.sql` through `20261225000400_phase3_authz_functions.sql`) and the six Phase 4 files `20261226000100_phase4_editor.sql`, `20261226000200_phase4_asset_delete.sql`, `20261226000300_phase4_payload_guards.sql`, `20261226000400_phase4_payload_guard_fix.sql`, `20261226000500_phase4_storage_guards.sql`, and `20261226000600_phase4_version_history.sql`. The physical foundation tables are `profiles`, `user_roles`, `categories`, `templates`, `template_versions`, `template_schemas`, `user_projects`, `project_versions`, `orders`, `payments`, `access_entitlements`, `project_assets`, `published_sites`, `deletion_jobs`, `deletion_logs`, `platform_settings`, `admin_audit_logs`, and `support_requests`.

Phase 4 seeds all 13 local catalog definitions into the remote catalog (13 categories/templates/versions/schemas; zero user projects at verification). It adds owner/entitlement-checked `create_editor_project`, `get_editor_project`, `save_editor_project`, `restore_editor_version`, and `delete_project_asset` functions, audio asset support, and database payload guards on `user_projects` and `project_versions`. The guard-fix migration corrects a PostgreSQL `jsonb_object_keys` alias found during verification; all 13 default payloads subsequently passed and an unknown field was rejected. The Storage migration requires an active entitlement for direct private-asset access and rejects asset metadata registration when the uploaded object is absent. The version-history migration backfills snapshot titles and keeps titles in create/save/restore snapshots; restore creates a new version rather than erasing history. Remote migration records are `phase4_editor` (`20261226033128`), `phase4_asset_delete` (`20261226033221`), `phase4_payload_guards` (`20261226033319`), `phase4_payload_guard_fix` (`20261226033358`), `phase4_storage_guards` (`20261226034357`), and `phase4_version_history` (`20261226041518`). `supabase/tests/phase4_storage_verification.sql` passed in a rolled-back transaction for active, cross-user, missing-object, existing-object, and expired-entitlement cases. `supabase/tests/phase4_version_history_verification.sql` passed in a rolled-back transaction for title preservation, manual snapshots, and title/content restoration.

## Implemented editor persistence — physical names

The applied migrations use these concrete tables; the older names below are conceptual design only:

- `templates`, `template_versions`, and `template_schemas` hold the published catalog, current-version pointer, configuration, strict content schema, editable fields, and approved customization defaults. Phase 4 seeds 13 entries. The local runtime reads published database rows through the catalog adapter and retains the static registry as an error/legacy fallback; Phase 7 adds database metadata and exact-version snapshot support.
- `user_projects` stores `owner_id`, `template_id`, `template_version_id`, `title`, JSONB `content`/`settings`, lifecycle status, access/publication/deletion timestamps, and timestamps. Owner and entitlement checks are enforced by the editor RPCs and server authorization layer.
- `project_versions` stores `project_id`, positive `version_number`, `template_version_id`, JSONB `content`/`settings`, status, creator, and timestamps, with uniqueness on `(project_id, version_number)`. Phase 4 adds `title`; existing rows are backfilled and snapshots/restores retain the selected title.
- `project_assets` stores `project_id`, `uploaded_by`, the private `project-assets` bucket, unique `storage_path`, approved image/audio `media_type`, and `byte_size` up to 10 MB. Registration requires an existing owned Storage object and an active entitlement.
- `access_entitlements` links the project owner to a plan/payment with `starts_at`, `expires_at`, and `status`. Editor mutations and direct private-Storage access require an active, unexpired row.

The conceptual names below (for example, `projects` and `project_media`) describe the original design; use the migration files for current physical names and constraints. `supabase/tests/phase3_rls_verification.sql`, `supabase/tests/phase4_storage_verification.sql`, and `supabase/tests/phase4_version_history_verification.sql` contain saved rollback verification scripts. They are not substitutes for live Auth, REST, Storage API, or email tests.

## 1. Design conventions

- Use `uuid` primary keys generated by Postgres (`gen_random_uuid()`), unless a provider identifier is intentionally stored separately.
- Use `timestamptz` for all timestamps and calculate durations in UTC.
- Use `jsonb` for template configuration, editable content, settings, and publication snapshots; validate shapes in TypeScript and at API boundaries.
- Store money as integer minor units (`amount_paise`) plus `currency`; never store floating-point rupee amounts.
- Use snake_case column names and stable enum-like text checks during initial implementation.
- Enable RLS on every table in an exposed schema and pair it with least-privilege grants. A policy alone does not remove broad default grants.
- Do not expose `auth.users`, `auth.sessions`, or `storage.objects` as application tables.
- Do not store raw webhook bodies, payment signatures, card details, service keys, or private file contents in JSONB columns.

## 2. Entity–relationship diagram

The editable source is [docs/database/er-diagram.mmd](docs/database/er-diagram.mmd).

```mermaid
erDiagram
    AUTH_USERS ||--o| PROFILES : "optional profile"
    AUTH_USERS ||--o{ PROJECTS : "owns"
    AUTH_USERS ||--o{ ENTITLEMENTS : "holds"
    AUTH_USERS ||--o{ PAYMENTS : "pays"
    AUTH_USERS ||--o{ ADMIN_USERS : "may administer"
    TEMPLATES ||--o{ PROJECTS : "used by"
    EDITING_PLANS ||--o{ ENTITLEMENTS : "purchased as"
    PROJECTS ||--o{ ENTITLEMENTS : "grants access to"
    PROJECTS ||--o{ PAYMENTS : "purchase context"
    PROJECTS ||--o| PUBLISHED_WEBSITES : "optional current publication"
    PROJECTS ||--o{ PROJECT_MEDIA : "owns"
    PROJECTS ||--o{ DELETION_JOBS : "queued for deletion"
    PROJECTS ||--o{ NOTIFICATION_OUTBOX : "triggers"
    PAYMENTS ||--o{ PAYMENT_EVENTS : "receives"
    AUTH_USERS ||--o{ ACCOUNT_DELETION_REQUESTS : "requests"
    AUTH_USERS ||--o{ NOTIFICATION_OUTBOX : "receives"
    AUTH_USERS ||--o{ AUDIT_LOGS : "actor reference (preserved)"
    PROJECTS ||--o{ AUDIT_LOGS : "entity reference (preserved)"
```

`AUTH_USERS` is Supabase-managed and shown for relationships only. Audit relationships are intentionally logical references rather than cascading foreign keys so deletion evidence can survive project/account removal.

## 3. Tables

### `profiles`

A minimal application profile linked one-to-one to `auth.users.id` with `ON DELETE CASCADE`.

- `id uuid PK` references `auth.users(id)`.
- `display_name text` optional; no duplicated email address is required.
- `created_at`, `updated_at`.

Users may read/update only their own non-sensitive profile fields through a narrow policy. Grant `UPDATE` only to `display_name` through column privileges or a server route; never allow primary-key/ownership changes. Roles must never be stored in user-editable metadata or profiles.

### `templates`

The public template registry and editable contract.

- `id uuid PK`, `slug text UNIQUE`, `name text`, `category text`, `description text`.
- `preview_image_path text` references an approved template asset, not an arbitrary external URL.
- `demo_route text` is an internal allowlisted route.
- `config jsonb` contains the template configuration.
- `content_schema jsonb` describes editable fields and validation rules.
- `customization_settings jsonb` describes allowed theme/layout options.
- `published_status text` (`draft`, `published`, `archived`).
- `version integer`, `created_at`, `updated_at`.

Only published templates are readable by anonymous catalog clients. Writes are service-only/admin-mediated.

### `editing_plans`

The server-side plan catalog.

- `id text PK` (`1_day`, `7_days`, `1_month`).
- `name text`, `amount_paise integer`, `currency text DEFAULT 'INR'`.
- `duration_seconds integer`, `active boolean`, `created_at`, `updated_at`.

The three required rows are `29900/86400`, `49900/604800`, and `99900/2592000`. Active plans are publicly readable; price changes are server/admin-only.

### `projects`

A creator's working project and temporary lifecycle state.

- `id uuid PK`, `owner_id uuid` references `auth.users`.
- `template_id uuid` references `templates`.
- `title text`, `content jsonb`, `settings jsonb`, `template_version integer`.
- `status text` (`draft`, `published`, `expired`, `deletion_pending`).
- `access_expires_at timestamptz NULL`, `published_at timestamptz NULL`, `disabled_at timestamptz NULL`.
- `deletion_requested_at timestamptz NULL`, `created_at`, `updated_at`.

The terminal `deleted` state is represented by `deletion_jobs` and `audit_logs`; project content is not retained as a soft-deleted row after permanent cleanup.

The owner can read their own rows through RLS. Direct client inserts/updates/deletes are not granted; mutations go through validated server operations. This prevents a user from changing ownership, expiry, publication, or deletion fields through a broad update policy.

### `published_websites`

An immutable public snapshot, separate from the editable draft.

- `id uuid PK`, `project_id uuid UNIQUE` references `projects`.
- `slug text UNIQUE` with high entropy for generated public URLs.
- `template_version integer`, `snapshot jsonb` containing the approved template/content/settings/media references.
- `status text` (`active`, `disabled`, `deleted`).
- `access_expires_at timestamptz`, `published_at`, `disabled_at`, `created_at`, `updated_at`.

`deleted` is a cleanup-state label where needed; permanent cleanup removes the snapshot row and preserves only the minimal audit evidence.

There is no anonymous direct Data API access to this private table. The public Next.js server route uses a service-only read with explicit `status` and expiry checks. This avoids exposing drafts through a broad public RLS policy.

### `entitlements`

The temporary editing grant.

- `id uuid PK`, `project_id uuid` references `projects`, `user_id uuid` references `auth.users`.
- `plan_id text` references `editing_plans`.
- `payment_id uuid` references the verified payment.
- `starts_at timestamptz`, `expires_at timestamptz`, `status text` (`pending`, `active`, `expired`, `revoked`).
- `created_at`, `updated_at`.

A partial unique index permits only one active entitlement per project. The server checks `status` and `expires_at` on every protected mutation. A payment row alone does not grant access.

### `payments`

A minimized operational payment ledger.

- `id uuid PK`, `user_id uuid NULL`, `project_id uuid NULL`.
- `razorpay_order_id text UNIQUE`, `razorpay_payment_id text UNIQUE NULL`.
- `amount_paise integer`, `currency text`, `status text` (`created`, `pending`, `verified`, `captured`, `failed`, `refunded`).
- `signature_verified_at timestamptz NULL`, `created_at`, `updated_at`.

No card details, raw signatures, or full webhook payloads are stored. `ON DELETE SET NULL` is used for project/user references when a minimized ledger record is intentionally retained. The retention period for this financial record is an open owner/legal decision; it must not contain project content or media.

### `payment_events`

Idempotency and processing evidence for Razorpay webhooks.

- `id uuid PK`, `payment_id uuid` references `payments`.
- `provider_event_id text UNIQUE`, `event_type text`, `processing_status text`.
- `received_at`, `processed_at`, `sanitized_error text NULL`.

The full payload is not retained. The provider event ID and a small allowlisted set of status fields are sufficient for reconciliation.

### `project_media`

Metadata for private user uploads.

- `id uuid PK`, `project_id uuid` references `projects`.
- `bucket_id text`, `storage_path text UNIQUE`, `media_type text`, `byte_size integer`.
- `status text` (`pending`, `ready`, `deleting`, `deleted`), `uploaded_at`, `deleted_at`.

The object key contains a random component and the project/user prefix is not publicly guessable. Metadata does not make a private object public. Objects are deleted through the Storage API, never by directly deleting `storage.objects` rows.

### `deletion_jobs`

Durable project cleanup queue.

- `id uuid PK`, `project_id uuid` references `projects`.
- `reason text` (`expiry`, `manual`, `account_deletion`).
- `status text` (`pending`, `claimed`, `deleting_media`, `deleting_rows`, `completed`, `failed`).
- `requested_at`, `execute_after`, `claimed_at`, `attempts integer`, `last_error text NULL`, `completed_at`.

A partial unique index prevents duplicate active jobs for one project. Workers claim rows with a database transaction/`FOR UPDATE SKIP LOCKED` pattern, checkpoint each stage, and retry safely. The default Phase 0 policy is `execute_after = requested_at` (zero grace days); any grace period requires explicit approval.

### `account_deletion_requests`

Independent account lifecycle state.

- `id uuid PK`, `user_id uuid UNIQUE` references `auth.users`.
- `status text` (`requested`, `projects_pending`, `auth_deletion_pending`, `completed`, `failed`).
- `requested_at`, `confirmed_at`, `completed_at`, `last_error text NULL`.

This is separate from project deletion. Account deletion must not leave Storage objects owned by the user, because Supabase Auth can reject user deletion while such objects remain.

### `notification_outbox`

Provider-neutral notification queue.

- `id uuid PK`, `user_id uuid` references `auth.users`, `project_id uuid NULL`.
- `type text` (`access_expired`, `deletion_completed`, `account_deletion_completed`).
- `status text` (`pending`, `sent`, `failed`), `idempotency_key text UNIQUE`.
- `payload jsonb` limited to necessary recipient/project-display metadata.
- `created_at`, `sent_at`, `attempts`, `last_error text NULL`.

The email provider is not connected in Phase 0. Sending is server-side, idempotent, and retryable; a database `sent` state is not proof of inbox delivery.

### `audit_logs`

Minimal, append-only operational evidence.

- `id uuid PK`, `actor_id uuid NULL` (no cascading FK), `action text`.
- `entity_type text`, `entity_id text`, `project_id uuid NULL` (no cascading FK), `user_id uuid NULL` (no cascading FK).
- `reason text`, `metadata jsonb`, `created_at`.

Events include payment verification, access expiry, publication disablement, deletion queueing, media deletion, project deletion, and account deletion. Metadata must not include secrets, raw content, card data, or full webhook bodies. No client role can insert, update, or delete audit rows. Retention and user-reference minimization are part of the open privacy policy.

### `admin_users`

Server-only administrator allowlist.

- `user_id uuid PK` references `auth.users`.
- `role text` (initially `admin`), `created_at`, `updated_at`.

No anonymous or authenticated direct grants are allowed. The server verifies the Auth user and then checks this table with a service-only client. Never trust `user_metadata`, a browser role flag, or a client-supplied administrator ID. Enable MFA for administrator accounts where supported and require audited privileged actions.

## 4. Important indexes and constraints

- `projects(owner_id, created_at)` for dashboard queries; `projects(owner_id)` for deletion lookup.
- `projects(template_id)` for catalog/project joins.
- `published_websites(slug)` unique and `published_websites(status, access_expires_at)` for operational queries.
- `entitlements(project_id, status)` and `entitlements(expires_at, status)`; a partial unique index on `project_id` where `status = 'active'`.
- `payments(razorpay_order_id)` and `payments(razorpay_payment_id)` unique.
- `payment_events(provider_event_id)` unique for webhook deduplication.
- `project_media(project_id)` and `project_media(storage_path)` unique.
- `deletion_jobs(status, execute_after)` for bounded worker batches; a partial unique active-job index on `project_id`.
- `notification_outbox(idempotency_key)` unique; `notification_outbox(status, created_at)` for retry batches.
- Index every column used by an RLS policy, including each side of composite ownership checks. Use `(select auth.uid())` in policies where recommended by Supabase.

## 5. RLS and grant strategy

| Table | `anon` | `authenticated` | `service_role` | Policy intent |
| --- | --- | --- | --- | --- |
| `templates` | `SELECT` published only | `SELECT` published only | Full server operations | Public catalog reads; no client writes |
| `editing_plans` | `SELECT` active | `SELECT` active | Full server operations | Public plan display; no client price changes |
| `profiles` | No access | Owner `SELECT`/limited `UPDATE` | Full server operations | Minimal own profile |
| `projects` | No access | Owner `SELECT` only | Full server operations with explicit checks | Private drafts; mediated mutations |
| `published_websites` | No direct access | No direct access | Full server operations with explicit checks | Public access only through checked Next.js route |
| `project_media` | No direct metadata access | Owner `SELECT` only if needed | Full server operations | Private metadata; controlled uploads/delivery |
| `entitlements`, `payments`, `payment_events` | No access | No direct table access | Full server operations | Owner status exposed only through checked APIs |
| `deletion_jobs`, `account_deletion_requests`, `notification_outbox`, `audit_logs`, `admin_users` | No access | No access | Full server operations | Privileged server/worker data only |

Enable RLS explicitly in migrations, revoke broad default grants, and grant only the operations listed above. Add separate policies for `SELECT`, `INSERT`, `UPDATE`, and `DELETE` where those operations are intentionally allowed. Use `WITH CHECK` for inserts/updates and never add an `auth.uid() IS NULL` bypass for public data.

For private mutations, prefer server-verified operations over broad client write policies. If a security-definer function is needed for a cross-table invariant, set a safe `search_path`, revoke public execution, validate inputs, and test it as a security boundary.

## 6. Storage model

- Use a **private** bucket for creator uploads, with separate approved buckets for public template assets if needed.
- Store only object metadata in `project_media`; do not treat a storage path as an authorization token.
- Uploads are server-mediated after ownership and entitlement checks, with type/size/magic-byte validation and random object names.
- Public template assets may use a separate controlled public bucket or bundled static assets.
- Published user media is delivered through the checked media route, which issues a short-lived signed URL only after validating active publication/expiry or ownership. Responses must not be shared cached.
- Supabase signed URLs and CDN entries can remain usable until expiry/cache invalidation. Delete objects to initiate invalidation and disclose residual cache/browser copies.
- Never delete Storage data by SQL. Use the Storage API and record failures for retry.

## 7. Migration and test plan

1. Create versioned migrations for tables, constraints, indexes, functions, RLS, grants, and buckets.
2. Keep schema changes reviewable and reversible where safe; never edit applied migrations without a new migration.
3. Generate database types from the approved schema rather than hand-maintaining divergent types.
4. Add `supabase/tests` cases for every table and operation, including anonymous denial and cross-user denial.
5. Run `supabase test db` against a disposable local/test project before applying to production.
6. Test deletion with real Storage API behavior, retries, concurrent workers, and account deletion with owned objects.

## 8. Open data-policy decisions

- The minimized payment ledger and audit-log retention periods require owner/legal approval.
- Backups, operational logs, CDN/browser caches, and email provider copies have separate retention limitations and must be disclosed in the privacy/deletion policy.
- Phase 5 payment/audit/deletion/account-lifecycle and Phase 6 publication functions/handlers exist locally, but their live journeys and the Phase 5/6 draft migrations are not deployed. No production data migration, deletion, or launch is claimed.
