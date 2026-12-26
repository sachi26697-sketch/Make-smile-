# Admin Panel

**Status:** The local `/admin` workspace and verified-admin APIs are implemented. The Phase 7 SQL migration is an unapplied local draft; live Auth/Storage/operational journeys and remote deployment remain pending explicit approval. See [Phase 7 implementation notes](PHASE7_SUPER_ADMIN.md).

## Access control

Administrators are an allowlist in the server-only `user_roles` table with the `admin` role. The server verifies the Supabase Auth user, checks suspension status, and then checks the role with a service-only client. No anonymous/authenticated direct table grants or browser-supplied roles are trusted.

Do not trust:

- `user_metadata` or a browser-supplied role;
- a hidden admin link or route guard alone;
- a client-provided administrator ID;
- service credentials in browser code.

Enable MFA for administrator accounts where supported, use short sessions, and require reauthentication for destructive or highly privileged actions.

## Implemented workspace

The responsive workspace includes:

- real operational counts and recent activity;
- searchable, exact-count paginated resource tables;
- template, category, version, schema, support, design, and plan editors;
- user role/suspension controls, site moderation, and guarded lifecycle actions;
- loading, empty, error, confirmation, and mobile-navigation states.

The resource allowlist covers users, templates, categories, versions, schemas, projects, designs, websites, payments, orders, entitlements, plans, support, payment security events, deletion logs/jobs, audit events, and registered assets. Payments and orders are read-only in the panel.

## Routes

| Route | Purpose |
| --- | --- |
| `GET /api/admin/overview` | Verified-admin operational overview |
| `GET /api/admin/data` | Allowlisted paginated resource reads |
| `POST /api/admin/manage` | Validated and audited administrative mutations |
| `POST /api/admin/preview` | Verified, signed image-preview uploads |
| `POST /api/admin/actions` | Compatibility route for existing admin workflows |

All mutations use same-origin checks. Destructive actions require recent-password verification. Administrative RPCs and audit writes are intended to be transactional in the Phase 7 migration.

## Safety constraints

- Admin routes and APIs require server verification on every request.
- Service-role operations are wrapped in narrow, audited use cases; the panel is not a general database console.
- Destructive actions require confirmation, reason capture where applicable, and audit logging.
- Admin responses and logs must not contain secrets, raw webhook bodies, card data, or unnecessary private project content.
- A failed or unauthorized action must never show a false success state.
- Plan changes affect new orders only; payment, order, entitlement, and published snapshot history is preserved.

## Verification and remaining gates

Local unit/contract tests cover route permissions, RPC mapping, pagination/filter allowlists, preview signatures, suspension behavior, catalog mapping/fallbacks, renderer version selection, and migration safety contracts. These are mocked/local checks, not live database evidence.

Before remote use, separately validate the migration in a disposable/approved environment, then test real admin Auth, Storage uploads, support, payment, deletion, and responsive browser journeys. Do not apply `supabase/migrations/20261227000000_phase7_super_admin.sql` or deploy without explicit approval.
