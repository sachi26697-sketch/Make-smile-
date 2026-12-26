# Phase 7 — Super Admin and database-backed catalog

## Status and deployment boundary

Phase 7 SQL was applied to the Make smile Supabase project
(`yynwunchrpkbzvvxmloz`). The original transactional migration has remote record
`phase7_super_admin` = `20261226101058`; the current local source
`supabase/migrations/20261227000000_phase7_super_admin.sql` now includes later
publication and owner-scope corrections and must not be replayed as a new apply.
The corrective migrations `20261227000100_phase7_publication_fix.sql` and
`20261227000200_phase7_entitlement_scope_fix.sql` have remote records
`phase7_publication_fix` = `20261226101340` and
`phase7_entitlement_scope_fix` = `20261226101512`. Do not resend any of these
applied migrations.

Smile Creation (`rmbewwsxzfljfdnzdvbu`) was inspected but not changed: it uses
an independent `sc`/`sc_*` application schema rather than Make smile's `public`
schema. Its Phase 7 apply remains pending a schema-compatible migration and
review; the Make smile SQL was not blindly replayed there. No Vercel deployment
or production launch was performed. Any further Phase 7 migration apply or API
deployment still requires separate explicit review and approval; the existing
Make smile apply is not production launch approval.

The application still falls back to the static template registry when the public
catalog client is unavailable or the pre-Phase 7 schema cannot serve a query.
A successfully loaded but empty published database catalog remains empty; it is
not silently replaced with static templates.

## Access control

- `/admin` is guarded by `requireAdmin`.
- `requireAdmin` verifies the Supabase Auth user, checks `profiles.suspended_at`,
  requires the normalized Auth email to be exactly `sachi26698@gmail.com`, and
  then checks the `admin` role in `user_roles` through the server-only
  service-role client. Missing or different emails fail closed with `403` before
  the privileged role lookup. Browser metadata and browser-supplied actor IDs
  are not trusted.
- The protected dashboard, account, checkout, editor, preview, and share pages
  also use the suspension-aware user boundary.
- Admin mutations require a same-origin request. Destructive and privileged
  actions additionally require recent-password verification.
- Service-role access is never imported into client components. Administrative
  RPCs are revoked from browser roles in the applied Phase 7 migration set and
  granted only to `service_role`.

## Local workspace and APIs

The responsive workspace is at `/admin`. It includes live overview metrics,
searchable/exact-count paginated tables, loading/empty/error states, editors,
confirmation dialogs, and mobile navigation.

| Route | Purpose |
| --- | --- |
| `GET /api/admin/overview` | Verified-admin operational metrics and recent records |
| `GET /api/admin/data` | Allowlisted resource reads with `resource`, `page`, `pageSize`, `search`, and `status` parameters |
| `POST /api/admin/manage` | Validated, audited catalog, access, support, moderation, design, plan, and lifecycle mutations |
| `POST /api/admin/preview` | Same-origin verified-admin JPEG/PNG/WebP preview upload with signature and size checks |
| `POST /api/admin/actions` | Compatibility endpoint for the original admin workflows; uses the same audited RPC boundaries |

The resource allowlist covers users, templates, categories, versions, schemas,
projects, designs, websites, payments, orders, entitlements, plans, support,
payment security events, deletion logs/jobs, audit events, and registered assets.
Payments and orders are read-only in the workspace. Plan edits change defaults
for new orders only; existing order, payment, entitlement, and published snapshot
records are not rewritten.

## Database migration and validation

The transactional migration adds suspension metadata, catalog/version metadata,
support assignment fields, a service-only user directory, schema/configuration
checks, and narrow administrative RPCs. The corrective migrations fix the
template publication ID lookup and keep entitlement-revocation lifecycle queries
scoped to the entitlement owner. It includes:

- last-administrator protection and serialized role changes;
- self-suspension prevention and Auth/profile suspension updates;
- category dependency checks and immutable catalog slugs;
- draft-only schema editing, explicit version publication, and an explicit
  renderer-key allowlist;
- media ownership checks for administrative design moderation;
- exact-snapshot validation and deleted-publication protection during site
  moderation, plus dependency guards before template archival;
- audited legacy entitlement, retry, project deletion, and account deletion
  workflows;
- audit writes in the same database transaction as each mutation.

The Phase 7 migration set has local static/contract tests and was executed on
Make smile through the original and corrective records above. Rollback-only live
probes passed `phase7_admin_user_behavior_passed`,
`phase7_template_publication_behavior_passed`, and
`phase7_entitlement_revoke_behavior_passed`. The 27 administrative/helper
functions were checked with zero anon/authenticated execute or missing
service_role execute violations; the service-only user directory also passed its
privilege check. Follow-up queries returned zero probe users, roles, projects,
sites, entitlements, templates, and categories. These are database behavior
checks, not live Auth/REST/Storage/provider journeys.

## Catalog and renderer compatibility

`src/server/template-catalog.ts` reads published database templates, active
categories, published versions, and schemas through the normal server Supabase
client. It preserves legacy renderer selection by matching existing slugs to the
static registry. New database-only templates use the safe generic editor
renderer. Existing versions with no explicit key inherit their legacy renderer;
unknown keys are rejected, and no database value is evaluated as code. Safe
existing internal preview/demo routes are retained, while unsafe route and image
paths fall back to local placeholders.

Existing projects and public publications request their exact published template
version, so publishing a newer version does not silently change or invalidate an
older snapshot. Empty slugs, invalid version pointers, and archived versions fail
closed instead of selecting a different version. Client definitions are stripped
of Zod schemas before crossing the server/client boundary and are rehydrated from
serializable field metadata.

## Local verification

The current local checks are:

```bash
npm run typecheck
npm test
npm run build
```

The full local suite currently passes **230 tests across 33 files**, including
renderer, exact-version, preview-path, pagination, moderation, publication-ID,
and owner-scoping regressions. The Phase 7 tests use mocked Supabase boundaries
and local source/contract checks; the separate rolled-back SQL probes above
provide database behavior evidence. They do not claim live Auth, REST, Storage,
payment-provider, or production verification. See `TESTING_STRATEGY.md` for the
complete test inventory and remaining integration gates.
