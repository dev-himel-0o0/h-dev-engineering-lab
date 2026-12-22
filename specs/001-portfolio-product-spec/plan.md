# Technical Plan: h.dev Engineering Lab Portfolio

**Branch**: `001-portfolio-product-spec`  
**Date**: 2026-12-19  
**Specification**: `/home/himel/Projects/himel-engineering-lab/specs/001-portfolio-product-spec/spec.md`  
**Status**: Plan for owner review (Rev 2)  
**Scope**: Architecture and verification design only. No implementation tasks or application code.  
**Revision**: Rev 2 (2026-12-19)

> This plan was written outside the repository because the session is in Plan mode. No repository files have been modified.

> **Rev 2 note**: Preserves the overall architecture and all four key decisions from Rev 1. Refines Core Web Vitals validation (PSI/CrUX field data when available, documented Lighthouse lab fallback, TBT diagnostic only), environment-aware release-content validation with a fail-closed production release gate, and static-export implementation constraints (build-time responsive images, Vercel-managed security headers, and `generateStaticParams()` detail routes). No scope expansion or new runtime services.

## 1. Summary

Build a static-first, accessible, monochrome editorial portfolio as a single Next.js application:

- One home page containing the hero and anchored sections for About, Experience, Skills, Projects, Engineering Lab, Stories, Video Résumé, and Contact.
- Dedicated statically generated detail pages for featured project case studies and individual published stories.
- Typed local content validated by Zod at build time, with explicit placeholder states and environment-aware validation for local development, preview deployments, and a fail-closed production release gate.
- No database, authentication, CMS, backend service, analytics, tracking, RUM, third-party embeds, or external AI APIs.
- Minimal client JavaScript; semantic HTML, self-hosted assets, and CSS-driven presentation are the default. Responsive images are generated at build time because Next.js default image optimization is unavailable with static export.
- Automated verification through TypeScript, ESLint, Prettier, Vitest, Playwright, axe, and Lighthouse lab checks; production field Core Web Vitals are checked through Google PageSpeed Insights / Chrome UX Report (CrUX) when available, with documented lab measurements as fallback. Manual accessibility and release smoke tests remain required.
- Static deployment on Vercel with GitHub checks, Vercel-configured security response headers, and owner-controlled merges and releases.

## 2. Technical Context

| Item | Decision |
|---|---|
| Language | TypeScript with strict settings |
| Runtime | Node.js and npm; pin a Vercel-supported LTS version at scaffold time |
| Framework | Current stable Next.js App Router with static export |
| UI | React Server Components by default; small client enhancements only |
| Styling | Tailwind CSS with a small CSS custom-property token layer |
| Content | Typed local TypeScript content validated by Zod with structured prose blocks |
| Storage | Version-controlled local files and static assets; no database |
| Testing | Vitest, Playwright, `@axe-core/playwright`, Lighthouse CI; PSI/CrUX field checks for production URLs when available; manual checks |
| Deployment | Vercel static hosting from the exported `out/` directory; response headers configured in Vercel hosting config |
| Project type | Single static web application |
| Target platforms | Modern desktop and mobile browsers; mobile, tablet, laptop, and desktop viewports |
| Performance targets | LCP <= 2.5 s, INP <= 200 ms, CLS <= 0.1 using p75 field data by device from Google PageSpeed Insights / CrUX when sufficient data is available; otherwise documented production-build Lighthouse lab measurements. TBT reported separately as a lab diagnostic only, never as INP or a replacement. No RUM/tracking. |

The current environment provides Node.js `26.14.0` and npm `12.2.3`. Exact Next.js, React, TypeScript, Tailwind, and tooling versions MUST be selected from current official documentation and pinned in `package.json` and the lockfile during scaffolding. No version is assumed from training data.

Static-export constraints: Next.js default image optimization is unavailable with `output: "export"`, so responsive images are generated at build time. Static export also has no request-time Next.js header/middleware layer, so security response headers are configured in Vercel hosting configuration. Project and story detail routes are enumerated with `generateStaticParams()`. Details are in §5.6.

Provisional delivery budgets, to be confirmed against the first production build:

- Home-page first-load JavaScript: <= 140 kB compressed.
- Compiled CSS: <= 30 kB compressed.
- Self-hosted font files used on a page: <= 2 files and <= 180 kB total compressed.
- No third-party runtime scripts or render-blocking remote resources.

### Primary dependencies

Runtime/build:

- Next.js, React, React DOM.
- Tailwind CSS toolchain.
- Zod for content and configuration validation.

Development and verification:

- TypeScript, ESLint, Prettier.
- Vitest.
- Playwright and `@axe-core/playwright`.
- Lighthouse CI for documented lab measurements.
- `sharp` for build-time responsive image derivatives.
- A simple static file server for testing the exported `out/` directory.

No UI component library, icon package, animation library, state library, CSS-in-JS runtime, CMS SDK, analytics SDK, or third-party embed is planned. Icons are local inline SVG; fonts and media are self-hosted.

Google PageSpeed Insights and the Chrome UX Report (CrUX) are external field-data verification sources for production URLs only. They add no site runtime dependency, script, tracking, credentials, analytics, or RUM. No site endpoint, API route, or runtime call to these services is created.

## 3. Constitution Check

