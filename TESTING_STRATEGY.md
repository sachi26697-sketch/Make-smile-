# Testing Strategy

**Status:** Phase 2–7 local unit coverage passes (**226 tests across 33 files**), with historical desktop/mobile browser coverage and focused Phase 6 mock Chromium checks. Earlier saved Phase 5/6 fixture versions passed in rolled-back remote transactions on Make smile; the current edited fixture files have not been rerun in full. Phase 5/6/7 migrations and two Phase 7 corrective migrations are applied on Make smile; targeted rollback-only Phase 7 admin/user, template-publication, and entitlement-revoke probes passed and left zero fixture rows. Smile Creation was not changed because its independent schema is incompatible with these Make smile migrations. Live Auth, REST, Storage API, Razorpay, publishing, email, full Phase 6/7 E2E, and production lifecycle journeys remain unverified.

## Current implementation inventory

| Suite | Command | Verified result |
| --- | --- | --- |
| Unit | `npm test` | **226 tests passed across 33 files**, including Phase 7 admin/catalog/security and SQL regression contracts |
| Browser (historical) | `npm run test:e2e` | 112 tests passed against the rebuilt production server across desktop and mobile Chromium; this predates Phase 6 and was not rerun for Phase 6 |
| Phase 6 mock browser | Custom desktop/mobile Chromium checks against the local fixture | Active/expired rendering, canonical metadata, QR download controls, and private-field exclusion passed; not live Supabase evidence |
| Type checking | `npm run typecheck` | Passed |
| Production build | `npm run build` | Passed after the Phase 6 editor/publishing and Phase 7 admin/catalog changes |
| Phase 7 local contracts | `tests/unit/phase7-*.test.ts` | Route permissions/RPC mapping, exact pagination, preview signatures, suspension checks, catalog/version fallback, and migration safety contracts; mocked/local only |
| Phase 3 SQL role/RLS | `supabase/tests/phase3_rls_verification.sql` | Passed in one rolled-back remote transaction at the Phase 3 milestone |
| Phase 4 payload guards | Remote probes plus `tests/unit/phase4-database.test.ts` | All 13 valid/default payloads accepted; unknown content field rejected |
| Phase 4 Storage | `supabase/tests/phase4_storage_verification.sql` | Passed in one rolled-back remote transaction for active, cross-user, missing-object, existing-object, and expired-entitlement cases |
| Phase 4 version history | `supabase/tests/phase4_version_history_verification.sql` | Passed in one rolled-back remote transaction for titled manual snapshots and title/content restoration as a new version |
| Phase 5 payments/lifecycle | `supabase/tests/phase5_*.sql` | Earlier saved payment, multi-entitlement, lifecycle, and entitlement-window fixture versions passed in rollback; the current edited entitlement-window fixture awaits a full rerun. The historical pass marker was `phase5_entitlement_window_verification_passed`, with `status = 'pending'` preserved |
| Phase 6 publishing | Saved fixture `supabase/tests/phase6_publishing_verification.sql` | An earlier saved version passed `phase6_publishing_verification_passed` for owner metadata, cross-user denial, published-media protection, expiry, and deleted-publication non-resurrection; current stale-metadata/linked-draft-version additions await a full rerun. Follow-up found zero fixture rows. Not a live Auth/REST/Storage journey |
| Phase 7 SQL behavior | Rollback-only admin/user, template-publication, and entitlement-revoke probes | Passed `phase7_admin_user_behavior_passed`, `phase7_template_publication_behavior_passed`, and `phase7_entitlement_revoke_behavior_passed`; 27 administrative/helper functions had zero browser/service privilege violations and fixture cleanup returned zero rows |
| Focused security unit tests | `tests/unit/phase5-public-availability.test.ts`, `phase5-reauthentication.test.ts`, `phase5-deletion-routes.test.ts` | Public `410`/`404` headers, matching-user password checks, rate limits, and deletion-RPC denial pass |
| Cron and public-media routes | `tests/unit/phase5-lifecycle-routes.test.ts` | Missing/invalid cron authorization is denied; exact bearer authorization runs cleanup; expired/disabled media returns `410` and deleted media returns `404`, both with noindex/no-store |
| Secret scan | `detect-secrets scan` with all plugins | Historical source scan passed; run again before release and in CI |

The Playwright inventory covers all 13 anonymous read-only demos, disclosures, heartbeat, proposal acts, album pages, apology steps, letter pages, friendship shuffle, festival toggle, confetti, ribbon choices, the complete local matching game, clipboard success and fallback, marketplace search/category/sort/pagination, template details, FAQ state, pricing context, anonymous sessions, origin rejection, Auth redirect origin preservation, auth setup states, anonymous dashboard redirect, mobile navigation/Escape, unknown-route 404, reduced motion, the locked three-panel studio, all 13 locked editor canvases, responsive device switching, and project API Auth/origin denial.

Its responsive tests check 19 routes at 320, 360, 390, 768, 1024, 1440, and 1920px in desktop and iPhone 13 Chromium projects: 133 combinations per project, 266 total.

