# Authentication

**Status:** Browser/server Supabase clients, session-refresh proxy, Auth forms, recovery/reset handlers, protected dashboard shell, and owner/entitlement-checked editor routes are implemented locally. The connected project has recorded Phase 3/4/5 migrations; Phase 5 entitlement-window and Phase 6 publishing migrations remain local drafts. Real sign-up, login, confirmation, recovery, sign-out, session-refresh, authenticated editor, and authenticated dashboard journeys remain unverified.

## 1. Decision

Use **Supabase Auth** with cookie-based SSR sessions through `@supabase/ssr` and `@supabase/supabase-js`. Use PKCE for email flows and keep all privileged identity operations on the server.

The initial auth methods can be email/password and email magic link through Supabase Auth. Social providers, phone auth, and SSO are not included until separately approved. No custom password storage or credential handling is introduced.

## 2. Client boundaries

- **Browser client:** used only in Client Components that need Auth state or user-scoped public operations. It uses the Supabase project URL and publishable key.
- **Server client:** used in Server Components, Route Handlers, and server actions with cookie access. It uses the same public project configuration but a request-scoped user session.
- **Service client:** server-only, uses the service role/secret key, bypasses RLS, and is never imported by browser code.

The current Supabase SSR guide uses:

```text
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
```

The publishable key is public by design; the service role key is not. If a pinned Supabase version requires a legacy anon-key variable instead, update `ENVIRONMENT_VARIABLES.md` and all client factories consistently during Phase 1.

## 3. Session refresh and Next.js version

Supabase SSR stores the session in cookies rather than local storage. A request-time session refresh step is required because Server Components cannot write cookies.

- For **Next.js 16**, the current Supabase guide uses `proxy.ts`.
- For **Next.js 15 and earlier**, use `middleware.ts` with the corresponding middleware export.
- The installed Next.js major version is pinned and `src/proxy.ts` implements the Next.js 16 convention. Do not copy both conventions blindly.

The refresh step must follow the current Supabase guide, including verified claims and propagation of refreshed cookies to both request and response. Review each `@supabase/ssr` upgrade for breaking changes.

## 4. Identity verification

- Use `supabase.auth.getClaims()` for verified token claims where supported by the pinned Supabase configuration, or `getUser()` when a fresh Auth-server user lookup is required.
- **Never trust `supabase.auth.getSession()` alone for server authorization.** It reads session data without revalidating it.
- Never trust a user ID, role, owner ID, or session object supplied by the browser.
- Use RLS as a second layer, not as a substitute for checking ownership in privileged server operations.
- Keep access-token lifetime short and validate `session_id` against `auth.sessions` for sensitive operations where required. Supabase documents that deleting an Auth user does not retroactively invalidate every already-issued JWT.

## 5. Cookie and flow security

- Use PKCE for email confirmation and server-side token exchange.
- Configure secure, HTTP-only where appropriate, same-site cookies through the Supabase SSR helpers; do not manually expose refresh tokens to JavaScript.
- Use the canonical app origin in Auth redirect allowlists and email templates.
- Implement a server `/auth/confirm` route for the token-hash flow required by SSR email templates.
- Protect dashboard, editor, account, payment, and admin routes with server checks; public catalog/demo/share routes remain anonymous.
- Sign out clears the applicable sessions. Account deletion additionally uses the Auth Admin API after project/media cleanup.

## 6. Authorization matrix

| Area | Required identity | Additional check |
| --- | --- | --- |
| Catalog and demos | None | Published template only |
| Active public share page | None | Active snapshot and unexpired access |
| Owned dashboard | Verified user | `owner_id = auth user` |
| Editor load/editable state | Verified owner | Current entitlement determines editable versus locked state; no anonymous editor data |
| Editor mutation | Verified owner | Active unexpired entitlement and schema validation |
| Payment order/verify | Verified user where project-linked | Server plan/order state |
| Razorpay webhook | Razorpay signature | Raw body + event ID idempotency |
| Admin | Verified admin | Server-only `admin_users` check and audit |
| Cleanup worker | Vercel scheduler | `CRON_SECRET` bearer and bounded job claim |

## 7. Account deletion interaction

Account deletion is independent from temporary project data. The server must remove or reassign all Storage objects owned by the user before calling `auth.admin.deleteUser()`, because Supabase Auth can reject deletion while the user owns Storage objects. After Auth deletion, refresh tokens are invalidated; already-issued access tokens can remain valid until expiry, so sensitive operations need the session checks described above.

See `AUTO_DELETION.md` for the full sequence.

## 8. Current verification and remaining journey tests

Verified locally:

- Anonymous users can browse templates and demos.
- Anonymous session responses are private/no-store and contain no user.
- Cross-origin and spoofed-forwarded-host mutations are rejected; same-origin validation still works for both local hostnames.
- Auth confirmation redirects preserve the actual request/proxy origin instead of the internal `0.0.0.0` URL.
- The server-only service client fails closed when its secret is absent or is not a service-role-shaped key.
- Cookie options allow non-Secure cookies only for explicit loopback HTTP URLs; HTTPS production origins use Secure, HTTP-only cookies.

Still required in an isolated Supabase project:

- Valid/invalid sign-in, sign-up, confirmation, recovery, and sign-out flows with real Auth and email delivery.
- Cookie refresh preserves the correct user across Server Components and Route Handlers.
- A forged cookie/session cannot authorize another user.
- Cross-user project, media, payment, and admin requests are denied through live Auth/REST/Storage APIs.
- Expired editing access is denied even with a valid Auth session.
- Account deletion invalidates future session renewal and leaves no owned Storage objects behind.