| Principle | Plan control | Gate |
|---|---|---|
| I. Evidence Before Claims | Content types require provenance for claims and metrics; unsupported metrics are omitted; EventHive is rejected by validation; precedence and confidentiality are content constraints. | PASS |
| II. Intent Before Implementation | This plan derives from the approved specification and the recorded clarification. Implementation tasks and code are not generated here. | PASS |
| III. Human Ownership and Controlled Autonomy | Owner approval is required for this plan, dependencies, commits, merges, and releases. Agents do not self-approve or auto-deploy. | PASS |
| IV. Small, Reviewable Changes | One static application, one content model, and no unrelated infrastructure. Future work will be split into small tasks after plan approval. | PASS |
| V. Correctness and Maintainability | TypeScript strict mode, Zod validation, no unchecked arbitrary HTML/MDX, limited dependencies, explicit content/render separation. | PASS |
| VI. Accessibility and Responsive Quality | WCAG 2.2 AA is a P0 acceptance condition with automated and manual verification at every viewport. | PASS |
| VII. Performance Is a Product Feature | Static export, server components by default, minimal client JavaScript, self-hosted assets, build-time responsive images, image/font budgets; PSI/CrUX field validation when available with documented lab fallback and separate TBT diagnostic reporting. | PASS |
| VIII. Security and Privacy by Default | No backend, user input, secrets, analytics, tracking, RUM, or third-party embeds; approval flags for phone/location; baseline response headers configured in Vercel hosting. | PASS |
| IX. Automated Verification and Honest Reporting | Supported checks are defined before implementation, including fail-closed release validation; actual results, field-data availability, and known limitations are recorded; no unrun claims. | PASS |
| X. Reproducible Engineering Decisions | Stack rationale and trade-offs are recorded here; exact versions and commands are verified after scaffold and pinned. | PASS |
| XI. No Premature Infrastructure | No database, auth, CMS, server runtime, external AI API, analytics, or RUM. Static export and local content satisfy the approved scope. | PASS |
| XII. Continuous Convergence | The fail-closed production release gate, production smoke test, PSI/CrUX or lab performance evidence, and checklist compare the built site to the specification before release. | PASS |

No constitution violations or exceptions require complexity tracking.

## 4. Key Technical Decisions

### D1. Next.js App Router with static export

**Decision**: Use Next.js App Router with `output: "export"` and pre-render every page at build time.

**Rationale**:

- Matches the provisional stack direction in `PRODUCT.md` and the constitution.
- Delivers static HTML with no request-time server, database, or backend.
- Keeps React/TypeScript component reuse and strong static generation for routes, metadata, sitemap, and 404 handling.
- Provides a portable `out/` artifact and simple Vercel deployment.

**Static-export constraints**: `output: "export"` disables Next.js default on-demand image optimization and provides no request-time server/middleware header layer. This plan therefore uses build-time responsive image derivatives, Vercel-level response headers, and `generateStaticParams()` route enumeration (§5.6).

**Alternatives considered**:

- **Astro**: Excellent minimal-JS default, but departs from the approved provisional React/Next direction and adds a separate ecosystem without enough benefit for this scope.
- **Plain HTML/CSS**: Simple, but manual routing, metadata, validation, and component consistency would increase maintenance.
- **Server-rendered Next.js**: Rejected because the product needs no request-time server.

### D2. Single-page home with dedicated project and story routes

Use the owner-approved information architecture:

- `/` contains the hero and anchored sections in approved order.
- `/projects/[slug]/` renders each featured project case study.
- `/stories/[slug]/` renders each published individual story.
- No separate Projects index or Stories index route is required.
- Archive-only projects appear only as concise archive entries on the home page and do not receive case-study routes.
- Placeholder stories do not receive routes until published.

Detail routes use `generateStaticParams()` to enumerate only eligible, owner-approved slugs at build time, with `dynamicParams = false` (verified against current Next.js documentation at scaffold time) so no runtime fallback rendering can occur. Unknown, unpublished, archive-only, or otherwise ineligible URLs are served the static 404 page by the host. Trailing slashes are normalized for reliable direct navigation and refresh on static hosting.

### D3. Typed local content with Zod; no MDX or CMS

**Decision**: Store all portfolio content as typed local TypeScript modules under `src/content`, validated by strictly typed Zod schemas with structured prose blocks.

**Rationale**:

- Enforces evidence fields, placeholders, metrics, publication states, and EventHive exclusion at build/test time.
- Avoids executing MDX as content, an extra MDX toolchain, or an unapproved CMS/runtime.
- Keeps content editable in version control and separate from presentation components.
- Structured blocks (paragraph, heading, list, quote, figure) cover the required portfolio prose without arbitrary HTML.

**Alternatives considered**:

- **MDX**: Useful for rich prose, but adds compiler configuration, more dependency/runtime surface, and weaker structural validation for the current content set.
- **Headless CMS**: Adds network/runtime infrastructure and credentials contrary to the static scope.
- **JSON only**: Too limited for comments and typed literal authoring; TypeScript modules provide better authoring ergonomics while retaining validation.

If prose complexity later justifies MDX, that is a separate owner-approved change.

### D4. Tailwind CSS plus a small token layer

Use Tailwind for layout and component composition, backed by CSS custom properties for palette, typography, spacing, focus rings, and width tokens. No component library is needed. The design is a single editorial monochrome theme with restrained accent/focus treatment and no theme switcher.

