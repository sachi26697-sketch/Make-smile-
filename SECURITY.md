# Security Architecture

**Status:** Phase 3–6 security controls are implemented locally, including editor authorization, payload guards, private/public media checks, payment/webhook verification, lifecycle guards, Phase 6 snapshot/media validation and published-media deletion protection, and recent-password reauthentication for destructive actions. Unit tests and selected rolled-back SQL checks pass; no production security deployment or launch review has been performed. Live Auth/REST/Storage/email/Razorpay verification and the Phase 6 migration deployment remain open.

## 1. Security objectives

Protect creator accounts, private drafts, uploaded memories, payment integrity, public share availability, and deletion/audit evidence. Public demos and share pages must remain usable without weakening private-data boundaries.

The detailed threat model is in [docs/security/threat-model.md](docs/security/threat-model.md).

## 2. Trust boundaries and data classification

| Data | Classification | Allowed location | Access rule |
| --- | --- | --- | --- |
| Public template metadata/config | Public | Next.js/public Supabase reads | Published templates only |
| Auth session | Sensitive | Secure cookies + Supabase Auth | Verified server identity |
| Draft projects/content | Private | Supabase Postgres | Owner + active entitlement for mutations |
| Published snapshot | Public only while active | Server-mediated read | Active + unexpired check |
| Uploaded media | Private until authorized publication | Private Supabase Storage | Owner or active published-site check |
| Payment identifiers/status | Sensitive operational | Server-only database | Verified user/admin reconciliation |
| Service/Razorpay/webhook/cron/email secrets | Highly sensitive | Server environment or approved secret store | Never browser/source/logs |
| Audit/deletion metadata | Restricted operational | Server-only database | Admin/worker only; minimized retention |

## 3. Secret management

- `.env` files, service role keys, Razorpay key secrets, webhook secrets, cron secrets, email API keys, and private keys are excluded by `.gitignore`.
- `.env.example` contains placeholders only.
- Use Vercel encrypted environment variables for deployment secrets and separate Test/Live values by environment.
- Use a server-only Supabase service client; never prefix a service key with `NEXT_PUBLIC_`.
- Rotate exposed credentials immediately and review logs/access history. Do not paste secrets into chat, issues, documentation, or test fixtures.
- Vercel environment changes apply to new deployments; redeploy after rotation as required by the current Vercel documentation.

## 4. Authentication and sessions

- Supabase Auth + `@supabase/ssr` cookie sessions and PKCE.
- Verify identity with `getClaims()` or `getUser()` according to the pinned Supabase setup; never trust `getSession()` for server authorization.
- Use the Next.js-version-correct session refresh file (`proxy.ts` for Next.js 16, `middleware.ts` for Next.js 15).
- Protect every private route and mutation server-side. RLS is defense in depth, not a replacement for ownership checks.
- Use short access-token lifetime and session checks for sensitive operations. Auth user deletion does not retroactively invalidate every issued JWT.
- Require recent-password reauthentication for account/project deletion and destructive admin actions. The API verifies the current password in a fresh, non-persisting Supabase Auth client, requires the returned user ID to match the verified session, rate-limits attempts, and never replaces the browser session. Explicit confirmation and same-origin checks remain required.

## 5. PostgreSQL and RLS

- Enable RLS on every exposed table and pair it with least-privilege grants.
- Revoke broad default `anon`/`authenticated` privileges; add only required operations.
- Public catalog reads are limited to published templates/active plans.
- Private project, payment, deletion, notification, audit, and admin tables deny direct client access or allow only narrowly scoped owner reads.
- Use `auth.uid()` with `(select auth.uid())` patterns and indexes on policy columns where recommended.
- Never add an `auth.uid() IS NULL` bypass for public data.
- Use separate operation policies and `WITH CHECK` for writes. Test allowed and denied operations for every role.
- Security-definer functions require safe `search_path`, input validation, restricted execution, and security tests.
- Phase 6 publication, public-snapshot, owner-overview, and media-validation functions are service-role-only where appropriate. The publish RPC derives the project owner from its explicit owner-checked arguments and current entitlement; the Next.js route supplies the verified user ID rather than trusting a browser owner field.
- Public snapshot reads revalidate the approved version, template, content/settings, current entitlement window, and expiry. The browser projection removes private Storage paths; public media delivery separately checks snapshot reference, project, and media type.
- The Phase 6 SQL draft is not deployed. Its combined rollback-only behavior probe passed and left zero new helper functions/fixture rows; this is not a live privilege or REST verification.

## 6. Storage security

