# Risk and Cost Analysis

**Research date:** 2026-12-25

**Status:** Phase 0 planning analysis; vendor prices and quotas must be revalidated before purchasing or launch.

## 1. External dependency register

| Dependency | Purpose | Main limitation/risk | Required mitigation |
| --- | --- | --- | --- |
| Vercel | Next.js hosting, Preview/Production, Schedules | Serverless/stateless execution; plan-specific schedule frequency/jitter; usage-based costs | Durable Postgres queue, bounded jobs, request-time expiry, monitoring, plan review |
| Supabase Auth | Identity and SSR sessions | JWT/session deletion nuances; SSR package upgrade sensitivity | Short tokens, session checks, pinned versions, upgrade review |
| Supabase PostgreSQL | Application data, RLS, queues, audit | RLS/grant misconfiguration; backup/retention considerations | Explicit migrations, grants, tests, backup/restore review |
| Supabase Storage | Private user media and template assets | CDN/signed URL/browser copies; Auth deletion ownership constraint | Storage API deletion, object cleanup first, privacy disclosure |
| Razorpay | INR one-time payments | Account approval, transaction fees, webhook retries/out-of-order events, settlement dependency | Server orders, signature + captured status, idempotency, reconciliation, Test/Live isolation |
| Transactional email provider | Expiry/deletion/account notifications | Provider not selected; domain verification, quotas, delivery semantics | Provider-neutral outbox; approve provider and test retries/idempotency |
| `qrcode` npm library | Server-side QR generation | Content capacity/error correction and scanning quality | Canonical URL, appropriate correction, quiet zone, scan tests |
| GitHub | Source control and Vercel integration | Repository naming/permissions and secret exposure risk | Confirm target `make-smile`, branch protections, secret scanning |

## 2. Risk register

| Risk | Likelihood | Impact | Mitigation | Residual action |
| --- | --- | --- | --- | --- |
| Payment access granted without verified payment | Medium | Critical | Server orders, signature verification, captured-status check, idempotent entitlement | Penetration test and reconciliation drill |
| Webhook replay or out-of-order event corrupts state | Medium | High | Raw-body signature, event-ID uniqueness, captured-state precedence, API reconciliation | Test duplicate/late/failed→captured sequences |
| Expiry leaves published site or editor active | Medium | Critical | Request-time checks plus scheduled cleanup; no shared caching | Test exact boundary and scheduler outage |
| Project/media deletion is incomplete or falsely reported | Medium | High | Staged idempotent jobs, Storage API, checkpoints, audit, retries | Failure injection and concurrent worker tests |
| Private media exposed through public Storage/CDN | Medium | Critical | Private bucket, checked delivery, random keys, no shared authorized cache | Signed URL/cache/browser retention review |
| Auth account remains accessible after deletion | Medium | High | Remove Storage objects first, Auth Admin API, session revocation/checks, short JWTs | Test old access tokens and refresh tokens |
| RLS misconfiguration exposes private rows | Medium | Critical | Enable RLS + least-privilege grants + allow/deny tests for every table | Independent security review |
| Template JSON causes XSS/code execution | Medium | Critical | Allowlisted renderers/actions, React escaping, URL validation, no arbitrary HTML/JS | Malicious payload and dependency review |
| Scheduler outage delays deletion | Medium | High | Durable queue, retries, alerts, request-time access lockout | Document cleanup SLA and manual recovery |
| Admin account compromise | Low/Medium | Critical | Server allowlist, MFA, reauthentication, least privilege, audit | Admin incident-response exercise |
| Sensitive data leaks into logs/analytics | Medium | High | Redaction, no raw webhook bodies/private content, restricted logs | Log review and secret scan |
| Third-party copies survive deletion | High | Medium/High | Disclose backup/CDN/browser/email retention; approve privacy policy | Legal/privacy sign-off |
| Vendor outage interrupts creator/payment flow | Medium | High | Clear states, reconciliation, retryable outbox/jobs, status communication | Provider failure drills |
| Cost exceeds free/entry quotas | Medium | Medium | Usage budgets, plan review, bounded media, monitoring, staged launch | Revalidate pricing before each environment launch |
| Dependency breaking change breaks auth/animation | Medium | Medium | Pin versions, review release notes, compatibility tests | Scheduled upgrade reviews |
| Reference copying reduces originality/trust | Low if controlled | Medium | Original design system, no source/assets/exact layout copied | Design review |
| Repository name mismatch delays Vercel/GitHub setup | Medium | Low/Medium | Confirm or rename `Make-smile-` to requested `make-smile` before connection | User approval; no Phase 0 remote change |

