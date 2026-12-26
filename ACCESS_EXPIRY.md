# Access Expiry

**Status:** Make smile has the Phase 5 entitlement-window, Phase 6 publishing, and Phase 6 access-window fix migrations applied. Earlier saved Phase 5/6 fixture versions passed in rolled-back remote transactions with cleanup; the current locally edited fixture files have not been rerun in full. Phase 7 super-admin and its two corrective migrations are also applied on Make smile; targeted rollback-only admin, publication, and entitlement-revoke probes passed. Smile Creation was not changed because its independent schema is incompatible with these Make smile migrations. Live Auth/Storage/email/Razorpay journeys and production scheduling/deployment remain unverified; no new Vercel deployment occurred.

## 1. Entitlement rules

| Plan | Duration | Start |
| --- | --- | --- |
| 1 Day — ₹299 | 24 hours / 86,400 seconds | Verified successful payment / entitlement creation |
| 7 Days — ₹499 | 168 hours / 604,800 seconds | Verified successful payment / entitlement creation |
| 1 Month — ₹999 | 30 days / 2,592,000 seconds | Verified successful payment / entitlement creation |

All timestamps are UTC `timestamptz`. The server calculates `expires_at = starts_at + duration_seconds`; the browser cannot choose or extend it.

An entitlement is usable only when all are true:

1. Its status is `active`.
2. `starts_at <= now()`.
3. `expires_at > now()`.
4. The request's verified user owns the project.

A valid Supabase login alone does not provide editing access.

## 2. Lifecycle state machine

```text
payment_pending
    -> active (only after verified successful payment)
    -> expired at expires_at
    -> deletion_pending (queue created immediately)
    -> deleting_media
    -> deleting_rows
    -> deleted

Any non-terminal state can also be moved to deletion_pending by:
manual Delete All My Project Data or independent account deletion.
```

Publication has a related state:

```text
draft -> published/active -> disabled at expiry or manual deletion -> deleted
```

The project draft and publication snapshot are related but not identical. Expiry disables the public snapshot immediately; it does not wait for a database cleanup transaction.

## 3. Expiry actions

At or after `expires_at`, the system must perform these logically ordered actions:

1. **Revoke editing:** every editor read/mutation requiring entitlement is rejected.
2. **Disable publication:** `/s/[slug]` and authorized published-media delivery stop serving the snapshot.
3. **Notify:** create an expiry notification outbox entry and send through the approved provider flow.
4. **Queue deletion:** create one durable `deletion_jobs` row with reason `expiry` and `execute_after = requested_at` by default.
5. **Delete media:** the cleanup worker deletes uploaded objects through the Storage API and records results.
6. **Delete project data:** after media cleanup, remove project content and dependent project rows in a transaction.
7. **Audit:** record expiry, disablement, queueing, media deletion, and final deletion with minimal metadata.

The default Phase 0 policy is **zero grace days**. A nonzero `PROJECT_DELETION_GRACE_DAYS` must be explicitly approved and documented; it may delay media/data deletion but must never delay access revocation or publication disablement.

## 4. Request-time enforcement

The scheduled worker is not the only expiry control. Current local editor/project mutation and private-media routes check ownership and entitlement on every request; direct private Storage access also checks an active entitlement. The public response boundary now:

- Checks the current entitlement and publication status on every request.
- Returns real `410 Gone` responses with `noindex` and `no-store` for existing expired/disabled snapshots and published media.
- Returns `404` for deleted or unknown snapshots when the service-role status lookup is available.
- Keeps expiry-sensitive responses dynamic and prevents shared-cache reuse. If the service-role configuration or status lookup is unavailable, it returns a truthful `503` rather than guessing `404` or `410`.

This provides correct access behavior even when a scheduler is delayed, while the worker handles irreversible cleanup.

## 5. Scheduler and failure behavior

The local primary trigger is `GET/POST /api/cron/process` with `CRON_SECRET` via Bearer authorization or `X-Cron-Secret`; Vercel Schedules can call that route when deployed. The route claims bounded batches and checkpoints progress. The exact frequency depends on the Vercel plan; paid production scheduling is recommended for timely cleanup. Live schedule configuration remains unverified.

If the scheduler is down or a worker fails:

- Access remains correctly revoked/disabled by request-time checks.
- The job remains queued or becomes retryable.
- Operational alerts identify repeated failures.
- A later successful run resumes from the checkpoint; completed Storage deletions are not repeated blindly.

Do not run duplicate Vercel and Supabase schedulers against the same queue without a single ownership design.

## 6. Manual project and account deletion

The local **Delete All My Project Data**, delete-one-project, and delete-account flows require explicit confirmation plus a current-password reauthentication check on the API. The check uses a fresh, non-persisting Supabase Auth client and requires the returned user ID to match the verified session; it does not replace the browser session. The flows:

1. Find authorized projects owned by the verified user (or the verified admin target).
2. Immediately disable their published snapshots and revoke editing access.
3. Create idempotent deletion jobs and record audit events.
4. Leave the Supabase Auth account intact for project-only deletion; account Auth deletion remains a separate live-provider step.
5. Queue completion notifications without claiming email delivery.

If there are no projects, the UI shows a truthful empty state rather than a fake success message. Live Auth deletion and provider cleanup remain unverified.

## 7. Notification semantics

The outbox records the intended notification. Email sending is a separate provider operation with retries and an idempotency key. A queued or API-accepted email is not described as delivered to the inbox. If no email provider is approved, the implementation must not silently claim that notification was sent; an in-app status can be used only after it is actually implemented.

## 8. Expiry test cases

Earlier saved versions of `supabase/tests/phase5_entitlement_window_verification.sql`
and `supabase/tests/phase6_publishing_verification.sql` returned
`phase5_entitlement_window_verification_passed` and
`phase6_publishing_verification_passed` respectively in rolled-back remote
transactions, with zero fixture users, projects, sites, and jobs after cleanup.
The current local edits—including Phase 6 stale-metadata/draft-version
assertions and Phase 5 fixture syntax changes—have not been rerun in full. Their
pending-order predicate remains `status = 'pending'`; rerun the current fixtures
before treating the added assertions as validated.

- Access is denied at the exact expiry boundary, including with a valid login.
- Public share and media routes stop working at expiry without waiting for cron.
- Duplicate expiry runs create only one active deletion job.
- Notification retries do not duplicate access or delete data twice.
- A failed Storage deletion leaves the job retryable and does not falsely mark the project deleted.
- Manual deletion leaves the account usable and does not delete unrelated users' data.