- User uploads use a private bucket; no public draft bucket.
- The Next.js upload route is server-mediated after ownership/entitlement checks, with allowlisted types, size limits, and file-signature validation.
- Direct-client Storage policies now require both project ownership and an active, unexpired entitlement through `can_access_project_asset`; `register_project_asset` also rejects metadata when the uploaded object does not exist. The rolled-back Phase 4 Storage verification covers active, cross-user, missing-object, existing-object, and expired-entitlement cases. Real Storage API journeys remain unverified.
- Object names contain random components; paths are not authorization tokens.
- Published media is delivered only after an active publication/entitlement or ownership check. The public route requires the asset ID to occur in the approved snapshot, the same project, and matching registered media type. Existing expired/disabled public snapshots and media return `410` with `noindex`/`no-store`; deleted/unknown snapshots return `404` when the service-role status lookup is available.
- Published-media deletion is guarded in both the Next.js route and database function. A referenced active snapshot returns `409`; publish a revision without the asset before deleting its bytes.
- Publish and QR generation require a valid configured canonical origin and fail closed before creating an absolute share target. Public/private authorized responses avoid shared caching.
- Use short-lived signed URLs for controlled delivery where applicable and avoid shared caching of authorized responses.
- Delete objects through the Storage API. Do not directly delete `storage.objects` rows.
- Account deletion removes/reassigns owned objects before Auth user deletion.
- Signed URL expiry and CDN invalidation are not equivalent to immediate erasure; document residual copies.

## 7. Payment and webhook security

- Create orders server-side with database amounts in INR paise.
- Verify checkout HMAC-SHA256 signatures on the server using the database order ID.
- Grant access only after verified captured payment status.
- Verify webhook HMAC-SHA256 against the raw body and the distinct webhook secret.
- Deduplicate by provider event ID; handle retries and out-of-order events.
- Never log raw webhook bodies, signatures, secrets, or card data.
- Keep Test and Live credentials/webhooks isolated.

## 8. Template, editor, and XSS safety

- Treat template JSON and user content as untrusted data.
- Use an allowlisted renderer/action registry; never evaluate user-provided code.
- Use React text escaping by default; do not use `dangerouslySetInnerHTML` for user content.
- Validate URLs and restrict external links/embeds; no arbitrary iframes or tracking scripts.
- Validate content again on the server and enforce media ownership. Database payload triggers and direct-Storage entitlement checks provide defense in depth for direct RPC/Storage callers.
- Apply rate limits and body-size limits to editor and upload endpoints. Editor JSON bodies are bounded; uploads are limited to 10 MB with approved signatures.
- Use a vetted sanitizer if rich HTML is introduced later, with a new review.

## 9. API, scheduler, and admin security

- Use HTTPS everywhere; set secure cookie, CORS, CSP, and other security headers according to the pinned Next.js/Vercel setup.
- Check request origin for cookie-authenticated mutations; the implementation uses the actual Host header rather than trusting `X-Forwarded-Host`, and Auth redirects preserve that public origin. Use CSRF protections appropriate to the chosen flow.
- The publish route requires same-origin mutation, verified ownership/current entitlement, strict draft validation, and a valid canonical `NEXT_PUBLIC_APP_URL`. The editor prevents duplicate in-flight publish requests and does not mark newer edits saved when an older publish finishes.
- Rate-limit login, payment, upload, media, webhook, and admin endpoints; use provider signature verification for webhooks rather than relying on rate limits alone.
- The cleanup route accepts only its scheduled GET/POST methods and a valid `CRON_SECRET` through Bearer authorization or the `X-Cron-Secret` header. Return generic responses and do not expose project IDs or errors publicly.
- Do not weaken WAF rules to make a scheduler work without preserving authentication.
- Admin routes require a verified admin role, reauthentication for destructive actions, same-origin checks, and audit logs. User deletion routes apply the same recent-password guard; MFA remains a separate provider configuration decision.

## 10. Logging and privacy

- Log request IDs, route, status, and minimal entity references needed for operations.
- Redact authorization headers, cookies, signatures, secrets, raw payment payloads, and private content.
- Do not put user content or credentials in URLs, analytics events, or error reports.
- Define retention for operational logs and audit records with the owner/legal review.
- Public demos should not collect visitor PII by default.

## 11. Dependencies and supply chain

- Pin exact compatible versions during Phase 1 and review release notes, especially Supabase SSR and Motion.
- Run dependency audits and secret scans in CI.
- Keep development/test dependencies out of production runtime where possible.
- Review third-party scripts, fonts, images, and email providers before adding them.

## 12. Incident response

1. Revoke/rotate exposed credentials and disable affected privileged endpoints if needed.
2. Preserve minimal forensic evidence without copying secrets into tickets.
3. Assess affected users/projects/payments and notify through the approved process.
4. Restore from a reviewed deployment or database backup where safe.
5. Re-run RLS, payment, expiry, and deletion tests before recovery.
6. Document the incident, root cause, and preventive changes.

## 13. Pre-launch security checklist

- [ ] Secret scan and environment review pass.
- [ ] RLS allow/deny tests pass for every exposed table.
- [ ] Cross-user project/media/payment/admin tests pass.
- [ ] Payment signature, captured-status, webhook replay, and out-of-order tests pass.
- [ ] Expiry and deletion tests pass under concurrency and failure.
- [ ] Real Phase 6 publish/republish/expiry/public-media/QR journeys pass with isolated Auth, entitlement, and Storage fixtures; the Phase 6 migration is reviewed and deliberately applied only after approval.
- [ ] Template/XSS/URL/upload tests pass.
- [ ] Scheduler and admin endpoints reject unauthorized callers.
- [ ] Logs and analytics are redacted and retention-approved.
- [ ] Backup/restore and third-party deletion limitations are documented.
