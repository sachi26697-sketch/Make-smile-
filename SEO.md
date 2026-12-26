# SEO and Public Dynamic Routes

**Status:** Public landing, marketplace, template detail, anonymous demo, and local Phase 6 published-snapshot routes have metadata/availability handling. `/s/[slug]` is indexable only while active and unexpired; `/share/[slug]` and owner sharing dashboards are `noindex`. Template-detail Open Graph metadata activates when `NEXT_PUBLIC_APP_URL` is configured; demo pages declare `noindex`, `follow`, and a canonical detail link. The production domain is unpublished, and sitemap/robots App Router files remain planned rather than implemented.

## 1. Indexing goals

Search engines should discover published MAKE SMILE templates and active shared experiences, while drafts, editor/account/admin routes, payment endpoints, and disabled sites remain private or unindexed.

| Route | Index? | Reason |
| --- | --- | --- |
| `/` | Yes after launch | Original public catalog landing page |
| `/templates` | Yes | Public published template catalog |
| `/templates/[slug]` | Yes for published templates | Template details and demo entry |
| `/templates/[slug]/demo` | No | Public demo; currently `noindex`, `follow`, with a canonical detail link |
| `/pricing` | Yes | Public plan information |
| `/s/[slug]` | Yes only while active and unexpired | Canonical public shared snapshot |
| `/share/[slug]` | No | Public sharing/QR panel; links to `/s/[slug]` |
| `/dashboard/projects/[projectId]/share` | No | Private owner sharing dashboard |
| `/api/projects/[projectId]/qr` | No | Owner-only PNG/SVG response with noindex/no-store |
| `/studio` | No | Read-only locked studio preview; not a published user site |
| `/dashboard/projects/[projectId]/edit`, `/dashboard/projects/[projectId]/preview` | No | Private editor and draft preview; both declare `noindex` |
| `/login`, `/signup`, `/dashboard`, `/account`, `/admin` | No | Private/auth flows |
| Expired/disabled `/s/[slug]` | No | Return `410` and `noindex` |
| Deleted `/s/[slug]` | No | Return `404` |
| API/webhook/cron/media private responses | No | Non-HTML or authorized responses |

## 2. Metadata

Use Next.js Server Component `metadata` for static routes and `generateMetadata` for dynamic template/share routes. Fetch only the minimum public fields needed for title, description, canonical URL, and social image.

Each indexable page should have:

- A unique, descriptive title and meta description.
- A canonical HTTPS URL based on `NEXT_PUBLIC_APP_URL`.
- Open Graph and Twitter card metadata.
- An appropriate public preview/social image with alt text where supported.
- Correct robots directives; never leak draft content into metadata.

Do not add fake ratings, review counts, or structured-data claims.

## 3. Dynamic routes and rendering

- Use App Router dynamic segments for `/templates/[slug]`, `/s/[slug]`, and `/share/[slug]`.
- Validate slugs and return real not-found states for unknown values. Expired/disabled public snapshots use `410`; deleted/unknown snapshots use `404` when status lookup is configured.
- Expiry-sensitive share pages start as dynamic/`no-store`; caching optimization requires expiry and invalidation tests.
- `generateMetadata` applies the same active/expiry checks as the page so social crawlers do not receive stale active metadata for a disabled site. `/share/[slug]` remains explicitly `noindex`.
- Avoid caching authenticated or user-specific responses.

## 4. Sitemap and robots

Planned App Router files:

- `src/app/sitemap.ts`: include the home, catalog, published template details, pricing, and active published sites only.
- `src/app/robots.ts`: allow public routes, disallow `/dashboard`, `/account`, `/admin`, `/api`, and other private paths, and reference the canonical sitemap.

Remove expired/deleted sites from the sitemap on their next generation and invalidate caches when publication changes. Do not rely on `robots.txt` as a privacy control; private data must be inaccessible regardless of crawler instructions.

## 5. Structured data and sharing

Use conservative `WebSite`, `Organization`, and `ItemList` JSON-LD only where accurate. Published memory pages may use appropriate `WebPage` metadata, but no unsupported event/review markup.

Open Graph images must use public assets or an authorized generated image route. Do not embed private photos in metadata merely to make sharing attractive.

## 6. Vercel and canonical domains

Use a production custom domain or canonical Vercel production domain. Vercel-generated deployment URLs can carry `noindex` behavior; preview URLs are not canonical share links. Configure `NEXT_PUBLIC_APP_URL` and Auth redirect allowlists consistently.

## 7. Performance and accessibility for discovery

- Optimize preview images and limit client JavaScript on catalog pages.
- Preserve semantic HTML and readable metadata.
- Avoid layout shifts from late font/image loading.
- Test mobile indexing/rendering and social-card previews.

## 8. SEO acceptance tests

Local unit/mock checks cover canonical metadata, active/expired rendering, noindex/no-store unavailable responses, and private-field exclusion. They are not production crawler or live Supabase evidence.

- Anonymous crawlers can read public template and active share metadata.
- Unknown, expired, disabled, and deleted routes return correct status and robots directives.
- Draft/editor/admin/API routes are not indexed or exposed.
- Sitemap contains only currently indexable URLs.
- Canonical and QR URLs use the same production origin.
- Social previews do not contain private content or stale expired metadata.
