# Product Requirements

**Status:** Phase 0 product design remains the requirements baseline. Phase 2 marketplace/demo, Phase 4 editor, Phase 5 payment/lifecycle, and Phase 6 publishing/QR code are implemented locally. The Phase 5 entitlement-window and Phase 6 publishing migrations are unapplied drafts; real external journeys, migration deployment, and production launch remain pending or unauthorized.

**Tagline:** Create a smile. Share a memory.

## 1. Vision

MAKE SMILE is a multi-template interactive website platform for personal occasions. It combines a browsable template catalog, complete anonymous demos, a reusable visual editor, temporary paid editing access, and shareable published websites with QR codes.

The platform should feel personal and celebratory rather than like a generic dashboard. Each published experience should center the creator's memory, names, message, photos, and chosen interactions while retaining a consistent MAKE SMILE identity.

## 2. Users and jobs

### Creator

- Browse templates and try complete demos without registering.
- Create an account only when ready to save or publish.
- Choose a one-time editing plan and pay securely.
- Customize content and media in a visual editor.
- Preview the result, publish a unique website, and share it with a link or QR code.
- Understand exactly when editing access and the published site expire.
- Delete project data manually or delete the account independently.

### Visitor

- Browse all available templates and demos without login or signup.
- Open a shared published website without an account.
- Experience the template's intended interactions on mobile and desktop.
- Understand when a shared site is unavailable because it expired or was deleted.

### Administrator

- Manage template definitions and publication status.
- Review support contexts and payment reconciliation.
- Monitor deletion queues, failures, notifications, and audit events.
- Perform privileged actions only through verified, audited admin access.

## 3. Required template categories

These are the required product categories. Each now has one distinct local template, anonymous demo, and schema-driven locked/editable studio contract. The local Phase 6 publishing flow exists, but its migration and live creator journey are not deployed or verified:

1. Birthday wishes
2. Romantic proposals
3. Valentine's Day
4. Marriage proposals
5. Anniversary
6. Sorry and forgiveness
7. Love letters
8. Friendship
9. Festival wishes
10. Congratulations
11. Invitations
12. Interactive games
13. Special surprises

Each eventual template must have a unique ID, name, category, description, preview image, demo route, template configuration, editable content schema, customization settings, and published status. See `TEMPLATE_ENGINE.md`.

## 4. Core user journeys

### FR-001 — Anonymous discovery

A signed-out visitor can open the catalog, select a template, and experience its complete working demo without authentication. Demo state that does not need persistence may remain in the browser; no account is required.

**Priority:** Must have. **Phase 2 marketplace/demo scope:** implemented locally; final approval pending.

### FR-002 — Creator onboarding

A creator can register or sign in through Supabase Auth, recover access, and reach a personal project dashboard. Authentication must not be required for public demos.

**Priority:** Must have. **Planned phase:** 1–2.

### FR-003 — Template selection and editing purchase

A creator selects a template and one of the approved one-time plans. The server creates a Razorpay order using the database amount, and access is activated only after verified successful payment.

**Priority:** Must have. **Local Phase 5 handlers/RPCs:** implemented; real Razorpay Test/Live verification remains pending.

### FR-004 — Configuration-driven editing

The creator edits a project through the shared schema-driven visual editor. The editor validates content, supports approved media, saves drafts, and uses the same renderer as preview and publishing.

**Priority:** Must have. **Current Phase 4 editor scope:** implemented locally with validation, preview, private drafts, and media controls; real authenticated/entitlement verification remains pending.

### FR-005 — Preview and publish

The creator can preview a private draft locally. The local Phase 6 flow publishes an approved snapshot with a unique high-entropy share URL and QR code; publishing requires an active editing entitlement and a valid project. The migration and live journey remain separate gates.

**Priority:** Must have. **Private preview and local publish/QR implementation:** implemented locally. **Migration deployment and real publish/QR journey:** pending explicit approval and verification.

### FR-006 — Public sharing

Any visitor can open an active published website without an account. The public route checks publication and expiry on the server and never exposes the draft editor or private data.

**Priority:** Must have. **Local Phase 6 public route:** implemented; live Supabase delivery and production indexing remain pending.