## 3. Cost model

Costs are separated into fixed platform fees, usage fees, transaction fees, and internal effort. All amounts must be checked in the relevant dashboard/pricing page for the selected region and plan.

### Research snapshots

| Provider | Research snapshot | Cost drivers to verify |
| --- | --- | --- |
| Supabase | Official pricing page lists a Free plan and Pro from **$25/month**; Free includes limited database/storage/egress, while Pro includes larger quotas and paid overages | MAU, database disk, compute, file storage, egress/cached egress, backups/log drains, region, taxes |
| Vercel | Official pricing page lists Hobby at **$0/month** and Pro/Enterprise/usage options | Functions/invocations/duration, CDN/data transfer, ISR, WAF, custom domains, schedule/plan limits |
| Razorpay | Official India pricing research describes a standard **2% + GST** platform fee on successful domestic transactions with no setup/AMC in the reviewed snapshot | Actual instrument/account rate, GST, refunds/chargebacks, settlement/instant settlement, international payments |
| Email provider | Resend documentation confirms API-key/domain-based transactional email and idempotency support | Provider selection, verified domain, sending quota, price, deliverability, taxes |
| Domain/monitoring/support | Not included in the requested stack | Domain registration/DNS, observability, support effort, backup storage |

These are research snapshots, not quotes. Promotional pricing and regional billing can change the displayed amount.

### Monthly cost formula

```text
Gross revenue = 299 × (1-day orders)
              + 499 × (7-day orders)
              + 999 × (1-month orders)

Razorpay fees = sum(order gross × applicable instrument rate)
              + GST on applicable provider fees
              + any approved refund/chargeback costs

Infrastructure = Supabase plan + Supabase usage overages
                + Vercel plan + Vercel usage
                + email provider usage
                + domain/monitoring/backup costs

Net contribution = Gross revenue − Razorpay fees − refunds − infrastructure

Break-even orders = monthly fixed costs / average net contribution per order
```

### Illustrative fee calculation only

If—and only if—the applicable rate is confirmed as 2% plus 18% GST on that fee, the approximate provider fee for the three plans is:

| Plan | Gross | Illustrative fee including GST |
| --- | ---: | ---: |
| 1 Day | ₹299 | ₹7.06 |
| 7 Days | ₹499 | ₹11.78 |
| 1 Month | ₹999 | ₹23.58 |

This table is an arithmetic illustration, **not a Razorpay quote**. Actual instrument, account, tax, refund, and settlement terms may differ.

## 4. Cost controls

- Start with isolated Test/Preview resources and synthetic data; do not use production quotas for development.
- Set upload type/size/count limits and optimize images before launch.
- Monitor database/storage/egress, function invocations/duration, email volume, and Razorpay fees separately.
- Use bounded cleanup batches and avoid unnecessary polling or signed-URL generation on every asset request.
- Revalidate pricing at Phase 1, before production, and at each material usage milestone.
- Include internal engineering, support, security review, and privacy/legal effort in the business case; infrastructure alone is not the full cost.

## 5. Cost/risk decisions required before launch

1. Select Supabase and Vercel plans based on measured usage and production requirements.
2. Confirm Razorpay account rate, settlement, refund, and chargeback terms.
3. Select and price the transactional email provider and verify its sender domain.
4. Approve payment/audit retention and backup/privacy policy.
5. Set a monthly infrastructure budget and alert thresholds.
6. Confirm the GitHub repository name before connecting Vercel.
