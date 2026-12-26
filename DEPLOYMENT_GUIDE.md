# Deployment Guide

**Status:** No Vercel Preview or Production deployment has been performed. A connected Supabase development project has recorded Phase 3/4/5 migrations and SQL-role verification; Phase 5 entitlement-window and Phase 6 publishing migrations are unapplied local drafts. Real Auth/REST/Storage/email/Razorpay journeys and production environment separation remain unverified. Local typecheck/build/mock checks are not a deployment.

## 1. Target environments

Use separate Supabase and Razorpay Test/Live resources and separate Vercel Preview/Production environments. The current Arena branch is not a production branch and Phase 0 must not be deployed as a finished product.

| Environment | Purpose | Data | Credentials |
| --- | --- | --- | --- |
| Local | Development and disposable tests | Synthetic only | Local placeholders/secrets outside Git |
| Preview | Branch/PR validation | Synthetic/test data | Preview-scoped Test credentials |
| Production | Approved launch | Real user data only after launch approval | Production-scoped Live credentials |

## 2. Repository and framework setup

The current repository already contains the pinned Next.js/React/TypeScript/Supabase dependencies, App Router foundation, test scripts, and Next.js 16 `proxy.ts`. Before creating a deployment, complete the remaining setup:

1. Confirm the target GitHub repository name `make-smile` and connect it to Vercel.
2. Recheck compatible dependency versions and use the Next.js-version-correct Supabase session refresh file.
3. Run type checking, tests, secret scan, and production build in the deployment environment.
4. Configure isolated Preview/Production credentials and redirect allowlists before launch.

## 3. Supabase setup

A connected development project already has recorded Phase 3/4/5 migrations and SQL-role verification; the Phase 5 entitlement-window and Phase 6 publishing migrations are local drafts. The remaining setup is:

1. Create and verify separate development/test and production Supabase projects.
2. Apply reviewed, versioned migrations for tables, indexes, functions, RLS, grants, and buckets.
3. Run `supabase test db` and integration tests against a disposable project.
4. Configure Auth redirect URLs, email templates, session settings, and MFA for admins.
5. Create private user-media Storage and approved template-asset Storage with controlled policies.
6. Generate database types from the approved schema.
7. Verify backups/restore and storage deletion behavior before production data is added.

Never put a service role key in Git or browser code. Use Vercel environment variables or an approved secret store.

## 4. Razorpay setup

1. Complete Razorpay account/business verification and settlement setup through the dashboard.
2. Create separate Test and Live API keys and webhook secrets.
3. Configure webhook URLs for the relevant public HTTPS environments; localhost is not a valid production webhook target.
4. Subscribe to the required payment/order events and test raw-body signature verification and retries.
5. Verify captured-payment behavior and reconciliation before enabling access.
6. Keep Live keys out of Preview and Test keys out of Production.

## 5. Scheduled cleanup

The proposed primary production configuration uses Vercel **Schedules** targeting `GET/POST /api/cron/process` on the production deployment. The local route requires the `CRON_SECRET` through Bearer authorization or `X-Cron-Secret` and processes bounded idempotent jobs; no production schedule is configured.

- Validate the exact cron expression and jitter against the selected Vercel plan; Hobby and paid plans differ.
- Configure `CRON_SECRET` as a sensitive Vercel environment variable and redeploy after changes.
- Ensure WAF rules do not block scheduler requests; do not remove authentication to make them pass.
- Monitor scheduler execution, worker failures, retry counts, and deletion completion.
- Supabase Cron + Edge Function is an alternative only after an approved architecture update; never run duplicate schedulers against the same queue.

No production `vercel.json` schedule is created yet. The route and schedule must have integration tests before production use.

## 6. Email notifications

After provider approval, verify the sender domain, configure the server-only API key and sender address, and test the outbox/retry/idempotency behavior. No email provider is connected in the current implementation, and delivery must not be claimed.

## 7. Domains, SEO, and sharing

- Configure the production domain and canonical `NEXT_PUBLIC_APP_URL`.
- Configure Auth redirect allowlists and Razorpay webhook URLs for that origin.
- Verify robots, sitemap, metadata, Open Graph/Twitter cards, and canonical share URLs.
- Ensure QR codes use the production HTTPS origin, never a preview or localhost URL.

## 8. Rollout and rollback

1. Deploy a reviewed change to Preview with isolated credentials.
2. Run critical user journeys, payment tests, mobile/accessibility checks, and security smoke tests.
3. Promote only after approval; keep a known-good deployment and database migration rollback plan.
4. Monitor errors, payment reconciliation, scheduler health, deletion failures, and storage usage.
5. If a release fails, stop the affected flow, revoke/rotate credentials if needed, and restore the reviewed version/data.

## 9. Production launch checklist

- [ ] Phase 0/1 approvals and all critical tests complete.
- [ ] Production secrets stored outside Git and environment-scoped.
- [ ] Migrations/RLS/Storage tests pass in production-like environment.
- [ ] Razorpay Live webhook and captured-payment reconciliation verified.
- [ ] Scheduler, notifications, expiry, and deletion runbooks tested.
- [ ] Domain, DNS, SEO, QR, and social sharing verified.
- [ ] Backup/restore, monitoring, incident response, and privacy policy approved.
- [ ] Explicit user approval for production launch.

## 10. Cost and dependency review

Revalidate Supabase, Vercel, Razorpay, and email-provider pricing/quotas at launch. See `docs/RISK_COST_ANALYSIS.md`; prices in that document are research snapshots, not billing quotes.