### FR-007 — Expiry

At the end of the purchased duration, editing access is revoked, the published website is disabled, the user is notified through the approved notification flow, project data is queued for permanent deletion, uploaded media is deleted by the worker, and an audit event is recorded.

**Priority:** Must have. **Local lifecycle handlers/checks:** implemented; real notification, deletion, and expiry verification remains pending.

### FR-008 — Manual project deletion

A signed-in user can choose **Delete All My Project Data**. The action requires reauthentication and explicit confirmation, immediately disables affected public sites, queues all owned projects for the same audited deletion workflow, and leaves the account intact.

**Priority:** Must have. **Local deletion handler:** implemented with reauthentication; live Storage/Auth deletion verification remains pending.

### FR-009 — Independent account deletion

A user can delete the account separately from project deletion. The flow revokes access, queues owned project/media cleanup, and uses the Supabase Auth Admin API on the server only after owned Storage objects are removed or reassigned.

**Priority:** Must have. **Local account-deletion handler:** implemented; live Auth Admin/Storage cleanup remains pending.

### FR-010 — Administration

Authorized administrators can manage templates and monitor payments, deletion queues, notifications, and audit logs without receiving browser access to service credentials.

**Priority:** Must have for production. **Local admin overview/action handlers:** implemented; live audited administration and operational monitoring remain pending.

## 5. Business model

| Plan ID | Display name | Price | Duration | Access start |
| --- | --- | ---: | ---: | --- |
| `1_day` | 1 Day | ₹299 | 24 hours / 86,400 seconds | Only after verified successful payment |
| `7_days` | 7 Days | ₹499 | 168 hours / 604,800 seconds | Only after verified successful payment |
| `1_month` | 1 Month | ₹999 | 30 days / 2,592,000 seconds | Only after verified successful payment |

- These are **one-time editing plans**, not subscriptions. There is no automatic renewal in the proposed model.
- Amounts are stored as integer INR paise: `29900`, `49900`, and `99900` respectively.
- The duration is calculated from the verified successful payment/entitlement start time using UTC timestamps.
- Access is revoked at expiry even if the cleanup worker has not run yet.
- Refunds, disputes, plan upgrades, and renewals are not included in the initial scope; they require a separate approved policy.

## 6. Functional non-goals for the initial release

Unless explicitly added later, the initial release does not include custom domains, native mobile apps, collaborative editing, multiplayer games, AI-generated message writing, public visitor accounts, or a general CMS for arbitrary user code. These are not silently implied by the reference site's voting, gift-fund, or social features.

Any template interaction that needs persistent votes, gifts, messages, or multi-user state must have a separately specified backend, privacy model, abuse controls, and tests before it is offered as working functionality.

## 7. Non-functional requirements

- **Mobile-first:** usable layouts and touch targets on small screens; no desktop-only editor or demo.
- **Accessibility:** semantic HTML, keyboard operation, visible focus, labels, sufficient contrast, and reduced-motion support.
- **Performance:** small client bundles, optimized images, bounded animation, and no unnecessary serverless work on static catalog pages.
- **Security:** server-verified identity, RLS plus grants, private media, verified payments, raw-body webhook verification, and audited admin actions.
- **Privacy:** collect only necessary data; keep drafts/private media separate from public content; provide real deletion controls.
- **Reliability:** idempotent payments and cleanup, retryable jobs, clear failure states, and no reliance on a single scheduler for access enforcement.
- **SEO:** index public templates and active published sites with accurate metadata; do not index drafts, editor routes, admin routes, or disabled sites.
- **Maintainability:** reusable typed modules, versioned migrations, documented APIs, and no template-specific editor duplication.

## 8. Open product decisions

- Final visual templates, sample content, preview assets, and interaction scope for each category.
- Upload file types, per-file size, per-project file count, and moderation approach.
- Transactional email provider and sender domain.
- Payment reconciliation and audit-log retention periods, subject to owner/legal review.
- Whether any game or social interaction requires persistent backend state.

These decisions do not block the Phase 0 architecture, but they must be resolved before the corresponding implementation is marked complete.