`tests/integration` remains placeholder-only. `supabase/tests/phase3_rls_verification.sql`, `supabase/tests/phase4_storage_verification.sql`, `supabase/tests/phase4_version_history_verification.sql`, `supabase/tests/phase5_entitlement_window_verification.sql`, and `supabase/tests/phase6_publishing_verification.sql` are saved SQL verification scripts/fixtures. Earlier saved Phase 5 and Phase 6 fixture versions passed in rolled-back remote transactions on Make smile, with zero fixture rows after cleanup; the current local edits have not been rerun in full. Phase 7 targeted rollback-only behavior probes also passed. These are not live Auth/REST/Storage/email journeys. Real account tests require an isolated Supabase project and must not simulate successful auth states.

## 1. Test pyramid

1. **Implemented unit tests:** pricing/duration copy, marketplace/navigation, strict template/editor schemas, server-rendered editor fields, content sanitization, asset signatures, HTTP/Auth validation, rate limits, Supabase/service-client boundaries, migration guards, payment helpers, public availability, and destructive-route reauthentication.
2. **Implemented SQL verification and planned integration tests:** saved rolled-back scripts cover Phase 3 RLS/claims, Phase 4 Storage guards/version history, Phase 5 payment/multi-entitlement/lifecycle and entitlement-window behavior, and the Phase 6 publishing fixture. Earlier saved Phase 5/6 fixture versions passed; the current edited Phase 5/6 fixture files still need full rollback reruns. Targeted entitlement-window transactions cover extension, future starts, publishing, and final expiry. Phase 7 targeted rollback-only probes cover admin/user controls, template publication, and entitlement revocation. Real Storage API and live provider journeys remain integration gates; `tests/integration` is placeholder-only.
3. **Implemented end-to-end tests:** anonymous catalog/demos/locked studio, all 13 locked canvases, responsive device switching, anonymous session/API denial, origin rejection, Auth setup states, redirects, mobile navigation, unknown-route 404, and reduced motion. Focused Phase 6 mock Chromium checks cover active/expired pages, canonical metadata, QR controls, and private-field exclusion. Full Phase 6 E2E, live payment test mode, real publish/QR, real expiry, manual/account deletion, and admin journeys remain integration/release cases.
4. **Implemented security tests and planned cases:** current coverage includes cross-origin/spoofed-host rejection, invalid Auth input, upload validation/signatures, service-key fail-closed behavior, SQL cross-user/expired Storage denial, missing-object registration rejection, migration guards, public `410`/`404` responses, and missing/failed reauthentication denial. Forged live sessions, live payment replay/signatures, XSS/URL storage payloads, scheduler denial, and live admin denial remain integration/release cases.
5. **Implemented UX/accessibility tests and planned cases:** current coverage includes mobile/desktop viewports, reduced motion, visible public interactions, and mobile Escape/navigation. Keyboard-only editable studio operation, touch editing, contrast auditing, and screen-reader testing with a real account remain planned.

## 2. Tools

- **Vitest 5.1.2** runs `tests/unit/**/*.test.ts` through `vitest.config.mts` in the Node environment.
- **Playwright Test 1.66.1** runs isolated desktop Chromium and iPhone 13-emulated Chromium contexts through `playwright.config.ts`.
- **Supabase `supabase test db`** remains the intended database/RLS runner in a disposable local/test environment.
- **Razorpay Test mode** remains the intended payment integration target; never use Live mode for routine tests.
- CI is planned, not configured. It should run type checking, unit/integration tests, E2E tests, secret scans, and a production build.

```bash
npm run typecheck
npm test
npx playwright install chromium
npm run test:e2e
npm run build
```

Playwright starts `npm run dev` when necessary. To test production, run `npm run build` and `npm run start` before `npm run test:e2e`. Optional environment overrides are `PLAYWRIGHT_BASE_URL`, `PLAYWRIGHT_WEB_SERVER_COMMAND`, and `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`. `PLAYWRIGHT_CHROMIUM_NO_SANDBOX=1` is an explicit container-only escape hatch; normal runs keep the browser sandbox enabled. In the supplied container, Chromium also needs `LD_LIBRARY_PATH=/tmp/al2023/lib` and `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/tmp/chromium`.

## 3. Critical test cases

### Public and auth

- Catalog, complete demos, and locked studio work without login.
- Valid/invalid signup, login, confirmation, recovery, and sign-out.
- Cookie refresh preserves the correct identity and does not leak sessions between users.
- Private routes reject anonymous and cross-user requests.

### Template engine and editor

- Every template definition has required metadata and a renderer.
- Every editable field of all 13 templates round-trips through strict draft validation and appears in the server-rendered editor canvas.
- Invalid content, unknown fields, arbitrary code, unsafe URLs, and cross-user media are rejected.
- Section visibility/order, design controls, media crop/reorder, safe buttons, and reduced-motion behavior are covered.
- Draft autosave errors are truthful and recoverable; manual save creates history and restore creates a new version.
- Expiry blocks editor mutations and private media immediately; direct Storage access also requires an active entitlement.
- Real authenticated edit/save/recovery/history/media round-trips remain an integration gate.

