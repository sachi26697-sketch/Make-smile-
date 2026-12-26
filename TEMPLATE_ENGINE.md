# Template Engine

**Status:** Phase 2 local registry, marketplace, read-only demos, Phase 4 schema-driven editor, and Phase 6 publishing/QR integration are implemented locally. The Phase 6 migration and live user-publishing journey remain unapplied/unverified.

## 1. Goals

One registry, one schema-driven editor contract, and one renderer pipeline support many occasions without creating a separate editor per template. Template-specific code is limited to explicitly approved visual renderers and interaction components.

## 2. Required template definition

Every template record in `src/lib/templates/registry.ts` must contain:

| Field | Purpose |
| --- | --- |
| `id` | Stable unique internal template ID used by the renderer allowlist |
| `slug` | Unique public catalog identifier |
| `name` | Display name |
| `category` | One of the 13 approved product categories |
| `description` / `shortDescription` | Visitor-facing detail and card copy |
| `previewImagePath` / `previewImageAlt` | Optimized thumbnail and meaningful alternative text |
| `previewRoute` / `demoRoute` | Explicit allowlisted anonymous demo routes; both currently match |
| `config` / `configSchema` | Versioned theme/layout/accent configuration and strict runtime validation |
| `contentSchema` | Strict editable content validation; unknown fields are rejected |
| `editableFields` | Shared editor contract with key, label, type, required flag, and maximum length |
| `theme` | Approved theme label, colors, and font direction |
| `customizationSettings` | Allowlisted fonts, colors, and future media types |
| `publishedStatus` | `draft`, `published`, or `archived` for catalog visibility; not user-site publication |
| `version` | Renderer/config version used by the allowlist and future snapshots |
| `featured` / `addedOrder` / `popularityRank` | Curated marketplace ordering, not fake analytics or usage counts |
| `interaction` | Truthful description of the local demo behavior |

The 13 current records cover birthday, romantic proposal, Valentine, marriage proposal, anniversary, forgiveness, love letter, friendship, festival, congratulations, invitation, interactive game, and special surprise categories.

## 3. Configuration contract

The runtime contract is defined in `src/lib/templates/types.ts`:

```ts
type TemplateConfig = {
  theme: string;
  layout: 'card' | 'letter' | 'invitation' | 'story' | 'game' | 'surprise';
  accent: string; // six-digit hex
};
```

A content schema describes supported field types such as short text and multiline text. Rich HTML is not an initial field type. If rich text is added later, it needs a vetted sanitizer and a new security review. Every current `editableFields` key is checked against the sample content in unit tests.

## 4. Renderer pipeline

```text
Local registry record
  -> runtime content/config schema validation
  -> approved renderer lookup by template ID/version
  -> design-token/theme resolution
  -> allowlisted interaction islands
  -> anonymous read-only demo
```

- The registry maps a template ID/version to a trusted renderer in `src/components/templates/template-demo.tsx`. It never evaluates a string from the registry as code.
- User content is passed as data. React text escaping is the default; unsanitized HTML and arbitrary URLs are not allowed.
- Template JSON cannot add scripts, iframes, tracking pixels, external redirects, or arbitrary CSS.
- The preview and published pages call the same renderer with the same validated input shape.
- The Phase 6 publication snapshot stores the template version and content/settings so later template edits do not silently change an existing shared site.

## 5. Marketplace rules

`src/lib/templates/marketplace.ts` contains pure, shared filtering and pagination rules:

- Search matches name, descriptions, category label, and interaction label case-insensitively.
- Category filters cover all 13 categories.
- Sorting supports featured first, recently added (`addedOrder`), popular picks (`popularityRank`), and name A–Z.
- The gallery loads six cards per page with bounded previous/next and direct page controls.
- `featured`, `addedOrder`, and `popularityRank` are local editorial metadata. The UI does not display fake ratings, usage counts, or analytics.

## 6. Demo mode and read-only boundary

A demo uses approved fictional sample configuration and works without authentication. Local demo state supports reveal, tap, paging, shuffle, clipboard, animation, and game interactions when those components are implemented and tested.

The current demos have no editing form and no mutation route. They cannot modify or publish an original template. Persistent votes, gifts, messages, leaderboards, multiplayer state, payments, or publishing are not implied. A button that only pretends to perform one of those actions is not acceptable.

Current interaction types include disclosure, heartbeat, three-act story, album paging, guided apology steps, letter paging, friendship shuffle, diya toggle, confetti launch, invitation copy, local matching game, and ribbon choice.

## 7. Editor integration — implemented locally

The editor reads `content_schema` and renders shared controls for the supported field types. Template-specific customization appears only where the schema explicitly exposes an approved option. The shared editor settings schema adds validated images, sections, effects, audio, and safe button behavior without weakening the public content schemas. The editor saves a draft project; it does not directly mutate a public snapshot.

The editor validates on the client for feedback and again on the server for security, with database payload guards as defense in depth. See `WEBSITE_EDITOR.md`. The locked `/studio` preview is read-only; successful authenticated editing still requires a real owner and verified entitlement.

## 8. Publishing integration — implemented locally; migration/live journey pending

The local Phase 6 publishing flow captures a validated snapshot of:

- Template ID and version.
- Content and customization settings.
- Approved media references.
- Renderer-compatible configuration.

The public share route loads that snapshot and checks active publication and expiry. QR codes encode the resulting canonical URL. See `PUBLISHING_SYSTEM.md`.

## 9. Extension contract

A new template must provide:

1. A unique stable ID and catalog metadata.
2. A versioned content schema, editable-field contract, theme, and sample demo configuration.
3. An allowlisted renderer and any approved interaction components.
4. Mobile, accessibility, reduced-motion, and security tests.
5. Editor contract tests proving that every editable field round-trips through validation and preview; real authenticated round-trip verification remains a separate gate.
6. Documentation of any backend interaction and its privacy/abuse model. Local-only demos must remain explicit about that limitation.

Do not clone an entire editor or route for each new category.

## 10. Engine tests

- Every published template has required metadata and a valid versioned renderer mapping.
- Valid content and configuration round-trip through runtime validation.
- Invalid or unknown fields are rejected.
- Unknown template IDs/versions fail closed without rendering arbitrary code.
- Demos work anonymously, remain read-only, and expose no private project data.
- Marketplace filtering, sorting, and pagination have pure unit tests and browser coverage.
- Every interaction type has mobile and reduced-motion coverage.
- A future template update will not mutate an existing publication snapshot.
- Every editable field has a schema-driven save-validation and server-rendered editor-preview contract test across all 13 initial templates. Real authenticated persistence round-trips remain a separate integration gate.
