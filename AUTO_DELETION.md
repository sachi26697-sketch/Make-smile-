# Automatic Deletion and Privacy Lifecycle

**Status:** Local deletion jobs/RPCs, bounded `/api/cron/process` worker, manual project deletion, independent account deletion handlers, and single-asset deletion are implemented. Real Storage/API/Auth/email journeys, concurrency testing, and Vercel scheduling remain unverified. The Phase 5/6 migrations are local drafts; where the design below names a different table or field, it is a target-model note rather than a claim about the current physical schema.

## 1. Separation of concerns

Three different operations must remain distinct:

1. **Editing access expiry:** revokes temporary privileges and disables publication.
2. **Project data deletion:** removes project content, settings, publication snapshots, and uploaded media while leaving the account intact.
3. **Account deletion:** removes the Auth identity after owned project/media cleanup, independently of manual project deletion.

Payment reconciliation and audit evidence are separate minimized records. They must not contain project content or media and must follow an explicitly approved retention policy.

## 2. Durable queue

`deletion_jobs` is the source of truth for project cleanup. `account_deletion_requests` separately tracks account removal. The local `notifications` table provides in-app metadata; no external email outbox/provider is connected.

A project job has a reason (`expiry`, `manual`, or `account_deletion`), a requested time, an eligible time, attempts, a claim timestamp, a status, and a sanitized error. A partial unique index prevents duplicate active jobs for the same project.

## 3. Worker algorithm

The local `GET/POST /api/cron/process` route invokes the server-only `runLifecycleCleanup` worker with `CRON_SECRET` via Bearer authorization or `X-Cron-Secret`. A production Vercel schedule remains unconfigured. The worker processes a small bounded batch:

1. **Claim:** atomically claim due jobs using a database transaction and `FOR UPDATE SKIP LOCKED` or an equivalent tested locking strategy. Do not rely on a process-local lock.
2. **Disable first:** set the project/publication to disabled and entitlements to expired/revoked. This is safe to repeat.
3. **Claim media:** read the project’s `project_assets` rows in a stable order.
4. **Delete objects:** call the Supabase Storage API for each object. Treat an already-missing object as an idempotent success only after verifying the expected behavior in tests. Checkpoint the lifecycle job only after the expected media cleanup succeeds.
5. **Checkpoint:** save progress before moving to the next batch. If a request times out, the next run resumes safely.
6. **Delete rows:** only after all required media operations succeed, run a database transaction that removes dependent project rows and writes the final audit event. Use `ON DELETE SET NULL` or deliberate cleanup for minimized payment references; audit rows must not cascade away.
7. **Complete:** mark the job completed and enqueue the appropriate notification. If notification sending fails, retry it without rolling back deletion.
8. **Release/alert:** release the claim on failure and record a sanitized error. Repeated failures trigger operational alerts rather than silent data loss or infinite tight loops.

There is no distributed atomic transaction across Postgres and Storage. The state machine and idempotency are therefore required; a single SQL `DELETE` is not a correct implementation.

## 4. Storage and cache limitations

- Use the Storage API, never direct SQL deletion of `storage.objects`.
- Supabase Auth can reject user deletion while the user owns Storage objects; account deletion must remove/reassign those objects first.
- Signed URL expiry alone is not deletion. Delete the object to initiate invalidation.
- CDN, browser, backup, log, and email-provider copies can persist for their own retention periods. The product privacy notice must disclose this rather than promising universal instantaneous erasure.
- Do not expose private objects through a public bucket to work around delivery complexity.

## 5. Audit record

Each material transition writes a minimal audit event:

- `access_expired`
- `publication_disabled`
- `deletion_queued`
- `media_deleted` (aggregate or per-object metadata without sensitive paths where possible)
- `project_deleted`
- `account_deletion_requested`
- `auth_user_deleted`

Audit rows intentionally use logical entity references rather than cascading foreign keys so the final deletion event survives project/account removal. They contain no secrets, raw payment payloads, card data, private messages, or media contents. Retention and pseudonymization of user references require owner/legal approval.

## 6. Manual Delete All My Project Data

The account action requires reauthentication and a typed/explicit confirmation appropriate to the number of projects. The server:

1. Verifies the current user, not a browser-supplied user ID.
2. Disables all owned active publications immediately.
3. Queues all owned projects with reason `manual`.
4. Leaves `auth.users` and the account profile intact.
5. Records the request and queues a completion notification.

The worker then performs the same idempotent cleanup as expiry. A manual action must not be implemented as a direct database truncate or a client-side Storage delete.

## 7. Independent account deletion

The account flow is separate and requires recent authentication/reauthentication:

1. Create an `account_deletion_requests` row and immediately block further sensitive account operations.
2. Disable all owned publications and queue every owned project for deletion.
3. Complete project/media cleanup and remove any remaining objects owned by the user.
4. Call `auth.admin.deleteUser()` from a server-only service client with the approved hard-delete behavior.
5. Record the result and complete the account request. Do not directly delete `auth.users` with SQL.
6. If Auth deletion fails, retry safely; already-completed project deletion is not rolled back or recreated.

For the account-deletion completion message, send the notification before Auth removal or use a tightly scoped, privacy-approved recipient reference captured before deletion. Do not assume a profile/email row will remain after the Auth user is deleted.

Supabase notes that deleting an Auth user removes sessions and invalidates refresh tokens, but an already-issued access token can remain valid until its expiry. Sensitive operations must use short token lifetimes and, where required, `session_id` checks against `auth.sessions`.

## 8. Payment and audit retention

Project content and media must be deleted according to the approved project policy. A minimized payment ledger may be retained for reconciliation, but its retention period and user-reference handling require owner/legal approval before launch. This is an explicit open decision, not permission to retain project content or media indefinitely.

## 9. Required deletion tests

- Expiry, manual deletion, and account deletion each produce the correct queue reason.
- Concurrent workers cannot delete the same project twice or corrupt audit state.
- Storage failure leaves a retryable job and does not falsely report completion.
- Missing objects and repeated runs are idempotent.
- Project deletion does not delete another user's rows or the audit trail.
- Manual project deletion preserves the account; account deletion removes Auth access after media cleanup.
- Notification failure does not undo completed deletion.
- Expired public URLs and media are inaccessible during every retry stage.
- Backup/CDN/log retention limitations are documented for the privacy review.