### Payments

- Server amounts cannot be tampered with.
- Invalid checkout signatures and webhook signatures are rejected.
- Browser success fields alone do not grant access.
- Captured payment creates exactly one entitlement with the correct duration.
- Duplicate/out-of-order webhooks and late authorization are handled safely.
- Failed/authorized-only payments do not create active access.

### Publishing and QR

- Unit tests cover active publish route contracts, canonical URL fail-closed behavior, QR PNG/SVG generation, and status handling.
- An earlier rollback-only SQL fixture version covered snapshot creation, owner metadata, cross-user denial, published-media deletion protection, expiry, and deleted-publication non-resurrection. The current edited fixture's stale-metadata and linked-draft-version assertions await a full rollback rerun.
- Real active paid project publish to an anonymous URL and QR scanning against the production canonical HTTPS URL remain live integration gates.
- Draft edits not leaking into a snapshot until republish, and disabled/expired/deleted route behavior with real Supabase, remain live integration gates.

### Expiry and deletion

- Exact expiry boundary revokes editor and public access without waiting for cron.
- Duplicate jobs and concurrent workers are safe.
- Storage failures leave retryable jobs and never falsely report completion.
- Manual project deletion preserves the account; account deletion removes Auth access after media cleanup.
- Notification failures do not undo deletion.
- Audit events survive project/account deletion without containing private content.

### Security and operations

- RLS allow/deny tests for every table and role.
- Direct Storage policies deny cross-user and expired-entitlement access.
- Asset registration rejects missing objects and accepts an existing owned upload.
- Rate limits, origin checks, CSP/security headers, and secret scans.
- Scheduler rejects missing/invalid `CRON_SECRET` and returns no private details.
- Backup/restore and third-party retention limitations are reviewed.

## 4. Test data and isolation

- Use disposable Supabase projects/schemas for integration tests.
- Never run destructive tests against production or real user data.
- Use Razorpay Test mode and isolated webhook endpoints.
- Clean up test Storage objects and database rows after each suite; the saved verification scripts roll back their fixtures.
- Use fixed clocks/fake timers for expiry unit tests and controlled timestamps for integration tests.
- Do not commit real media, credentials, payment payloads, or personal data.

## 5. Coverage and release gates

Proposed coverage targets for critical business rules: 90%+ unit lines/branches and 100% of payment/expiry/deletion security scenarios. Coverage is a guide, not a substitute for behavior tests.

A release requires:

- All critical tests passing in CI.
- RLS and payment security suites passing.
- Mobile and accessibility smoke tests passing.
- Production build passing.
- Preview deployment smoke test passing.
- Real isolated Auth/entitlement/Storage/email journeys passing.
- Documentation/status updated and no secrets/artifacts committed.

## 6. Phase 7 coverage and open gates

- `phase7-admin.test.ts` covers verified-admin/origin/password denial and every new RPC mapping, including legacy workflow compatibility.
- `phase7-admin-resources.test.ts` covers exact counts (including missing-count failure), bounded ranges, allowlisted filters, relation normalization, and safe provider errors.
- `phase7-preview.test.ts` covers image signatures, server-generated paths, safe path resolution, same-origin checks, and audit-failure cleanup.
- `phase7-authz.test.ts` covers suspended sessions, pre-Phase 7 missing columns, and fail-closed database errors.
- `phase7-catalog.test.ts` covers database mapping, inactive categories, empty catalogs, thrown-client/static fallback, safe routes, inherited renderers, invalid pointers, and exact published/archived-version behavior.
- `phase7-renderer.test.ts` covers the explicit renderer allowlist, legacy renderer preservation, generic database rendering, and version-mismatch failure.
- `phase7-database.test.ts` is a local source/contract check, including the publication-ID and owner-scoping regressions; it is not SQL execution evidence by itself.

The Make smile Phase 7 migration and rollback-only SQL behavior checks are complete. Still required before release: test real admin Auth/Storage, suspended sessions, category/template versioning, payment/entitlement preservation, deletion workflows, and responsive admin browser journeys. Smile Creation needs a separate schema-compatible migration/review before any Phase 7 apply there.

## 7. Manual QA checklist

- [x] Complete all marketplace demos on phone and desktop without an account in automated Chromium coverage.
- [x] Open every initial template's locked three-panel studio and switch desktop/tablet/mobile preview in automated Chromium coverage.
- [ ] Edit, save, recover, undo/redo, restore a version, and preview with a real verified owner/entitlement.
- [ ] Upload, replace, crop, reorder, remove, and delete real image/audio assets through the Storage API.
- [ ] Publish, copy the link, and scan the QR code with a real isolated account and the production canonical URL (local implementation/mock checks exist; live journey remains open).
- [ ] Simulate failed payment, delayed webhook, and duplicate webhook.
- [ ] Simulate expiry and verify immediate editor/share/media lockout.
- [ ] Test manual project deletion and independent account deletion with confirmation.
- [ ] Test keyboard-only, reduced-motion, zoom, and narrow-screen editing flows with a real account.
- [ ] Verify disabled pages and logs do not leak private data.