### D5. Self-hosted fonts, images, video, and résumé

- Self-host approved OFL-licensed variable font files in `public/fonts`; subset where supported.
- Download and self-host the approved GitHub avatar or owner-approved higher-resolution photo rather than hot-linking GitHub.
- Static export disables Next.js default image optimization, so do not rely on the built-in `/_next/image` optimizer or runtime image transformations. Use a build-time `sharp` pipeline to generate local responsive AVIF/WebP derivatives plus a supported fallback, width descriptors/srcset, explicit dimensions, and `sizes`; render them through a semantic `<picture>`/`ResponsiveImage` component referencing pre-generated static files.
- Self-host the final video and poster with native HTML5 `<video>`, optional WebVTT captions, and a transcript.
- Store the final résumé PDF as a static local asset.
- Use no third-party embeds, remote image hosts, font CDNs, or tag managers.

### D6. Minimal client JavaScript and progressive enhancement

- Server Components render all content.
- Use native anchors for primary navigation, project links, and story links. This preserves normal page focus behavior on static detail-page loads and avoids unnecessary client router or prefetch overhead.
- Use a small client enhancement for the mobile navigation disclosure (Escape, focus return, link-triggered close) and active-section indication.
- The mobile navigation remains operable as a native `<details>` disclosure without JavaScript.
- The video uses native browser controls and a native `<details>` transcript container; no custom player or autoplay.
- No client state library or global store.

### D7. Environment-aware content validation with a fail-closed production release gate

Validation is layered by environment. Baseline integrity and safety checks always run; placeholder tolerance differs by mode:

| Mode | Environment | Placeholder policy | Enforcement |
|---|---|---|---|
| Local development | Developer machine / local static build | Clearly labelled placeholders are allowed for mandatory final content | Schema and integrity checks always run (EventHive rejection, metric provenance, contact approval flags, safe block types, unique routable slugs); missing final content does not block local development |
| Preview | Pull-request / branch Vercel preview deployment | Clearly labelled placeholders are allowed for owner review; placeholder stories remain non-routable and previews never count as release evidence | Same baseline schema/integrity checks; preview output is explicitly non-production and never auto-promotes |
| Production release | Production release build and deployment | No blocking placeholders, unresolved approvals, or assumptions for mandatory final-release content. Blocking placeholders include required prose/media/document placeholders, included optional gallery placeholders, and placeholder experience/story/video résumé entries. Permitted exceptions are transparent unconfirmed chronology placeholders rendered as unconfirmed or omitted, and internal, non-rendered `About.unresolvedAnecdotes` metadata. | An explicit fail-closed release-validation mode MUST pass against the complete content bundle; any missing/unknown mode or failed check aborts release |

The explicit production release-validation mode MUST fail closed when mandatory final-release content or approvals are missing, including:

- fewer than three eligible, owner-selected featured projects, or any featured project missing a required FR-033 case-study field or permitted link;
- unsupported, incomplete, or unapproved metric evidence, or npm metrics presented as anything other than user-reported peak weekly npm installs without added evidence;
- fewer than two genuine, owner-approved published stories, missing real-experience confirmation, or a routable placeholder story;
- no published final Video Résumé, duration over 120 seconds, missing required coverage metadata, or missing captions/complete transcript;
- required prose/media/document placeholders (including placeholder résumé, profile/featured media, required project/story prose or media, and included optional gallery placeholders), placeholder experience/story/video résumé entries, public rendering of `About.unresolvedAnecdotes` metadata, or any other unresolved mandatory approval;
- public phone, location, or WhatsApp shown without the required confirmation/approval flags;
- EventHive appearing anywhere in public portfolio content;
- referenced static assets missing, or actual asset facts (for example, media presence and video duration) inconsistent with metadata.

Permitted exceptions: unconfirmed chronology placeholders for education and experience dates may remain only when rendered as explicit unconfirmed dates or omitted without inference, and internal `About.unresolvedAnecdotes` metadata may remain only when not rendered publicly. These exceptions do not relax the final résumé, final video résumé, required project/story content, metric evidence, contact-approval, or EventHive requirements.

Fail-closed behavior: the release gate exits non-zero on any failure, rejects unknown mode values, and provides no implicit placeholder bypass; the permitted chronology and internal-metadata exceptions do not bypass any mandatory final-content, evidence, approval, or EventHive check. Development and preview builds may proceed with labelled placeholders after baseline checks pass, but production release is allowed only after the release-validation mode passes, automated checks pass, actual asset facts are verified, and the owner approves deployment.

### D8. Vercel static deployment behind owner approval

Use Vercel connected to GitHub for preview and production deployments of the static export. No serverless functions, edge middleware, databases, or runtime secrets are planned. Because static export has no runtime Next.js header layer, security response headers are configured through Vercel hosting configuration (`vercel.json` headers or equivalent project configuration), not Next.js `headers()` or middleware; verify them on the deployed URLs. Preview URLs support owner review and production release remains owner-controlled.

## 5. Architecture and Routing

### 5.1 Rendering model

