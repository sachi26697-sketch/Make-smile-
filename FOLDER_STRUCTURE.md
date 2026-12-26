# Folder Structure

This is the **target Phase 1+ repository architecture**, not a complete file manifest. The public application, 13 marketplace demo routes, optional Supabase clients/Auth routes, editor, payment/lifecycle handlers, Phase 6 publishing/QR routes, and unit tests have been added locally. Empty application directories (including `.gitkeep` files) are planned locations, not routes. Labels below identify the original plan with current corrections; the actual source tree and `PROJECT_STATUS.md` are authoritative for implemented versus planned behavior.

```text
make-smile/
├── .env.example                 # Placeholder names only; never commit real .env files
├── .gitignore
├── README.md
├── brain.md
├── PROJECT_STATUS.md
├── CHANGELOG.md
├── TASKS.md
├── DEVELOPMENT_RULES.md
├── PRODUCT_REQUIREMENTS.md
├── TECHNICAL_ARCHITECTURE.md
├── DATABASE_SCHEMA.md
├── UI_UX_GUIDELINES.md
├── DESIGN_SYSTEM.md
├── AUTHENTICATION.md
├── PAYMENT_SYSTEM.md
├── ACCESS_EXPIRY.md
├── AUTO_DELETION.md
├── TEMPLATE_ENGINE.md
├── WEBSITE_EDITOR.md
├── PUBLISHING_SYSTEM.md
├── ADMIN_PANEL.md
├── SECURITY.md
├── SEO.md
├── API_DOCUMENTATION.md
├── TESTING_STRATEGY.md
├── DEPLOYMENT_GUIDE.md
├── ENVIRONMENT_VARIABLES.md
├── FOLDER_STRUCTURE.md
├── package.json                 # Implemented; exact versions pinned
├── tsconfig.json                # Implemented
├── next.config.ts               # Implemented
├── postcss.config.mjs           # Tailwind v4 PostCSS configured; current UI uses global CSS
├── vitest.config.mts            # Implemented Vitest unit-test configuration
├── playwright.config.ts         # Implemented desktop and mobile browser tests
├── vercel.json                  # Planned production Schedules configuration
├── src/
│   ├── app/
│   │   ├── layout.tsx           # Implemented root layout and global providers
│   │   ├── globals.css          # Implemented design tokens and base styles
│   │   ├── experiences.css      # Implemented responsive experience styles
│   │   ├── (public)/
│   │   │   ├── page.tsx         # Implemented original landing page
│   │   │   ├── templates/
│   │   │   │   ├── page.tsx     # Implemented public template catalog
│   │   │   │   └── [slug]/
│   │   │   │       ├── page.tsx # Implemented template details
│   │   │   │       └── demo/page.tsx # Implemented anonymous read-only demo
│   │   │   ├── pricing/page.tsx # Implemented pricing preview
│   │   │   ├── studio/page.tsx   # Implemented locked three-panel editor preview
│   │   │   └── s/[slug]/page.tsx # Planned public published website
│   │   ├── (auth)/
│   │   │   ├── login/page.tsx   # Implemented Auth entry and setup notices
│   │   │   ├── signup/page.tsx  # Implemented Auth entry and setup notices
│   │   │   ├── auth/confirm/route.ts # Implemented PKCE/token exchange; real email unverified
│   │   │   ├── auth/signout/route.ts # Implemented same-origin form sign-out
│   │   │   ├── forgot-password/page.tsx # Implemented recovery UI; email delivery unverified
│   │   │   ├── reset-password/page.tsx # Implemented password-reset UI/handler
│   │   ├── (dashboard)/
│   │   │   ├── layout.tsx       # Implemented protected dashboard shell; real sessions unverified
│   │   │   ├── dashboard/page.tsx # Implemented authenticated project list and private draft creator
│   │   │   ├── dashboard/projects/[projectId]/edit/page.tsx # Implemented owner editor/locked state
│   │   │   ├── dashboard/projects/[projectId]/preview/page.tsx # Implemented owner-only private preview
│   │   │   └── account/page.tsx # Implemented local account/deletion controls; live journey pending
│   │   ├── (admin)/
│   │   │   ├── layout.tsx       # Implemented local server-verified admin shell
│   │   │   └── page.tsx         # Implemented local admin overview
│   │   └── api/
│   │       ├── auth/            # Implemented signup/login/logout/session/recovery/reset handlers
│   │       ├── templates/       # Planned public catalog handlers
│   │       ├── projects/        # Implemented owner project/draft/version/media/publish/QR handlers; live journey pending
│   │       ├── payments/        # Implemented local server order and verification handlers
│   │       ├── webhooks/razorpay/route.ts # Implemented local raw-body webhook handler
│   │       ├── account/         # Implemented local independent account deletion handler
│   │       ├── public/          # Implemented local authorized published-media delivery handler
│   │       ├── cron/            # Implemented local bounded cleanup handler; Vercel schedule pending
│   │       └── admin/           # Implemented local service-verified admin handlers
│   ├── components/
│   │   ├── layout/              # Implemented shared navigation and shells
│   │   ├── ui/                  # Partially implemented design-system primitives
│   │   ├── templates/           # Implemented allowlisted registry, story, game, and demo renderers
│   │   ├── editor/              # Implemented schema-driven studio, draft creator, recovery/history controls
│   │   ├── publishing/          # Implemented local share, QR, dashboard, and publish controls
│   │   └── account/             # Implemented local account/deletion controls
│   ├── lib/
│   │   ├── templates/           # Implemented registry, schemas, and pure marketplace logic
│   │   ├── editor/              # Implemented strict editor model, defaults, sanitization, and payload types
│   │   ├── supabase/browser.ts  # Implemented browser factory; real sessions unverified
│   │   ├── validation/          # Implemented Auth/asset validators with shared runtime boundaries
│   │   └── utils/               # Partially implemented navigation utilities
│   ├── server/
│   │   ├── editor.ts            # Implemented owner/entitlement context, draft validation, and asset authorization
│   │   ├── authz.ts / http.ts   # Implemented ownership, entitlement, origin, and safe HTTP boundaries
│   │   ├── supabase/server.ts   # Implemented user-scoped server factory and verified identity helpers
│   │   ├── supabase/service.ts  # Implemented service-only factory; server routes must authorize explicitly
│   │   ├── rate-limit.ts        # Implemented bounded in-memory request rate limits
│   │   ├── payments/            # Implemented local Razorpay, order, processing, and lifecycle adapters
│   │   ├── publishing.ts        # Implemented local snapshot/publication and owner-overview rules
│   │   ├── public-site.ts       # Implemented local strict public snapshot parsing/projection
│   │   ├── qr.ts                # Implemented local server-only QR generation
│   │   ├── reauthentication.ts  # Implemented local recent-password verification
│   │   └── admin.ts             # Implemented local server-only admin authorization
│   ├── types/
│   │   ├── template.ts          # Planned template/config contracts
│   │   ├── project.ts           # Planned project/editor contracts
│   │   ├── payment.ts           # Planned payment contracts
│   │   └── database.ts          # Planned generated Supabase types
│   └── proxy.ts                 # Implemented Next.js 16 refresh; real sessions unverified
├── supabase/
│   ├── config.toml              # Planned local Supabase configuration
│   ├── migrations/              # Sixteen local Phase 3–6 files; recorded Phase 3/4/5 remote records plus two unapplied drafts
│   ├── functions/
│   │   └── cleanup-expired-projects/ # Planned scheduled worker if Supabase Cron is selected
│   └── tests/                   # Implemented rolled-back Phase 3–6 SQL verification scripts/fixtures
├── tests/
│   ├── unit/                    # Implemented Vitest unit tests
│   ├── integration/             # Planned database/payment/lifecycle integration tests
│   └── e2e/                     # Implemented Playwright critical journeys
├── docs/
│   ├── research/PHASE_0_RESEARCH.md
│   ├── architecture/decision-records.md # Phase 0 ADRs; further diagrams remain planned
│   ├── database/er-diagram.mmd  # Phase 0 ER source
│   ├── security/threat-model.md # Phase 0 threat model
│   ├── ROADMAP.md
│   ├── IMPLEMENTATION_CHECKLIST.md
│   └── RISK_COST_ANALYSIS.md
└── scripts/                     # Planned migration, seed, and operational scripts
```

## Structural rules

- Route groups organize layouts without changing public URLs.
- `src/server` is server-only by convention and must never be imported into a client module graph.
- `src/lib/templates` contains the reusable registry and schema contracts; template renderers live under `src/components/templates`.
- Database migrations and RLS tests live together under `supabase` so schema changes can be reviewed and tested as one unit.
- No route file is created until its behavior, authorization, loading/error states, tests, and documentation are ready.
- Generated Supabase types, build output, local media, test artifacts, and credentials are not manually edited or committed as source.
