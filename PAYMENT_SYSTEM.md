# Payment System

**Status:** Server-side Razorpay order/signature/webhook processing, payment RPCs, entitlement lifecycle, publishing, and admin routes are implemented locally. Saved SQL payment/lifecycle tests and targeted entitlement-window transactions pass in rollback. Live Razorpay credentials, provider delivery, email, and production deployment remain unverified.

## 1. Plans and amounts

| Plan | Razorpay amount | Currency | Duration |
| --- | ---: | --- | --- |
| 1 Day | `29900` paise | INR | 86,400 seconds |
| 7 Days | `49900` paise | INR | 604,800 seconds |
| 1 Month | `99900` paise | INR | 2,592,000 seconds |

Amounts come from the server-side `plans` record, never from a browser-supplied price. These are one-time purchases; no recurring subscription is implied.

## 2. Order and checkout flow

1. The server verifies the user and the selected project/plan context.
2. The server creates a new Razorpay order for each payment attempt using the database amount, `INR`, and a unique receipt.
3. The browser receives the Razorpay order ID and public checkout configuration, not the key secret.
4. Razorpay Checkout collects the payment. Card details never pass through MAKE SMILE's database.
5. The browser returns `razorpay_payment_id`, `razorpay_order_id`, and `razorpay_signature` to a server verification endpoint.
6. The server retrieves the order ID from its own database and verifies the HMAC-SHA256 signature with the Razorpay key secret.
7. The server fetches/confirms the payment is successfully captured (or the order is paid) before activating access. An `authorized` event alone is not sufficient for the initial access grant.
8. A database transaction records the verified payment and creates the entitlement with `starts_at` and `expires_at`.

Razorpay documentation requires server-side order creation and signature verification. Payments made without a valid order ID can be automatically refunded, so the order flow is mandatory.

## 3. Webhook security

Configure a separate Razorpay webhook for Test and Live modes. Subscribe to at least:

- `payment.authorized`
- `payment.captured`
- `payment.failed`
- `order.paid`

For every request:

1. Read the **raw request body** before JSON parsing.
2. Read `X-Razorpay-Signature`.
3. Verify HMAC-SHA256 using the configured **webhook secret**, which is distinct from the Razorpay API key secret.
4. Reject missing/invalid signatures without granting access.
5. Parse only after verification.
6. Deduplicate using the provider event ID (`x-razorpay-event-id` where supplied) and a unique database constraint.
7. Process the event idempotently and return a quick 2xx response; perform slower reconciliation asynchronously.

Do not parse/re-serialize the body before signature verification. Do not log the raw body, signature, webhook secret, or card details.

Razorpay can retry events and deliver them out of order. Handle duplicate events, late authorization, and a `payment.failed` followed by `payment.captured` for the same transaction. Reconcile with the Payments/Orders API when needed rather than assuming a fixed event sequence.

## 4. State model

```text
created -> pending -> verified -> captured/active entitlement
   |          |          |
   |          +----------+-> failed / retry with a new attempt as appropriate
   +----------------------> failed / expired order
```

The exact database statuses are defined in `DATABASE_SCHEMA.md`. A verified signature proves authenticity; the captured-status check proves successful payment for access activation. Webhook processing must not downgrade a captured payment because an older event arrived later.

## 5. Idempotency and reconciliation

- Unique `razorpay_order_id`, `razorpay_payment_id`, and provider event ID constraints.
- Each captured order creates at most one entitlement; duplicate events do not duplicate it. Separate captured orders may create separate access windows, and cleanup preserves any later unexpired window.
- A repeat verification/webhook request has the same result and does not extend access twice.
- A scheduled/admin reconciliation process can fetch payment status when webhooks are delayed or disabled.
- Webhook endpoint responses must be fast and non-sensitive. Razorpay expects a 2xx response within its documented window and retries failures.
- Test and Live keys, webhooks, and databases must be isolated by environment.

## 6. Access and expiry relationship

An entitlement is usable only while its status is `active`, `starts_at <= now()`, and `expires_at > now()`. Editing and publishing mutations check this on every request. A later captured payment can extend a published site; stale denormalized expiry metadata does not override a current entitlement. At final expiry, the published website is disabled even if the cleanup worker is delayed. Scheduled future windows do not grant access early and are not prematurely deleted by cleanup. Refunds, disputes, and chargebacks remain outside the initial scope until a separate policy and reconciliation flow are approved.

## 7. Notifications

Payment success/failure and expiry messages are written to the local notification outbox. The transactional email adapter and idempotent provider delivery remain external integration work; do not claim email delivery until the provider confirms acceptance and the delivery policy is implemented.

## 8. Payment tests and operational checks

- Amount/currency tampering is rejected.
- Invalid checkout signatures and invalid webhook signatures are rejected.
- Browser-supplied success fields without server verification do not create access.
- Duplicate and out-of-order webhooks are safe.
- Each captured order creates at most one entitlement with the correct duration; separate captured orders can create multiple windows without duplicate-event duplication.
- Failed/authorized-only payments do not create active access.
- Test-mode and live-mode credentials/webhooks are separated.
- Reconciliation handles missing or delayed webhooks.
- Logs contain no secrets, raw webhook bodies, signatures, or card data.

## 9. Dependencies and costs

Razorpay account approval, API keys, webhook configuration, settlement banking details, and transaction fees are external dependencies. Current pricing must be checked in the Razorpay dashboard/pricing page before launch; see `docs/RISK_COST_ANALYSIS.md`. No fee or settlement capability is assumed beyond the official documentation.