- All pages are statically generated during `next build` with `output: "export"`.
- Route pages compose section and detail components from local content.
- No API routes, server actions, form handlers, cookies, sessions, or request-time rendering.
- Dynamic project and story routes are generated only from static parameters returned by `generateStaticParams()`, with `dynamicParams = false`; non-generated paths resolve to the static not-found page from the host.
- HTML is complete without client JavaScript; JavaScript enhances navigation state only.

### 5.2 Public route contract

| Route | Purpose | Generation rule |
|---|---|---|
| `/` | Single home page with hero and anchored sections: `#about`, `#experience`, `#skills`, `#projects`, `#engineering-lab`, `#stories`, `#video-resume`, `#contact` | Always generated |
| `/projects/<slug>/` | Dedicated case-study page for a featured project | Generated at build time via `generateStaticParams()` for eligible featured projects only; `dynamicParams = false`; all other slugs return static 404 |
| `/stories/<slug>/` | Dedicated page for a published individual story | Generated at build time via `generateStaticParams()` for owner-approved published stories only; `dynamicParams = false`; all other slugs return static 404 |
| `/404.html` | Static not-found page for unknown, unpublished, archive-only, or excluded routes | Generated and served by the host for non-generated paths |
| `/sitemap.xml` | Search-engine route list for home and eligible detail pages | Generated from content |
| `/robots.txt` | Crawler rules and sitemap location | Generated |

Reserved/non-existent routes that MUST NOT resolve to content: `/projects/eventhive`, any EventHive slug or archive URL, placeholder story pages, archive-only project case-study pages, and any future unapproved listing route.

### 5.3 Navigation behavior

- Primary navigation links: Home, About, Experience, Skills, Projects, Engineering Lab, Stories, Contact.
- Home returns to the top of `/`.
- Other primary links target their anchored section on `/`; they use normal anchors with a scroll offset for any sticky header.
- Section IDs are stable and referenced from a single navigation configuration module.
- The Video Résumé section is on the home page but not a primary-nav item; add a clearly labelled in-page link from the Stories area to `#video-resume` so the capability is discoverable and satisfies SC-002 without altering primary navigation.
- Active home-page section state is indicated with `aria-current="location"` where appropriate. It is an enhancement; navigation remains usable without it.
- Detail pages provide a clear breadcrumb/back link to `/#projects` or `/#stories`.
- External links use normal anchors in the same tab by default. If a new tab is later approved, include `rel="noopener noreferrer"` and an accessible cue.
- Footer contains compact navigation, selected verified social links, and copyright without duplicating the full page navigation.

### 5.4 Planned source structure

```text
src/
├── app/
│   ├── layout.tsx
│   ├── page.tsx
│   ├── not-found.tsx
│   ├── globals.css
│   ├── projects/[slug]/page.tsx
│   ├── stories/[slug]/page.tsx
│   ├── sitemap.ts
│   └── robots.ts
├── components/
│   ├── layout/
│   │   ├── SiteHeader.tsx
│   │   ├── MobileNavEnhancement.tsx
│   │   ├── SkipLink.tsx
│   │   └── SiteFooter.tsx
│   ├── sections/
│   │   ├── Hero.tsx
│   │   ├── AboutSection.tsx
│   │   ├── ExperienceSection.tsx
│   │   ├── SkillsSection.tsx
│   │   ├── ProjectsSection.tsx
│   │   ├── EngineeringLabSection.tsx
│   │   ├── StoriesSection.tsx
│   │   ├── VideoResumeSection.tsx
│   │   └── ContactSection.tsx
│   ├── projects/
│   │   ├── ProjectCard.tsx
│   │   ├── ProjectCaseStudy.tsx
│   │   └── MetricEvidence.tsx
│   ├── stories/
│   │   ├── StoryCard.tsx
│   │   └── StoryArticle.tsx
│   ├── media/
│   │   ├── ResponsiveImage.tsx
│   │   ├── VideoPlayer.tsx
│   │   └── Placeholder.tsx
│   ├── ui/
│   │   ├── Section.tsx
│   │   ├── ProseBlocks.tsx
│   │   ├── TagList.tsx
│   │   └── ExternalLink.tsx
│   └── seo/
│       └── JsonLd.tsx
├── content/
│   ├── schema.ts
│   ├── site.ts
│   ├── profile.ts
│   ├── about.ts
│   ├── experience.ts
│   ├── education.ts
│   ├── skills.ts
│   ├── lab.ts
│   ├── contact.ts
│   ├── video.ts
│   ├── projects/
│   └── stories/
├── lib/
│   ├── content.ts
│   ├── navigation.ts
│   ├── media.ts
│   ├── seo.ts
│   └── validation.ts
└── styles/
    └── tokens.css

public/
├── fonts/
├── media/
│   ├── images/
│   ├── video/
│   ├── captions/
│   └── resume/
└── (favicon and approved static metadata assets)

scripts/
└── generate-images.*  # build-time sharp derivative pipeline

vercel.json            # Vercel static response headers and safe redirects

tests/
├── unit/
└── e2e/
```

Exact filenames may adapt to the scaffold, but the separation of route files, presentation components, content modules, validation helpers, and static assets is fixed.

### 5.5 Error and empty states

