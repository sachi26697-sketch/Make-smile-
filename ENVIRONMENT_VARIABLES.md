# Environment Variables

**Status:** Blank-placeholder contract in `.env.example`; no secrets are stored in tracked files. The ignored local environment contains public Supabase configuration and a blank service-role field; real Auth/REST/email journeys remain unverified.

## 1. Safety rules

- Copy `.env.example` to `.env.local` for local development and fill values only in that ignored file.
- Never commit `.env`, `.env.local`, `.env.production`, service role keys, Razorpay secrets, webhook secrets, cron secrets, email API keys, or private keys.
- Only intentional `NEXT_PUBLIC_` variables may be exposed to browser code.
- Server-only variables must remain in server routes/workers and Vercel secret configuration.
- Use separate values for Preview/Test and Production/Live environments.

## 2. Variable contract

| Variable | Scope | Required? | Purpose |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public + server | For real Auth | Supabase project URL; blank disables Auth |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public + server | For real Auth | Supabase publishable key for browser/server clients; never the service key |
| `NEXT_PUBLIC_APP_URL` | Public + server | For canonical URLs | HTTPS origin for links, QR codes, metadata, and redirects; blank uses local fallback metadata |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only | Yes for privileged operations | Server-only Supabase service role/secret key; bypasses RLS |
| `RAZORPAY_KEY_ID` | Server only | Yes for payments | Razorpay API key ID; Test or Live by environment |
| `RAZORPAY_KEY_SECRET` | Server only | Yes for payments | Razorpay API key secret; never browser/logs |
| `RAZORPAY_WEBHOOK_SECRET` | Server only | Yes for webhooks | Distinct secret used to verify raw webhook bodies |
| `RESEND_API_KEY` | Server only | Optional until email provider approved | Proposed transactional email provider credential |
| `EMAIL_FROM` | Server only | Optional until email provider approved | Verified sender identity for transactional email |
| `CRON_SECRET` | Server only | Yes if Vercel Schedules is enabled | Bearer secret checked by the cleanup route |
| `PROJECT_DELETION_GRACE_DAYS` | Server configuration | Optional | Non-negative deletion delay; Phase 0 recommendation is `0`, and any nonzero value requires approval |

The current Supabase SSR documentation uses `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. If a pinned dependency/documentation set requires the legacy anon-key variable, update this contract and all clients consistently during Phase 1; never substitute a service role key.

## 3. Local setup

```bash
cp .env.example .env.local
npm ci
npm run dev
```

Every value in `.env.example` is intentionally blank. The public app and demos work with blank values; an unfinished copy cannot accidentally enable Supabase or create an invalid metadata URL. Fill the Supabase URL and publishable key when real Auth is intended, and use an isolated project/test user. Provide `SUPABASE_SERVICE_ROLE_KEY` only in the server environment when privileged operations need it; it bypasses RLS and must never be exposed to browser code. Do not paste real values into `.env.example`, documentation, issues, or test fixtures. Payment, email, cron, and production values remain optional placeholders until their respective integrations are approved.

## 4. Vercel configuration

- Add variables in Vercel Project Settings → Environment Variables with the appropriate Production/Preview scope.
- Mark secrets as sensitive where supported.
- Redeploy after changing variables; existing deployments retain their original values.
- Rotate exposed secrets immediately and review affected deployments/logs.
- Keep `NEXT_PUBLIC_` values limited to information visitors may see.

## 5. Scheduler and email notes

`CRON_SECRET` is used by the proposed Vercel Schedules path target. Vercel sends it as a bearer token; the route must reject missing or mismatched values. If an approved Supabase Cron alternative is selected later, document its Vault/secret handling and update this file rather than leaving an unused public cron route.

`RESEND_API_KEY` and `EMAIL_FROM` are optional placeholders for the researched Resend adapter, not a connected integration. Provider approval, domain verification, quotas, and privacy review are required before use.

## 6. Deletion policy note

The default project deletion policy is immediate queue eligibility (`0` grace days). Access revocation and publication disablement happen at expiry regardless of this setting. A nonzero grace period may delay media/data deletion and must be explicitly approved and documented.
