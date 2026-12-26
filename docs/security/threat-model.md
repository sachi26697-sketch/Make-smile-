# Threat Model

**Status:** Phase 0 security analysis; controls are designed, not deployed or verified.

## 1. Assets and adversaries

Assets: Auth identities/sessions, drafts, published memories, uploaded photos/media, payment ledger, entitlement timestamps, deletion/audit records, admin privileges, scheduler credentials, and public availability.

Adversaries include anonymous visitors, malicious creators, cross-user attackers, compromised dependencies, malicious template content, payment replay actors, and attackers who obtain logs or credentials.

## 2. STRIDE-style analysis

| Threat | Example attack | Preventive/detective controls | Residual risk / test |
| --- | --- | --- | --- |
| Spoofing | Forge a Supabase cookie or browser user ID | Verified `getClaims()`/`getUser()`, PKCE, secure cookies, server ownership checks | Test forged/expired tokens and session refresh |
| Tampering | Change price, owner, expiry, publication, or template JSON | Database plan amounts, schema validation, immutable snapshots, server-only lifecycle fields | Test every client-writable field and unknown JSON |
| Repudiation | Deny payment, deletion, or admin action | Signed provider events, audit logs, request IDs, idempotency | Review log retention/redaction and audit survival |
| Information disclosure | Read another user's draft/media/payment data | RLS + grants, private buckets, server-mediated routes, no public private tables | Cross-user IDOR and signed-URL/cache tests |
| Denial of service | Flood demos, uploads, payments, webhooks, or cron | Rate limits, body/file limits, bounded batches, queue backpressure | Load tests and provider failure drills |
| Elevation of privilege | Become admin through metadata or direct table write | Server-only admin allowlist, no client grants, MFA/reauthentication, audit | Test user_metadata and direct API attempts |
| Payment replay | Reuse callback/signature/webhook to extend access | Signature verification, captured status, unique order/payment/event IDs, idempotent entitlement | Replay/duplicate/out-of-order tests |
| Webhook forgery | Post fake captured event | Raw-body HMAC with webhook secret, Test/Live separation | Invalid signature and missing secret tests |
| Storage abuse | Upload malware, huge files, or enumerate objects | Type/size/magic-byte validation, random keys, private bucket, rate limits, checked delivery | Malicious file and object enumeration tests |
| Template injection | Store script/HTML/iframe/arbitrary code in template content | Allowlisted renderers/actions, React escaping, URL allowlists, no arbitrary CSS/JS | XSS/URL/iframe payload tests |
| Scheduler abuse | Call cleanup without authorization or cause duplicate deletion | `CRON_SECRET`, POST-only route, atomic job claims, unique active jobs | Missing/bad secret and concurrent worker tests |
| Deletion race | Worker deletes rows while another request reads/writes | Disable first, transactional checkpoints, idempotent stages, request-time status checks | Concurrent expiry/edit/delete tests |
| Account-deletion bypass | Delete profile but leave Auth/Storage access | Auth Admin API after object cleanup, session revocation/checks, audit | Auth deletion with owned objects and old JWT tests |
| Log leakage | Secrets/private content copied into logs/analytics | Redaction, no raw webhook bodies, minimal metadata, restricted log access | Log inspection and secret scan |
| Third-party cache persistence | Old media remains accessible after deletion | Object deletion, short signed URLs, no shared authorized cache, privacy disclosure | CDN/browser/backup retention review |
| Malicious sharing | QR/link sends visitors to phishing or unsafe content | Canonical HTTPS origin, high-entropy slugs, content moderation/abuse process, safe redirects | Link/QR/redirect tests |
| Vendor outage | Supabase/Razorpay/Vercel/email unavailable | Health checks, reconciliation, retryable outbox/jobs, clear user states | Provider failure and recovery drills |

## 3. Highest-priority controls

1. No service role or Razorpay secret in browser code or Git.
2. No direct client writes to private lifecycle/payment/audit tables.
3. No public user-media bucket and no direct storage metadata deletion.
4. No access grant from checkout callback fields without server verification and captured status.
5. No reliance on cron for immediate expiry enforcement.
6. No project row deletion before Storage cleanup is safely checkpointed.
7. No admin authorization from user-editable metadata.
8. No unsanitized user HTML or executable template JSON.

## 4. Security validation gate

Before production, complete the threat-model tests, RLS matrix, payment replay suite, Storage/CDN review, scheduler/admin denial tests, secret scan, dependency audit, and incident-response exercise. Record residual risks and owner approval in `PROJECT_STATUS.md`.