- Unknown routes, unknown project slugs, unpublished stories, placeholder story routes, archive-only project detail requests, and EventHive attempts render the static not-found page.
- Missing final media or content uses the explicit, clearly labelled placeholder component in local development and preview only, and is not presented as evidence. Some placeholder entries (for example, stories) remain non-routable.
- There are no data-fetching loading states because no runtime data source exists.
- Validation failure behavior is mode-specific: schema/integrity failures stop builds in every environment; clearly labelled placeholders are tolerated in local development and preview; the fail-closed production release-validation mode rejects blocking placeholders (required prose/media/document placeholders, included optional gallery placeholders, and placeholder experience/story/video résumé entries), unresolved mandatory content, or missing approval and aborts production release. Permitted exceptions are transparent unconfirmed chronology placeholders rendered as unconfirmed or omitted, and internal non-rendered `About.unresolvedAnecdotes` metadata.

### 5.6 Static-export implementation constraints

- **Image optimization**: Next.js default image optimization is unavailable with `output: "export"` (there is no runtime `/_next/image` optimizer). All responsive derivatives are generated before or during the static build by the local `sharp` pipeline and emitted as static files. A semantic `<picture>`/`ResponsiveImage` component selects among pre-generated AVIF/WebP derivatives and a fallback using `srcset`, `sizes`, and explicit `width`/`height`; the hero LCP image is prioritized/preloaded, while below-fold images lazy-load. No runtime image transformation or external image service is used.
- **Security response headers**: Static export does not support a request-time Next.js `headers()`/middleware layer or `next.config` header rules for exported files. Configure security headers at the Vercel hosting layer (`vercel.json` `headers` or equivalent project configuration) and verify them against deployed preview/production URLs for HTML, hashed assets, `404.html`, `sitemap.xml`, `robots.txt`, and media. This includes `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, frame protection, and a CSP evaluated against the generated static output; HTTPS/HSTS is handled by Vercel. Do not rely on unsupported Next.js header features or add third-party origins.
- **Dynamic project and story routes**: `/projects/[slug]/` and `/stories/[slug]/` are statically generated using `generateStaticParams()` from content selectors that include only eligible featured projects and owner-approved published stories. Set `dynamicParams = false` (confirm exact API behavior in current official documentation at scaffold time) so no on-demand or fallback route is generated. The exported host serves generated trailing-slash files on direct navigation/refresh and `404.html` for every other slug.
- **Content validation mode**: Local, preview, and production release builds use the same schema/integrity baseline, with production release additionally requiring the explicit fail-closed release-validation mode (D7). Build scripts and deployment configuration must pass the mode explicitly; unknown or missing production-release validation fails closed.

## 6. Content and Data Model

All entities live under `src/content`, use strict TypeScript types derived from or validated by Zod, and reject unknown keys. Prose bodies use a constrained block union:

- `paragraph`
- `heading` with stable slug/ID
- `list` (ordered or unordered)
- `quote`
- `figure` referencing an approved media asset or explicit placeholder

No raw HTML or executable MDX is accepted in content.

### Core entities

| Entity | Key fields | Validation rules |
|---|---|---|
| Site configuration | Canonical site URL, default title/description, verified social links, navigation labels/targets | Required non-secret build environment variable for canonical URL; HTTPS URLs validated |
| Profile / hero | Name, designation, concise introduction, approved photo or placeholder, résumé asset or placeholder | Designation and intro required; avatar uses approved local asset; résumé is placeholder until final asset exists |
| About | University-origin journey, practical problem-solving preference, hobbies, ambition, optional personal blocks | Must preserve approved facts; unresolved anecdotes are explicit placeholders |
| Skill categories | Fixed category names, skill names, usage-context label, evidence reference | No percentage values; labels limited to evidence-based contexts such as regularly used, built with, or explored |
| Education entry | Degree, institution, date status and placeholder, optional notes | Never invent GPA, awards, coursework, or dates |
| Experience entries | Organization/engagement, relationship type, role, chronology status/placeholder, public-safe contributions, confidentiality flags | Preserve TechnoNext as employer and Cartup as associated project/engagement; unresolved dates remain placeholders; no confidential details |
| Project | Slug, placement (`featured` or `archive`), name, summary, status; featured projects also include intended users, purpose, stack, problem, contribution, approach, decisions/trade-offs, media, links, challenges, limitations, future plans, and metrics | Featured projects require every FR-033 field at release; archive entries require honest status and available verified links only; EventHive rejected at any level |
| Metric evidence | Exact value/label, source, measurement period, provenance (`user-reported` or `verified`), approval | All evidence fields required to render; unsupported metrics omitted; npm counts remain explicitly user-reported peak weekly installs and never user counts |
| Engineering Lab | Ordered workflow, roles, permission boundaries, gates, review, deployment controls, implemented/planned state | Implemented and planned items are explicitly tagged; no fictional dashboards or telemetry |
| Story | Slug, title, summary, publication state, owner approval, real-experience confirmation, structured body blocks | Published detail page requires approval and real-experience confirmation; placeholder entries are not routable; at least two published at release |
| Video Résumé | State, asset, poster, optional captions, transcript, duration seconds, coverage metadata | Published state requires duration <= 120 seconds and captions or complete transcript; title/designation, journey, learning, and future goals metadata required at release |
| Contact | Email, optional phone, optional location, optional WhatsApp, public-display approval flags | Email always verified; phone/location/WhatsApp render only with explicit approval flags; old contact details absent |
| Media asset | Source/ownership, local path, dimensions, alt text, placeholder state | Local approved assets only; meaningful alt text; placeholder never treated as final evidence |
| Navigation item | Label, target, allowed nav scope | Stable section IDs; Video Résumé excluded from primary nav but linked in-page |

### Content integrity checks

Automated validation MUST check:

- EventHive is rejected case-insensitively in slugs, titles, summaries, archive entries, related links, and any other public content field.
- Unsupported metrics cannot render; all metric fields are mandatory for inclusion.
- Phone and location cannot render unless approval flags are true.
- Required featured-project fields and permitted links are valid.
- No arbitrary HTML or unknown block types exist.
- Baseline schema/integrity checks run in every environment; the explicit fail-closed production release-validation mode evaluates required counts, publication approvals, final-content completeness, blocking-placeholder absence (excluding permitted transparent unconfirmed chronology placeholders and internal non-rendered `About.unresolvedAnecdotes` metadata), actual asset facts, and mandatory approval flags.
- Local development and preview builds may contain clearly labelled placeholders, but placeholder stories remain non-routable and placeholder content never satisfies release requirements.
- No placeholder story is routable in any environment; placeholder media/content is explicitly labelled development/preview material and never presented as final evidence. Production release rejects required prose/media/document placeholders, included optional gallery placeholders, placeholder experience/story/video résumé entries, and public rendering of `About.unresolvedAnecdotes` metadata; unconfirmed chronology placeholders are rendered explicitly or omitted, and `About.unresolvedAnecdotes` metadata remains internal and non-rendered.
- Project and story slugs are unique, URL-safe, and deterministic.
- Sitemap input excludes unpublished and archive-only items.

Human content review remains required for factual authenticity, owner approval, wording, and verifying that story/video content reflects real experience. Automated checks cannot prove truthfulness.

## 7. Styling, Responsiveness, and Motion

- **Visual system**: Black, white, and neutral grays; strong editorial typography; generous whitespace; hairline borders; no gradients or decorative effects without purpose.
- **Typography**: Self-hosted variable fonts: an editorial serif for display headings, a neutral sans for body/UI, and a monospace for technical labels, verified for licenses and Latin subsets. Use a modular type scale with fluid sizing and readable line lengths.
- **Tokens**: Color, type, spacing, radius, border, shadow (minimal/none), focus ring, container width, and header offset are defined once in CSS custom properties and consumed by Tailwind.
- **Contrast**: Text/background token combinations are chosen and measured to meet 4.5:1 normal and 3:1 large-text contrast; interactive states and focus rings are also verified.
- **Responsive layout**: Mobile-first CSS grid/flex layouts. Test at 320 CSS px reflow width and 200% text zoom. No horizontal scrolling at mobile, tablet, laptop, or desktop widths. Long strings and links wrap safely.
- **Touch**: Interactive targets at least 24x24 CSS pixels, preferably 44x44 for navigation and controls.
- **Motion**: CSS-only transitions for menu/disclosure feedback and hover/focus states, approximately 150-250 ms, never delaying content. Smooth anchor scrolling applies only inside `prefers-reduced-motion: no-preference`. No parallax, carousels, auto-playing sequences, or scroll-jacking.
- **Detail-page typography**: Readable measure, clear hierarchy, captioned figures, visible metadata labels, and print-safe styling for long case studies and stories.

## 8. Accessibility Implementation

Accessibility is P0 and release-blocking.

- Semantic landmarks: skip link, header/navigation, main, named sections, footer.
- One h1 per page and ordered section headings. Section anchors use stable IDs without empty heading elements.
- Primary nav uses real anchors; current section is marked with `aria-current="location"` when active.
- Mobile menu uses native `<details>`/`<summary>` with accessible naming and visible state; enhancement handles Escape, focus return, and closing after navigation.
- Visible `:focus-visible` styles with high contrast and sufficient offset; focus order follows visual order.
- All essential content and navigation work without animation and without JavaScript except optional active-state enhancement.
- Images have content-supplied alternative text; decorative images use empty alt. Placeholder labels are text, not image-only.
- Video has native controls, no autoplay, a poster, and at least one of mandatory captions or a complete transcript; keyboard and assistive-technology operation verified.
- No color-only meaning; links are visually identifiable; error/placeholder states are explicitly named.
- Reduced-motion preference disables smooth scrolling and non-essential transitions.
- Automated axe checks cover WCAG 2.2 AA rules; manual keyboard, zoom, reduced-motion, contrast, and screen-reader spot checks cover what automation cannot.

## 9. SEO and Metadata

- Next.js Metadata API in root layout and detail-page `generateMetadata`.
- Required canonical site URL from a build environment variable; preview builds use their preview URL or explicit environment value. No guessed production domain.
- Unique title and description per page; root title template; canonical URLs consistent with trailing-slash policy.
- Open Graph/Twitter metadata with a typographic monochrome share image generated from approved identity text, not fabricated project screenshots.
- JSON-LD `Person`/profile data limited to verified or owner-approved facts and verified social links; omit unapproved phone/location and never add ratings, user counts, or unverified metrics.
- Static `sitemap.xml` and `robots.txt` include only the home page and eligible featured-project/story routes.
- `lang="en"`, semantic headings, descriptive link text, favicon/app icons, and `theme-color` aligned to the palette.
- No keyword stuffing, invented claims, or hidden text.

## 10. Performance Strategy

- Fully static output; no server compute, database, runtime API calls, or third-party scripts.
- React Server Components for all static UI; client bundles limited to the navigation enhancement.
- Self-hosted fonts with only needed weights/subsets and controlled preload of the primary text face.
- Build-time responsive image derivatives generated by `sharp` and rendered through a semantic `<picture>` component with AVIF/WebP, a supported fallback, `srcset`, `sizes`, explicit `width`/`height`, and lazy loading below the fold. Do not depend on Next.js default image optimization, which is unavailable with static export. Preload/prioritize only the actual hero LCP image; never lazy-load the LCP image.
- Stable media aspect ratios and reserved layout space prevent CLS.
- Video loads only metadata/poster by default with `preload="none"` or `"metadata"`; no autoplay. Transcript is plain content.
- CSS handles transitions; no animation or icon runtime libraries.
- Hashed static assets receive immutable caching through Vercel defaults; HTML and metadata use normal revalidation/static caching; security headers are applied by Vercel configuration.
- Verify production build output for JS/CSS/font/image sizes. Run Lighthouse CI against the exported production build on representative mobile and desktop viewports and record LCP, CLS, TBT, payload totals, and limitations. TBT is a lab diagnostic reported separately; do not describe it as an INP measurement or a replacement for INP.
- **Core Web Vitals validation**: When sufficient field data is available, check the production URL with Google PageSpeed Insights and the Chrome UX Report (CrUX) by device and compare 75th-percentile field values against LCP <= 2.5 s, INP <= 200 ms, and CLS <= 0.1. This is external observation only: do not install analytics, tracking, RUM, third-party scripts, or API credentials into the site. If PSI/CrUX field data is unavailable (for example, insufficient CrUX traffic for a new or low-traffic URL), record that fact and use documented production-build Lighthouse lab measurements for LCP and CLS with TBT as a separate diagnostic; explicitly mark field INP as unverified rather than claiming the INP target passed. Record all results, dates, device classes, and limitations honestly.

## 11. Testing and Quality Assurance

### Static and unit verification

- TypeScript strict type checking.
- ESLint and Prettier checks using project scripts once the scaffold defines them.
- Content schema/integrity validation during build/check in every environment.
- Mode-aware validation tests: local development and preview builds allow clearly labelled placeholders while enforcing baseline integrity; production release-validation mode fails closed for missing final project/story/video/résumé content, unsupported metrics, unresolved approvals, EventHive, missing asset facts, and unknown/missing mode values.
- Vitest unit tests for content validation, environment/mode resolution, slug/route derivation, metric rules, placeholder states, phone/location/WhatsApp approval flags, EventHive rejection, and fail-closed release gates.
- Avoid brittle snapshots; test rules and rendered semantics instead.

### Browser and accessibility verification

Playwright runs against the exported static production build served locally:

- Every primary nav anchor, Home-to-top behavior, and active-section state where applicable.
- Mobile menu open/close, Escape, focus return, and keyboard link use.
- Skip link and visible focus traversal.
- Confirm project and story routes exist only for slugs returned by `generateStaticParams()`; direct navigation and refresh work on every generated featured-project case-study page and published story page.
- Unknown, unpublished, archive-only, placeholder-story, and EventHive detail URLs return the static not-found page; no runtime route is generated.
- EventHive absent from all HTML, links, sitemap, and archive content.
- Placeholder labels are explicit during local development and preview; the release-mode output contains no placeholders where final content is mandatory.
- Responsive images render pre-generated static derivatives with valid `srcset`/`sizes` and explicit dimensions; no request is made to a Next.js image optimizer endpoint.
- Contact, résumé, social, repository, and live-project link attributes; no old contact details.
- Video controls, captions/transcript presence, and no autoplay.
- Responsive viewports: at least 320, 375, 768, 1024, and 1440 CSS px with no horizontal overflow.
- Reduced-motion behavior.
- Heading hierarchy, landmarks, accessible names, image alternative text, and 24x24 pointer-target checks.
- Axe scans under WCAG 2.2 AA rule tags on home, a project case study, a story page, and not-found.

CI uses Chromium for every change; Firefox and WebKit run for release readiness or scheduled checks. Manual keyboard, zoom/text-spacing, contrast measurement, reduced-motion, and screen-reader smoke checks are recorded before release.

### Content, link, and release verification

- Validate every public claim against `CONTENT-INVENTORY.md`, `OPEN-QUESTIONS.md`, or recorded owner confirmation.
- Manually verify every external link, social link, live project link, repository link, contact action, and résumé download from the production deployment.
- Owner confirms final featured-project selection, story authenticity/approval, video content, résumé, and any phone/location display.
- Production smoke test covers the live URL, direct project/story refresh, navigation, media, contact actions, and failure states.
- During release verification, run PSI/CrUX checks for the production URL and record field data by device when available; otherwise record documented Lighthouse CI lab measurements. Report TBT separately as a diagnostic and never present lab results as field INP.
- Verify the configured Vercel security response headers on deployed preview/production URLs and the static not-found route.
- Any skipped or failed check is reported accurately; no release claim is made without actual evidence.

## 12. Security, Privacy, and Maintainability

- Static export removes server, session, database, injection, and authentication attack surfaces.
- No secrets or private environment values are committed or exposed. The canonical site URL is public configuration.
- No third-party scripts, remote fonts, analytics, tracking pixels, RUM, iframes, or external AI calls. Google PageSpeed Insights/CrUX checks are external release-verification observations only and add no site script, network dependency, tracking, or RUM.
- Self-hosted images, video, and résumé prevent hot-linking and unexpected third-party requests.
- Content is trusted local data compiled at build; no raw HTML/MDX execution or untrusted content rendering.
- Public contact display follows explicit approval flags; confidential employer/client information and old contact details remain excluded.
- Because static export has no runtime Next.js header/middleware layer, configure security response headers through Vercel hosting configuration (`vercel.json` headers or equivalent project settings), not via Next.js `headers()` or middleware. Headers include HTTPS/HSTS handled by the platform, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, frame protection, and a CSP evaluated against the generated static build. Do not add third-party origins; verify required Next.js script/style allowances from current official documentation and avoid unnecessary `unsafe-inline` where a supported hash/static-export mechanism exists.
- Dependency set is intentionally small and pinned in the lockfile. Use `npm ci` in CI/deploy; dependency upgrades require review and owner approval before introduction.
- Components stay focused and content-driven; shared helpers are limited to validation, routing, metadata, and media. Avoid premature abstractions.

## 13. Deployment Architecture

- Vercel project connected to the repository; static framework preset for Next.js export.
- Build on a pinned, Vercel-supported Node LTS version after confirming platform support and official docs.
- Branch/PR preview deployments allow clearly labelled placeholders for owner review, enforce baseline validation, and are explicitly non-production; previews never auto-promote.
- Production release build requires the explicit fail-closed release-validation mode (D7) over the complete content bundle; missing or unknown mode, blocking placeholders (required prose/media/document placeholders, included optional gallery placeholders, and placeholder experience/story/video résumé entries), missing mandatory final content/approvals, or failed integrity checks abort the release build/deployment. Permitted exceptions are transparent unconfirmed chronology placeholders rendered as unconfirmed or omitted, and internal non-rendered `About.unresolvedAnecdotes` metadata.
- Build environment: canonical public site URL for production and an explicit preview URL policy; public canonical URL is not a secret; no runtime secrets or services.
- Output: static `out/` directory with pre-generated responsive image derivatives, `404.html`, hashed assets, sitemap, robots, media, and fonts.
- Project/story detail routes are generated via `generateStaticParams()` with `dynamicParams = false`; direct refresh relies on trailing-slash static files and Vercel static routing, and non-generated URLs return `404.html`. Verify at the live URL.
- Security response headers are configured through Vercel hosting configuration (`vercel.json` headers or equivalent project config), not unsupported Next.js header features; verify them on deployed preview/production URLs. `vercel.json` may also define safe redirects; no edge middleware or serverless functions.
- Rollback uses Vercel's prior deployment; no database or persistent application state to restore.
- Production promotion remains blocked until fail-closed release validation passes, automated checks pass, manual accessibility/link/smoke checks and performance evidence (PSI/CrUX field data when available, otherwise documented Lighthouse lab measurements with TBT as a separate diagnostic) are documented, and the owner approves deployment.

## 14. Risks and Open Dependencies

- Exact framework/tool versions and package scripts do not exist yet; verify current official documentation at scaffold time and pin them. Do not assume commands or APIs from memory.
- Final content is still open per `OPEN-QUESTIONS.md`: career/education dates, metrics evidence, selected featured projects, final stories, final video, résumé, and phone/location display approval. Clearly labelled development/preview placeholders and the fail-closed production release-validation gate contain this risk without fabricating content.
- Google PSI/CrUX field data may be unavailable for a new or low-traffic production URL, and no analytics/RUM is installed by design. In that case record the absence, use documented production-build Lighthouse lab measurements, report TBT separately as a diagnostic, and mark field INP unverified rather than claiming it passed.
- Static-export constraints are explicit (build-time images, Vercel-configured headers, `generateStaticParams()` routes); confirm exact current Next.js/Vercel configuration behavior and API details against official documentation at scaffold time.
- External-link verification may encounter rate limits or anti-bot responses; manual browser confirmation remains required and failures must be reported honestly.
- A strict static-export CSP configured in Vercel may require build-specific handling for Next.js inline bootstrap scripts; verify against current official docs and document any residual compatibility allowance.
- Manual accessibility screen-reader testing depends on available browser/AT combinations; report what was actually tested and any unverified combination.

## 15. Owner Approval Points

Rev 2 preserves the overall architecture and all four key decisions. Before implementation, the owner should approve or adjust:

1. Next.js App Router static export on Vercel with build-time responsive images, Vercel-configured security headers, static-parameter project/story routes, the pinned dependency policy, and performance budgets.
2. Typed local TypeScript content plus Zod and structured prose blocks, with no MDX or CMS for the initial release.
3. Single-page native-anchor navigation with dedicated static project and story pages, minimal client JavaScript, and self-hosted media.
4. Environment-aware content validation (local, preview, production) with an explicit fail-closed production release gate, plus Core Web Vitals verification through PSI/CrUX when field data is available and documented Lighthouse lab fallback with TBT reported separately as a diagnostic.

Approval of this plan does not approve commits, pushes, deployment, or implementation; those remain later owner-controlled stages.
