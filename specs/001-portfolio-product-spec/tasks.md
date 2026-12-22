# Tasks: h.dev Engineering Lab Portfolio

**Input**: Design documents from `/home/himel/Projects/himel-engineering-lab/specs/001-portfolio-product-spec/`

**Prerequisites**: `specs/001-portfolio-product-spec/plan.md` (approved Rev 2), `specs/001-portfolio-product-spec/spec.md`, `.specify/memory/constitution.md` (v1.0.0), `AGENTS.md`

**Optional design docs present**: None. `research.md`, `data-model.md`, `contracts/`, and `quickstart.md` are not present; entity and validation requirements are derived from the approved plan, specification, constitution, `REQUIREMENTS.md`, `CONTENT-INVENTORY.md`, and `OPEN-QUESTIONS.md`.

**Tests**: Included because the approved specification, plan, `REQUIREMENTS.md` (`QA-001`, `QA-002`, `PERF-001`, `A11Y-001`), and constitution require automated and manual verification.

**Organization**: Tasks are grouped by implementation phase and user story so each story can be implemented and verified independently. P0 accessibility gates apply from Phase 1 onward; P2/P3 story priorities affect sequencing only and do not make mandatory `REQUIREMENTS.md` capabilities optional.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel with the other `[P]` tasks in the same dependency batch once preceding non-`[P]` tasks are complete; different files and no dependency among the parallel tasks. Shared-file edits (including `src/app/page.tsx`, `package.json`, `src/lib/seo.ts`, and verification records) are sequential single-writer tasks.
- **[Story]**: Maps the task to `spec.md` user story `US1`-`US7`; omitted for Setup, Foundational, and Polish phases.
- Every task includes explicit file paths and a verifiable outcome.

## Path Conventions

- Single static web application at repository root: `src/` for application code, `public/` for static assets, `scripts/` for build/validation tooling, `tests/unit/` and `tests/e2e/` for tests, `docs/engineering/` for verification records, and `vercel.json` at repository root.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Initialize the approved static-first Next.js application and development/verification toolchain.

- [X] T001 Initialize the Next.js App Router TypeScript project using current official documentation, pinning exact approved dependencies in `package.json` and `package-lock.json`; configure `output: "export"`, strict TypeScript, trailing-slash policy, and static export settings in `next.config.*` and `tsconfig.json`.
- [X] T002 [P] Configure Tailwind CSS and create the base CSS token/global stylesheet files in `tailwind.config.*`, `postcss.config.*`, `src/app/globals.css`, and `src/styles/tokens.css`.
- [X] T003 [P] Configure ESLint and Prettier with repository-appropriate rules and ignore files in `eslint.config.*`, `.prettierrc*`, and `.prettierignore`; do not add unapproved dependencies.
- [X] T004 [P] Configure Vitest, Playwright, `@axe-core/playwright`, and a local static file server for exported `out/` verification in `vitest.config.*`, `playwright.config.*`, `tests/unit/`, and `tests/e2e/`.
- [X] T005 [P] Configure Lighthouse CI and initial payload-budget settings in `lighthouserc.*` for mobile and desktop production-build lab checks.
- [X] T006 Create static asset directories and prepare the approved build-time `sharp` image dependency/configuration in `public/fonts/`, `public/media/images/`, `public/media/video/`, `public/media/captions/`, `public/media/resume/`, and `package.json`; do not implement the image pipeline or generate derivatives here. Keep `package.json` edits sequential with T001.
- [X] T007 [P] Configure Vercel static preview deployment policy and security headers: preview deployments may use development placeholders with baseline validation, previews must never auto-promote to production, and `vercel.json` provides security headers and safe redirects; keep `.gitignore` aligned and do not add serverless functions, edge middleware, or unsupported Next.js header features.
- [X] T008 Configure GitHub Actions CI in `.github/workflows/ci.yml` for install, typecheck, lint, format, unit tests, static build, Playwright Chromium checks, and axe checks; add Firefox/WebKit release checks after the approved test scripts exist in `package.json`.
- [X] T009 Create the planned App Router, component, content, library, style, and test directory structure with minimal shell files in `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/not-found.tsx`, `src/components/`, `src/content/`, `src/lib/`, `src/styles/`, and `tests/`.

**Checkpoint**: The application scaffold, toolchain, CI baseline, and static-export configuration are ready for foundational work.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Build the shared content schema, integrity validation, design system, routing/SEO utilities, and accessible shell required by every user story.

**Critical**: No user story implementation begins until this phase is complete.

- [X] T010 Create strict Zod schemas and TypeScript types for all core entities, the constrained prose block union, metric evidence, media assets, placeholders, and validation modes in `src/content/schema.ts`; reject unknown keys and raw HTML/MDX.
- [X] T011 [P] Implement shared integrity helpers in `src/lib/validation.ts` for case-insensitive EventHive rejection, required metric source/label/period, npm user-reported label enforcement, contact approval flags, placeholder detection, unique URL-safe slugs, and featured-project required fields; add focused unit tests for these helpers in `tests/unit/validation.test.ts`.
- [X] T012 [P] Implement content selectors, stable section IDs/navigation configuration, route eligibility, and sitemap input derivation in `src/lib/content.ts` and `src/lib/navigation.ts`, with focused unit tests in `tests/unit/content.test.ts` and `tests/unit/navigation.test.ts`.
- [X] T013 Implement the explicit content-validation CLI and package scripts in `scripts/validate-content.*` and `package.json` with local-development, preview, and fail-closed production-release modes; validate each authored content module against its corresponding exported T010 schema, establish that the complete authored content bundle is schema-valid without inventing an aggregate bundle schema, run global EventHive exclusion against the assembled bundle, run context-aware placeholder classification against the complete bundle, use `rootPath: []` for the bundle and `rootPath: ["about"]` when validating About independently, and fail closed on blocking issues; unknown or missing release mode must exit non-zero. Ensure the applicable content-validation command completes successfully in the explicit requested mode before Next.js static generation consumes authored content through `generateStaticParams()` or sitemap generation. Any validation failure must prevent route output from being generated. Expose a pure, uncached in-memory gate for future static-generation consumers that revalidates current imported content on every invocation; keep the CLI and build/dev wrappers authoritative for filesystem module discovery and completeness, document the in-memory import-completeness limitation, and leave future route/sitemap/content implementation to the tasks that own them. Module-contract and completeness clarification: each of the ten top-level modules (`site.ts`, `media.ts`, `profile.ts`, `contact.ts`, `about.ts`, `skills.ts`, `education.ts`, `experience.ts`, `lab.ts`, `video.ts`) default-exports its authored value, with `media.ts` default-exporting an array whose entries are each validated individually by `MediaAssetSchema` without sparse holes; every `src/content/projects/**/*.ts` and `src/content/stories/**/*.ts` file default-exports exactly one project or story entity; discovery is deterministic and fails closed on symbolic links, unknown TypeScript modules, and unsupported source-like files; production-release requires all ten top-level modules, at least three eligible featured projects, at least two eligible published stories, and one published schema-valid Video Résumé within the existing 120-second limit; the shared pure in-memory validation API returns a runtime-branded validated bundle only on final success, validation must complete before `next dev` and `next build` (the dev wrapper always validates `local-development`, forwards ordinary Next.js arguments, and rejects `--mode`/`--mode=<value>`), and future static-generation consumers T018, T042, T043, T079, T080, and T093 must use the in-memory gate and fail closed. Final clarification: all ten top-level modules default-export their authored values at their approved paths, every project and story file default-exports one entity, and `media.ts` validates each array entry individually with `MediaAssetSchema` while rejecting sparse positions; discovery is deterministic and fails closed on symbolic links (including a symlinked content root), unknown TypeScript modules, and unsupported source-like files; the shared pure in-memory validation API returns a runtime-branded bundle only on final success, requires unique module source identities, exact top-level kind/source correspondence, and repository-relative `.ts` project/story source paths confined to their approved collection directories (nested paths allowed; absolute paths, backslashes, and traversal segments rejected) while preserving source provenance mapping; production-release requires all ten top-level modules, at least three eligible featured projects, at least two published owner-approved real-experience-confirmed stories, and one published schema-valid Video Résumé within the existing 120-second limit; validation must complete before `next dev` and `next build`, and future static-generation consumers T018, T042, T043, T079, T080, and T093 must use the in-memory gate and fail closed.
- [X] T014 Build the global accessible application shell with skip link and homepage `#main-content` destination, header and primary navigation, native mobile `<details>` disclosure, main landmark integration, and footer in `src/app/layout.tsx`, `src/app/page.tsx`, `src/components/layout/SkipLink.tsx`, `SiteHeader.tsx`, `MobileNavEnhancement.tsx`, and `SiteFooter.tsx`; actual homepage section elements and their stable IDs belong to T028.
- [ ] T015 [P] Build shared UI primitives for sectioning, structured prose rendering, tags, and external links in `src/components/ui/Section.tsx`, `ProseBlocks.tsx`, `TagList.tsx`, and `ExternalLink.tsx`.
- [ ] T016 [P] Implement the build-time `sharp` responsive-image derivative pipeline and explicit placeholder/rendering components in `scripts/generate-images.*`, `src/components/media/ResponsiveImage.tsx`, `src/components/media/Placeholder.tsx`, and `src/lib/media.ts`; render pre-generated AVIF/WebP/fallback files with `srcset`, `sizes`, and dimensions without runtime `/_next/image` optimization. Do not create or edit the content media manifest owned by T021.
- [ ] T017 [P] Build the native VideoPlayer and transcript disclosure primitives in `src/components/media/VideoPlayer.tsx`; no autoplay, custom player runtime, or third-party embed.
- [ ] T018 [P] Build metadata, canonical URL, JSON-LD, sitemap, and robots utilities in `src/lib/seo.ts`, `src/components/seo/JsonLd.tsx`, `src/app/sitemap.ts`, and `src/app/robots.ts`; only eligible routes may be emitted.
- [ ] T019 Build the static not-found page and verify non-generated route fallback behavior in `src/app/not-found.tsx` and exported `out/404.html`; add `id="main-content"` and `tabIndex={-1}` (or equivalent attributes) to the not-found page's existing main landmark so the global skip link works on the static 404 page.
- [ ] T020 Finalize monochrome design tokens and global styles for palette, typography, spacing, hairlines, focus visibility, reduced motion, and header offset in `src/styles/tokens.css` and `src/app/globals.css`; record contrast token pairs for verification.
- [ ] T021 Create site configuration and the initial media manifest placeholders with no invented facts in `src/content/site.ts` and `src/content/media.ts`; T021 starts the strict single-writer `src/content/media.ts` sequence T021 → T033 → T038 → T052, and these tasks must never execute concurrently. Keep the canonical site URL configurable through the approved non-secret build environment variable.
- [ ] T022 [P] Add broader integrated content-validation tests in `tests/unit/content-validation.test.ts` covering schema/helper interaction, mode handling, EventHive rejection, metric rules, npm labeling, contact approval flags, placeholders, and unique slugs; do not duplicate every focused T011 helper unit test from `tests/unit/validation.test.ts`.
- [ ] T023 [P] Add baseline Playwright smoke and axe checks for the shell and static not-found page in `tests/e2e/smoke.spec.ts`, covering skip-link keyboard activation and focus visibility, native mobile disclosure operation, keyboard focus remaining visible when the mobile disclosure is expanded, no underlying page content receiving obscured keyboard focus, and shell and static not-found page accessibility.
- [ ] T024 Run the first static export build and verify `out/404.html`, sitemap/robots generation, shell rendering, and validation-mode behavior; record actual results and any scaffold-time API verification in `docs/engineering/VERIFICATION-RECORD.md`.

**Checkpoint**: Foundation is complete and every user story can begin independently at component/content level.

---

## Phase 3: User Story 1 - Evaluate professional identity and contact (Priority: P1)

**Goal**: A recruiter or hiring manager can identify Himel's role, navigate primary areas, use the résumé/social/contact actions, and understand the footer without searching the site.

**Independent Test**: Open the home page on desktop and mobile; confirm the hero designation/introduction, primary anchor navigation, active state, résumé action, verified email/social links, approved phone handling, and footer. Activate each destination and confirm correct behavior.

### Implementation for User Story 1

- [ ] T025 [US1] Create profile, site, and contact content from verified inventory facts in `src/content/profile.ts`, `src/content/site.ts`, and `src/content/contact.ts`; keep résumé, portrait crop, phone, location, and WhatsApp as labelled placeholders/flags until owner approval.
- [ ] T026 [P] [US1] Build the hero component with **Full-Stack Software Engineer** designation, concise introduction, approved photo or placeholder, résumé action, and verified social links in `src/components/sections/Hero.tsx`.
- [ ] T027 [P] [US1] Build the contact section with email, conditional approved phone/location/WhatsApp rendering, and verified social links in `src/components/sections/ContactSection.tsx`.
- [ ] T028 [US1] Assemble the home page hero, header/navigation, contact section, footer, actual homepage section elements, and stable anchor IDs using `SECTION_IDS` for every primary navigation destination (Home, About, Experience, Skills, Projects, Engineering Lab, Stories, Contact) in `src/app/page.tsx`; for each primary destination not yet implemented, render a clearly labelled placeholder section with the final stable anchor ID and no false claims. Home returns to page top, each primary destination reaches its anchor, and later story tasks replace placeholders without changing anchor IDs.
- [ ] T029 [US1] Implement active-section indication with `aria-current="location"` and mobile navigation enhancement behavior (Escape-key closing, focus return, closing after link navigation) in `src/components/layout/MobileNavEnhancement.tsx`, `src/components/layout/SiteHeader.tsx`, and `src/lib/navigation.ts`. Ensure an expanded fixed mobile navigation panel does not leave keyboard focus on underlying page content obscured by the panel by closing the disclosure when focus leaves it with appropriate focus handling or by rendering the expanded navigation in normal document flow so focused content is not obscured; do not introduce an inappropriate modal-style focus trap.
- [ ] T030 [P] [US1] Add unit tests for profile content, résumé state, approved contact rendering, navigation anchor targets, and footer links in `tests/unit/profile.test.ts`, `tests/unit/contact.test.ts`, and `tests/unit/navigation.test.ts`.
- [ ] T031 [P] [US1] Add Playwright tests for hero content, every primary anchor, Home-to-top, active state where applicable, mobile disclosure behavior, footer, and contact actions in `tests/e2e/us1-identity.spec.ts`.
- [ ] T032 [US1] Add home/profile metadata, canonical URL, Open Graph/Twitter basics, and verified `Person` JSON-LD in `src/app/layout.tsx`, `src/lib/seo.ts`, and `src/components/seo/JsonLd.tsx`; do not include unapproved phone/location or unverified claims.
- [ ] T033 [US1] Owner-dependent: replace the portrait placeholder with the approved GitHub avatar-derived or owner-supplied higher-resolution asset, crop/treatment, dimensions, and meaningful alt text in `public/media/images/`, `src/content/profile.ts`, and `src/content/media.ts`; update `src/content/media.ts` only after T021 and before T038 in the serialized T021 → T033 → T038 → T052 single-writer chain — requires owner-provided/approved final profile media.
- [ ] T034 [US1] Owner-dependent: replace the résumé placeholder with the approved final résumé PDF and working one-action destination in `public/media/resume/` and `src/content/profile.ts` — requires owner-supplied final résumé PDF and copy approval.
- [ ] T035 [US1] Owner-dependent: apply approved public-display decisions for phone, location, and WhatsApp in `src/content/contact.ts` — requires explicit owner approval/confirmation; leave unapproved fields omitted.
- [ ] T036 [US1] Verify all US1 destinations (email, verified social links, résumé, and any approved phone action) from the exported local build and record results/limitations in `docs/engineering/VERIFICATION-RECORD.md`.

**Checkpoint**: User Story 1 is independently functional and testable. Do not release while its final résumé/link/contact gates fail.

---

## Phase 4: User Story 2 - Review project evidence and case studies (Priority: P1)

**Goal**: A visitor can evaluate at least three owner-selected featured projects and the project archive through evidence-based cards, complete dedicated case-study pages, and reliable direct refresh.

**Independent Test**: From the Projects section, verify at least three featured cards selected by the owner from the approved inventory with EventHive absent; open each case study and refresh/directly navigate it; verify every FR-033 field, evidence label, archive status, media reference, and permitted link; confirm unsupported metrics and EventHive are absent.

### Implementation for User Story 2

- [ ] T037 [US2] Owner-dependent: confirm at least three owner-selected featured projects and archive entries from `CONTENT-INVENTORY.md`; create project content with all FR-033 fields, honest statuses, and no EventHive in `src/content/projects/*.ts` — requires owner selection and approval.
- [ ] T038 [US2] Owner-dependent: add genuine project screenshots/media, dimensions, and meaningful alt text to the manifest in `public/media/images/projects/`, `src/content/media.ts`, and `src/content/projects/*.ts` — requires owner-supplied/approved project media; never fabricate visuals. Update `src/content/media.ts` only after T033 and before T052 in the serialized T021 → T033 → T038 → T052 single-writer chain.
- [ ] T039 [US2] Owner-dependent: add supported project metrics with exact label, value, source, measurement period, and provenance in `src/content/projects/*.ts`; omit unsupported metrics and retain npm figures as user-reported peak weekly npm installs — requires metric evidence or intentional omission.
- [ ] T040 [P] [US2] Build project cards and the Projects section with representative media/placeholders, summaries, details actions, and honest archive entries in `src/components/projects/ProjectCard.tsx` and `src/components/sections/ProjectsSection.tsx`.
- [ ] T041 [P] [US2] Build the reusable case-study layout and metric evidence component with semantic sections, media, links, limitations, plans, and evidence labels in `src/components/projects/ProjectCaseStudy.tsx` and `src/components/projects/MetricEvidence.tsx`.
- [ ] T042 [US2] Implement `/projects/[slug]/` with `generateStaticParams()` restricted to eligible featured projects, `dynamicParams = false`, complete case-study rendering, and static not-found behavior for ineligible slugs in `src/app/projects/[slug]/page.tsx`.
- [ ] T043 [US2] Integrate the Projects section into the home page and add eligible featured-project routes to sitemap input in `src/app/page.tsx` and `src/app/sitemap.ts`; archive-only and EventHive entries must never produce routes.
- [ ] T044 [P] [US2] Add unit tests for featured/archive selection rules, FR-033 required fields, metric completeness, npm labeling, EventHive rejection, unique slugs, and route eligibility in `tests/unit/projects.test.ts`.
- [ ] T045 [P] [US2] Add Playwright tests for featured cards, archive entries, case-study fields, direct navigation/refresh on generated detail pages, ineligible/archive/EventHive 404 responses, and permitted external links in `tests/e2e/us2-projects.spec.ts`.
- [ ] T046 [US2] Verify every project live/repository/media reference and record results, failures, and owner-confirmation status in `docs/engineering/VERIFICATION-RECORD.md`; remove or omit unavailable links rather than publishing dead URLs.
- [ ] T047 [US2] Owner-dependent: approve the final featured-project selection/order, summaries, archive statuses, and public evidence in `src/content/projects/*.ts` and record confirmation in `docs/engineering/CONTENT-VERIFICATION.md` — requires explicit owner approval before release.
- [ ] T048 [US2] Add project detail metadata/canonical/Open Graph/Twitter output using only verified facts and eligible project slugs in `src/app/projects/[slug]/page.tsx` and `src/lib/seo.ts`.

**Checkpoint**: User Story 2 is independently functional and testable. At least three eligible featured case studies must exist before release.

---

## Phase 5: User Story 3 - Use the portfolio accessibly on any device (Priority: P0 - release-blocking)

**Goal**: Every primary page and user-facing feature works with mobile/touch, keyboard, screen reader, zoom/text enlargement, and reduced-motion preferences without WCAG 2.2 AA release-blocking failures.

**Independent Test**: Run automated accessibility checks on representative pages, complete the manual keyboard/focus/reduced-motion/contrast/target-size review, and verify responsive layouts at 320, 375, 768, 1024, and 1440 CSS px with no horizontal overflow or inaccessible controls. Any unresolved P0 accessibility failure blocks release.

### Implementation for User Story 3

- [ ] T049 [US3] Audit and harden semantic landmarks, heading hierarchy, section names, and accessible control names across the shell and implemented pages in `src/app/layout.tsx`, `src/components/ui/Section.tsx`, `src/components/sections/*.tsx`, and `src/app/not-found.tsx`.
- [ ] T050 [US3] Add and verify high-contrast `:focus-visible` styles, 4.5:1 normal/3:1 large-text contrast pairings, and `prefers-reduced-motion` handling in `src/styles/tokens.css` and `src/app/globals.css`.
- [ ] T051 [US3] Audit and fix pointer-target sizes (minimum 24x24 CSS px, preferable 44x44 for navigation/controls), link distinguishability, and mobile menu keyboard/focus behavior in `src/components/layout/SiteHeader.tsx`, `MobileNavEnhancement.tsx`, `src/components/ui/ExternalLink.tsx`, and `src/styles/tokens.css`.
- [ ] T052 [US3] Ensure content-supplied alt text, decorative empty-alt handling, and text-labelled placeholders in `src/components/media/ResponsiveImage.tsx`, `src/components/media/Placeholder.tsx`, and `src/content/media.ts`; update `src/content/media.ts` only after T038 in the serialized T021 → T033 → T038 → T052 single-writer chain.
- [ ] T053 [US3] Add Playwright accessibility/responsive checks for the shell, home page, generated project case studies, and not-found page across 320/375/768/1024/1440 CSS px, keyboard traversal, active focus, reduced motion, and axe WCAG 2.2 AA rules in `tests/e2e/accessibility.spec.ts` and `tests/e2e/responsive.spec.ts`; extend story/video coverage in their story phases.
- [ ] T054 [US3] Measure contrast ratios and pointer-target sizes against WCAG 2.2 AA and record measured results and any applicable exceptions/limitations in `docs/engineering/ACCESSIBILITY-VERIFICATION.md`.
- [ ] T055 [US3] Perform manual keyboard-only navigation, 200% text zoom/text spacing, reduced-motion, and available screen-reader spot checks; record exact combinations tested and limitations in `docs/engineering/ACCESSIBILITY-VERIFICATION.md`.
- [ ] T056 [US3] Fix all accessibility findings from automation and manual review, re-run the affected checks, and update `docs/engineering/ACCESSIBILITY-VERIFICATION.md` with actual evidence.
- [ ] T057 [US3] Enforce the accessibility gate in project scripts, CI, and release verification in `package.json`, `.github/workflows/ci.yml`, and `docs/engineering/ACCESSIBILITY-VERIFICATION.md`; unresolved P0 findings must block release.

**Checkpoint**: User Story 3 is verified for all then-implemented pages. Its P0 gate remains active through every later phase and must be re-run on the complete site before release.

---

## Phase 6: User Story 4 - Assess experience, education, and skills (Priority: P2)

**Goal**: A hiring evaluator can review Himel's authentic university-origin journey, practical engineering preferences, hobbies/ambition, evidence-based skills, education, and employment/engagement details without unverified dates or invented claims.

**Independent Test**: Review About, Skills, Education, and Experience content against `CONTENT-INVENTORY.md`, `OPEN-QUESTIONS.md`, and recorded owner confirmations; verify every unresolved date/detail is a clear placeholder or omitted, skills use evidence-based labels, and no invented GPA, awards, dates, chronology, or confidential information appears.

### Implementation for User Story 4

- [ ] T058 [US4] Create About content covering the university-origin programming journey, practical problem-solving/reducing developer friction, cooking/traveling/teaching hobbies, long-term ambition, and explicit placeholders for unresolved personal anecdotes in `src/content/about.ts`.
- [ ] T059 [P] [US4] Create Skills content in the six approved categories with evidence-based usage labels and no arbitrary percentage meters or equal-proficiency implication in `src/content/skills.ts`.
- [ ] T060 [P] [US4] Create Education content for the BSc in Computer Science and Engineering at University of Asia Pacific with date placeholders and no invented GPA/awards/coursework in `src/content/education.ts`.
- [ ] T061 [P] [US4] Create initial Experience content for Dheo, TechnoNext, and Cartup using clearly labelled chronology/date placeholders and the user-reported engagement duration until confirmed; preserve employer/project distinctions, public-safe frontend contributions, and confidentiality exclusions in `src/content/experience.ts`. T061 may proceed with placeholders; T068 replaces them when owner-confirmed facts are available.
- [ ] T062 [P] [US4] Build AboutSection including the education summary and, where FR-018 requires a personal-story placeholder, a clearly labelled generic placeholder without using `About.unresolvedAnecdotes` metadata values as placeholder text or fabricating an anecdote in `src/components/sections/AboutSection.tsx`; never render or expose `About.unresolvedAnecdotes` metadata contents, including its labels and reasons.
- [ ] T063 [P] [US4] Build SkillsSection displaying evidence-based labels and categories without percentage meters in `src/components/sections/SkillsSection.tsx`.
- [ ] T064 [P] [US4] Build ExperienceSection displaying career/education entries, chronology placeholders, user-reported labels, and confidentiality-safe copy in `src/components/sections/ExperienceSection.tsx`.
- [ ] T065 [US4] Integrate About, Skills, and Experience sections into the home page at their approved anchors in `src/app/page.tsx`.
- [ ] T066 [P] [US4] Add unit tests for About facts (including unit-level verification using the existing Vitest setup that About content selection excludes `About.unresolvedAnecdotes` metadata itself, including its labels and reasons, while preserving any required generic personal-story placeholder presentation), skill categories/labels/no percentages, education placeholders/no invented details, and experience chronology/employer-project distinctions/confidentiality rules in `tests/unit/about.test.ts`, `tests/unit/skills.test.ts`, `tests/unit/education.test.ts`, and `tests/unit/experience.test.ts`.
- [ ] T067 [P] [US4] Add Playwright tests for About, Skills, Education, and Experience content and mobile readability in `tests/e2e/us4-background.spec.ts`; verify in the browser that `About.unresolvedAnecdotes` metadata, including its labels and reasons, is never publicly rendered.
- [ ] T068 [US4] Owner-dependent: confirm TechnoNext joining date/employment status, Dheo internship chronology, Cartup dates/arrangement/duration, and public-safe contributions; replace placeholders in `src/content/experience.ts` — requires explicit owner confirmation.
- [ ] T069 [US4] Owner-dependent: confirm education attendance/graduation dates and final skill labels/technology claims; update `src/content/education.ts` and `src/content/skills.ts` — requires explicit owner confirmation.
- [ ] T070 [US4] Owner-dependent: approve final About wording and authentic personal interests/anecdotes; replace unresolved placeholders in `src/content/about.ts` and record confirmation in `docs/engineering/CONTENT-VERIFICATION.md` — requires owner-provided facts/approval.

**Checkpoint**: User Story 4 is independently testable with honest placeholders; no unresolved fact is presented as confirmed.

---

## Phase 7: User Story 5 - Understand the AI-native Engineering Lab (Priority: P2)

**Goal**: An engineering leader or collaborator can understand the controlled specification-driven workflow, agent roles, permission boundaries, verification/review controls, human-approved release, and implemented-versus-planned status without fictional telemetry.

**Independent Test**: Open the Engineering Lab section and verify the ordered workflow, roles, boundaries, gates, review, human release step, and explicit implemented/planned distinction; confirm no fictional dashboards, mock telemetry, or unsupported automation claims appear.

### Implementation for User Story 5

- [ ] T071 [US5] Create Engineering Lab content with the ordered workflow, owner/implementation/planning/reviewer roles, permission boundaries, verification gates, independent review, human-approved deployment, and explicit implemented-versus-planned flags in `src/content/lab.ts`.
- [ ] T072 [P] [US5] Build EngineeringLabSection presenting the workflow, roles, boundaries, gates, and implemented/planned states without ornamental dashboards or telemetry in `src/components/sections/EngineeringLabSection.tsx`.
- [ ] T073 [US5] Integrate the Engineering Lab section into the home page at `#engineering-lab` in `src/app/page.tsx`.
- [ ] T074 [P] [US5] Add unit tests for workflow order, role/boundary content, human-release control, implemented/planned flags, and absence of fictional telemetry claims in `tests/unit/lab.test.ts`.
- [ ] T075 [P] [US5] Add Playwright tests for Engineering Lab content, responsive layout, and honest capability labels in `tests/e2e/us5-lab.spec.ts`.
- [ ] T076 [US5] Owner-dependent: review/approve every Engineering Lab capability claim and implemented/planned status; update `src/content/lab.ts` and `docs/engineering/CONTENT-VERIFICATION.md` — requires explicit owner approval.

**Checkpoint**: User Story 5 is independently testable and makes no unsupported automation claims.

---

## Phase 8: User Story 6 - Read genuine stories and technical writing (Priority: P2)

**Goal**: During development, at least two clearly labelled, non-routable story placeholders exist; at final release, at least two genuine owner-approved stories are published on dedicated pages that support direct navigation and refresh.

**Independent Test**: During development, verify at least two explicit placeholders in Stories and that placeholder detail URLs return not-found. At final release, verify at least two genuine owner-approved stories are routable, load correctly on direct navigation/refresh, contain only owner-confirmed real experiences, and have no placeholder as a substitute.

### Implementation for User Story 6

- [ ] T077 [US6] Create story content entries with at least two clearly labelled development placeholders, structured prose blocks, publication/owner-approval/real-experience flags, and non-routable placeholder states in `src/content/stories/*.ts`.
- [ ] T078 [P] [US6] Build StoryCard and StoriesSection components with explicit placeholder labels during development and published-story cards at release in `src/components/stories/StoryCard.tsx` and `src/components/sections/StoriesSection.tsx`.
- [ ] T079 [P] [US6] Build StoryArticle and `/stories/[slug]/` with `generateStaticParams()` limited to owner-approved published stories, `dynamicParams = false`, structured prose rendering, and metadata in `src/components/stories/StoryArticle.tsx` and `src/app/stories/[slug]/page.tsx`.
- [ ] T080 [US6] Integrate the Stories section into the home page and add only published story routes to sitemap input in `src/app/page.tsx` and `src/app/sitemap.ts`; placeholder stories remain out of sitemap and routes.
- [ ] T081 [P] [US6] Add unit tests for placeholder non-routability, publication/owner-approval/real-experience flags, structured story content, unique slugs, and at least two published stories at release in `tests/unit/stories.test.ts`.
- [ ] T082 [P] [US6] Add Playwright tests for Stories cards/placeholders, generated story direct navigation and refresh, placeholder/ineligible story 404 behavior, and story-page axe WCAG 2.2 AA checks in `tests/e2e/us6-stories.spec.ts`.
- [ ] T083 [US6] Owner-dependent: supply/approve at least two genuine stories based on actual events, replace placeholders, set approval/publication flags, and remove placeholder status in `src/content/stories/*.ts` — requires owner-provided stories and explicit publication approval.
- [ ] T084 [US6] Owner-dependent: verify story facts, titles, links, and absence of fictional anecdotes against owner confirmation; record final results in `docs/engineering/CONTENT-VERIFICATION.md` — requires owner approval before release.

**Checkpoint**: User Story 6 is independently testable. Final release is blocked until at least two genuine approved stories are published.

---

## Phase 9: User Story 7 - Watch the video résumé accessibly (Priority: P3)

**Goal**: During development, the Video Résumé section shows an explicit placeholder without claiming a finished video; before final release, the owner-supplied recording (maximum two minutes) is published with the required content, captions or complete transcript, and accessible native controls.

**Independent Test**: During development, verify the explicit placeholder and no finished-video claim. At final release, verify the published video is <= 120 seconds, covers designation, professional journey in approximately the first 30 seconds, key learning, and future goals, provides captions or a complete transcript, has native controls/no autoplay, and is keyboard/assistive-technology usable.

### Implementation for User Story 7

- [ ] T085 [US7] Create Video Résumé content state with placeholder metadata, duration/coverage flags, captions/transcript presence fields, and no finished-video claim until final content in `src/content/video.ts`.
- [ ] T086 [P] [US7] Build VideoResumeSection using the native VideoPlayer/placeholder and transcript disclosure with explicit labels in `src/components/sections/VideoResumeSection.tsx` and `src/components/media/VideoPlayer.tsx`; no autoplay or third-party embed.
- [ ] T087 [US7] Add the clearly labelled in-page link from the Stories area to `#video-resume` while keeping Video Résumé outside primary navigation in `src/components/sections/StoriesSection.tsx` and `src/lib/navigation.ts`.
- [ ] T088 [US7] Integrate the Video Résumé section into the home page at `#video-resume` in `src/app/page.tsx`.
- [ ] T089 [P] [US7] Add unit tests for placeholder/final publication state, duration <= 120 seconds, required coverage metadata, and mandatory captions or complete transcript rules in `tests/unit/video.test.ts`.
- [ ] T090 [P] [US7] Add Playwright tests for placeholder labelling, native controls, no autoplay, transcript entry point, accessible names, and video-section WCAG 2.2 AA behavior in `tests/e2e/us7-video.spec.ts`.
- [ ] T091 [US7] Owner-dependent: supply the final recording (maximum two minutes), poster, captions or complete transcript, and coverage metadata; publish in `public/media/video/`, `public/media/captions/`, and `src/content/video.ts` — requires owner-supplied/approved final media and captions/transcript.
- [ ] T092 [US7] Owner-dependent: approve video content and verify designation, journey timing, learning/future goals, duration, and captions/transcript; record final results in `docs/engineering/CONTENT-VERIFICATION.md` — requires explicit owner approval before release.

**Checkpoint**: User Story 7 is independently testable with placeholders; final release is blocked until the compliant final video and captions/transcript are published.

---

## Phase 10: Polish & Cross-Cutting Concerns

**Purpose**: Finalize cross-cutting SEO, performance, privacy/security, release validation, full-site verification, deployment, and documentation across all user stories.

- [ ] T093 Finalize per-page metadata, canonical URLs, Open Graph/Twitter data, and sitemap/robots consistency for home, project, and story routes in `src/app/projects/[slug]/page.tsx`, `src/app/stories/[slug]/page.tsx`, `src/lib/seo.ts`, `src/app/sitemap.ts`, and `src/app/robots.ts`.
- [ ] T094 Generate and wire a typographic monochrome Open Graph share image from approved identity text in `public/media/images/og-default.*` and `src/lib/seo.ts`; do not fabricate project screenshots.
- [ ] T095 [P] Self-host and subset approved fonts, license-check them, configure controlled preload, and record licenses in `public/fonts/`, `src/app/layout.tsx`, `src/styles/tokens.css`, and `docs/engineering/ASSET-LICENSES.md`.
- [ ] T096 Finalize build-time image derivative generation and responsive behavior (AVIF/WebP/fallback, `srcset`/`sizes`, dimensions, hero priority, below-fold lazy-loading) in `scripts/generate-images.*`, `src/components/media/ResponsiveImage.tsx`, and `src/app/page.tsx`.
- [ ] T097 Configure final Vercel static security headers/CSP-safe policy and safe redirects in `vercel.json`; verify no unsupported Next.js header features, middleware, or functions are present.
- [ ] T098 [P] Add privacy/security regression tests verifying no analytics/tracking/RUM/third-party runtime requests and EventHive absence from HTML, links, sitemap, and archive content in `tests/e2e/privacy.spec.ts` and `tests/e2e/eventhive.spec.ts`.
- [ ] T099 [P] Add static-route tests for `generateStaticParams()` eligibility, `dynamicParams = false`, direct navigation/refresh, and non-generated 404 handling across project/story/not-found routes in `tests/e2e/routing.spec.ts`.
- [ ] T100 Run final content verification against `CONTENT-INVENTORY.md`, `OPEN-QUESTIONS.md`, and recorded owner confirmations for every public professional/personal claim, metric, date, link, contact detail, story, video, and résumé; record unresolved content and release blockers in `docs/engineering/CONTENT-VERIFICATION.md` without inventing or filling gaps, and do not clear a blocker without owner evidence or approval.
- [ ] T101 [P] Add release-validation tests for every fail-closed condition, mode resolution, unknown/missing mode, placeholder rejection, final count/approval rules, and EventHive rejection in `tests/unit/release-validation.test.ts`.
- [ ] T102 Placeholder cleanup: remove unused placeholder content/assets only after they are replaced or explicitly intentionally excluded; reconcile `src/content/**`, `public/media/**`, and placeholder records, and update `docs/engineering/RELEASE-VERIFICATION.md`. Cleanup must complete before T103 strict validation, T104 final build/tests, T113 owner approval, and T114 production deployment.
- [ ] T103 Run the strict production-release content validation mode after T102 cleanup, fix all failures, and record results in `docs/engineering/RELEASE-VERIFICATION.md`; fail closed if any required final content or approval is missing.
- [ ] T104 Run typecheck, lint, formatting, unit tests, production static build, and the full Playwright suite using the project scripts in `package.json`; record actual results in `docs/engineering/VERIFICATION-RECORD.md` and fix all failures.
- [ ] T105 Run Lighthouse CI production-build lab measurements on representative mobile and desktop viewports to provide pre-deployment performance evidence; record LCP, CLS, TBT, payload totals, dependency cost, budgets, and limitations in `docs/engineering/PERFORMANCE-VERIFICATION.md`.
- [ ] T106 Pre-deployment check: inspect existing Google PageSpeed Insights/Chrome UX Report field data for the production URL when available and record p75 LCP/CLS/INP by device in `docs/engineering/PERFORMANCE-VERIFICATION.md`. For an initial launch or insufficient field data, explicitly record field data as unavailable and field INP as unverified, use the documented Lighthouse lab measurements from T105 as fallback without claiming field INP passed, and report TBT separately as a diagnostic.
- [ ] T107 Verify configured Vercel security response headers on a preview deployment using development placeholders and baseline validation, and record results in `docs/engineering/RELEASE-VERIFICATION.md`; this preview check is not production release evidence.
- [ ] T108 Run the independent read-only reviewer against the implementation diff, requirements, accessibility, performance, security, and maintainability; record findings and resolution in `docs/engineering/REVIEW-RECORD.md` and fix unresolved critical/high findings.
- [ ] T109 Perform final manual accessibility verification on the complete site (keyboard, focus, zoom/text spacing, reduced motion, contrast/target measurements, and available screen-reader checks) and update `docs/engineering/ACCESSIBILITY-VERIFICATION.md`; unresolved P0 findings block release.
- [ ] T110 Verify every external link, social link, live project link, repository link, contact action, résumé download, and unavailable-link handling from the exported production build; record actual results in `docs/engineering/RELEASE-VERIFICATION.md`.
- [ ] T111 Exported production-build smoke test: run navigation, direct project/story navigation and refresh, contact actions, media/video, failure/placeholder states, and EventHive absence checks against the exported production build (`out/`), not the live production deployment; record results in `docs/engineering/RELEASE-VERIFICATION.md`.
- [ ] T112 Verify every mandatory requirement and success criterion in `specs/001-portfolio-product-spec/spec.md` and `REQUIREMENTS.md` (FR-001..FR-078, SC-001..SC-014, P0 gates) is implemented or explicitly resolved; record traceability and any limitations in `docs/engineering/RELEASE-VERIFICATION.md`.
- [ ] T113 Owner-dependent: obtain explicit owner approval of final content, featured projects, stories, video, résumé, contact/location/WhatsApp display, accessibility/performance evidence, and production release; record approval in `docs/engineering/RELEASE-VERIFICATION.md` — production release must not proceed without it.
- [ ] T114 Production deployment only: in Vercel project settings, configure and execute production deployment only after every applicable release gate in T103-T113 has passed, including T103 strict release validation, T104 final build/tests, T105-T106 pre-deployment performance evidence, T097-T098/T107 security checks, T108 independent review, T057/T109 accessibility verification, T110 link verification, T111 exported production-build smoke testing, T112 requirement traceability, and T113 explicit owner approval. Production promotion is manual; preview deployments configured in T007 may use development placeholders and baseline validation but must never auto-promote. Record deployment evidence in `docs/engineering/RELEASE-VERIFICATION.md`; no edge middleware/serverless functions or secrets.
- [ ] T115 Verify the live public production URL, HTTPS, direct project/story refresh, static 404 behavior, security headers, media loading, contact actions, and résumé download; after deployment repeat the production PSI/CrUX check when field data becomes available and record p75 LCP/CLS/INP by device (or explicitly record field-data unavailability and keep field INP marked unverified) along with the live URL and actual results in `docs/engineering/RELEASE-VERIFICATION.md`.
- [ ] T116 Update `README.md` with the approved static architecture, setup/install instructions, actual project scripts from `package.json`, verification commands, release gates, and known limitations; do not invent commands.

**Checkpoint**: All mandatory requirements, release gates, owner approvals, live deployment checks, and honest verification records are complete. No release claim is made without actual evidence.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 — Setup (T001-T009)**: No story dependencies; T001 establishes dependency/tooling baseline. T002-T008 may proceed after T001 where files are disjoint; T009 follows scaffold decisions.
- **Phase 2 — Foundational (T010-T024)**: Depends on Phase 1. Blocks all user stories. Shared schema/validation tasks T010-T013 precede content and tests; shell/components/utilities T014-T021 precede UI; T024 verifies the foundation with an actual static build.
- **Phase 3 — US1 (T025-T036, P1)**: Depends on Phase 2. First independently testable MVP increment.
- **Phase 4 — US2 (T037-T048, P1)**: Depends on Phase 2 and shares `src/app/page.tsx`/sitemap with US1; integrate after US1 or use only disjoint files under owner-approved parallel ownership.
- **Phase 5 — US3 (T049-T057, P0)**: Accessibility foundations begin in Phase 2 and apply from the first story. Full manual/automated acceptance depends on implemented pages and is re-run after all story pages exist; P0 failures block every release.
- **Phase 6 — US4 (T058-T070, P2)**: Depends on Phase 2; integrates into `src/app/page.tsx` after earlier page integrations.
- **Phase 7 — US5 (T071-T076, P2)**: Depends on Phase 2 and Phase 6 content/layout ordering if sequential.
- **Phase 8 — US6 (T077-T084, P2)**: Depends on Phase 2; story route generation is independent, but home/sitemap integration follows earlier home-page tasks sequentially.
- **Phase 9 — US7 (T085-T092, P3)**: Depends on Phase 2 and Stories area for T087; home integration follows earlier integrations.
- **Phase 10 — Polish (T093-T116)**: Depends on all stories and cross-cutting implementation. T102 cleanup must precede T103; T103-T113 and T115 are release gates. T114 production deployment requires every applicable T103-T113 gate to pass, including T113 owner approval, with manual promotion only; T115 live verification follows T114.

### User Story Dependencies

- **US1 (P1)**: Starts after Foundational; no dependency on other stories.
- **US2 (P1)**: Starts after Foundational; can be implemented at content/component/route level in parallel with US1, but the shared home-page/sitemap integration remains single-writer.
- **US3 (P0)**: Accessibility shell/tokens/tests are foundational and mandatory in every story; final full-site acceptance requires all pages from US1, US2, US4, US5, US6, and US7.
- **US4 (P2)**: Starts after Foundational; independent content/components, shares home integration.
- **US5 (P2)**: Starts after Foundational; independent content/section, shares home integration.
- **US6 (P2)**: Starts after Foundational; independent story content/route, shares home/sitemap integration.
- **US7 (P3)**: Starts after Foundational; T087 depends on `StoriesSection.tsx` from US6; shares home integration.

### Within Each User Story

1. Complete schema/content and validation requirements.
2. Implement story-specific components and route files.
3. Integrate into shared home page/sitemap once the relevant files are owned by this task sequence.
4. Add/execute unit and Playwright tests plus owner-content verification tasks.
5. Complete checkpoint before moving to the next story; P0 accessibility and content-integrity failures block continuation to release.

### Parallel Opportunities

- Setup tasks T002-T005, T007, and T008 touch disjoint configuration files after T001; T006 edits `package.json`, so keep manifest edits sequential with T001 and any later manifest updates.
- Foundational independent tasks such as T011-T012, T015, T017-T018, and T022 can be split across owners with disjoint files only; T010/T013/T014/T019/T020/T021/T024 have shared dependencies or serialized ownership, T023 runs after the shell and not-found page exist, and T016 runs in its own execution batch after T021 completes.
- T016 owns the build-time image pipeline (`scripts/generate-images.*`) and image components; T021 owns `src/content/site.ts` and the initial `src/content/media.ts`. `src/content/media.ts` is a strict single-writer chain T021 → T033 → T038 → T052; these four tasks must execute in that order and never concurrently. T016 remains `[P]` but runs in a separate execution batch only after T021 completes; T016 and T021 must never execute concurrently.
- Content modules for independent entities (for example T059-T061, T066, or T083/T091) can be authored concurrently only where files are disjoint and content facts are owner-confirmed.
- Story component tasks touching distinct files can run concurrently, but **`src/app/page.tsx`, `src/app/sitemap.ts`, `src/lib/seo.ts`, `src/content/media.ts`, `src/content/stories/*.ts`, `src/content/projects/*.ts`, `package.json`, and verification records are single-writer files**.
- Tests in distinct files can be edited in parallel after their target interfaces are stable; test execution waits for implementation. In Phase 10, independent `[P]` tasks T095, T098, T099, and T101 may run in parallel (disjoint files), while non-`[P]` tasks T093-T094, T096-T097, T100, and T102-T116 remain sequential.
- Parallel code changes require an owner-approved plan, disjoint file ownership, and integration responsibilities per the constitution and `AGENTS.md`; default execution is sequential.

---

## Parallel Example: User Story 1

```text
After Phase 2 is complete and T025 content is ready:
- T026 [P] Build Hero.tsx
- T027 [P] Build ContactSection.tsx
Then (sequential shared/shell integration):
- T028 Assemble src/app/page.tsx and labelled placeholder sections for unimplemented primary destinations
- T029 Harden mobile navigation enhancement
- T032 Add metadata and verified JSON-LD
Finally, after implementation exists:
- T030 [P] Unit tests
- T031 [P] Playwright tests
```

## Parallel Example: User Story 4

```text
After Phase 2 and T058-T061 content owners are assigned:
- T059 [P] Skills content
- T060 [P] Education content
- T061 [P] Experience content
- T062/T063/T064 [P] Build About, Skills, and Experience sections in distinct component files
Then:
- T065 integrate into src/app/page.tsx (single writer)
- T066/T067 tests in distinct files
```

---

## Owner-Provided Content and Approval Dependencies

The following tasks must not be fabricated or silently resolved; they require owner-provided assets, factual confirmations, or explicit approval:

| Task | Owner dependency |
|---|---|
| T033 | Final/approved portrait or GitHub-avatar crop/treatment and alt text |
| T034 | Final approved résumé PDF and copy |
| T035 | Public phone display, location display, and WhatsApp confirmation/intent |
| T037, T038, T039, T047 | Featured-project selection (>=3 from inventory, EventHive excluded), genuine media, metric evidence/labels/periods, final summaries/order/archive status |
| T068, T069 | TechnoNext date/status, Dheo internship chronology, Cartup relationship/dates/duration, education dates, final skill labels |
| T070 | Authentic About wording and personal interests/anecdotes |
| T076 | Owner approval of Engineering Lab implemented-versus-planned claims |
| T083, T084 | At least two genuine owner-approved stories based on actual events; story fact verification |
| T091, T092 | Final video <=2 minutes, poster, captions or complete transcript, metadata/coverage approval |
| T100 | Owner-confirmed public claims, dates, metrics, links, contact display, résumé, stories, and video; records unresolved content and release blockers without inventing information |
| T113 | Explicit owner approval before production release |

`T061` is intentionally placeholder-capable and is not a blocking owner-dependent task: initial Experience content proceeds with clearly labelled chronology/date placeholders and the user-reported duration, and `T068` replaces them when owner-confirmed facts are available.

The 16 tasks explicitly marked `Owner-dependent` are T033, T034, T035, T037, T038, T039, T047, T068, T069, T070, T076, T083, T084, T091, T092, and T113. Any unresolved owner dependency remains an explicit placeholder/omission and blocks strict release validation where it is mandatory; unresolved items recorded by T100 are not cleared without owner evidence or approval.

---

## Requirement Verification Coverage

| Requirements / Success Criteria | Primary verification tasks |
|---|---|
| FR-001..FR-007: navigation, footer, detail pages, placeholders | T028-T031, T042-T045, T053, T079-T082, T099 |
| FR-008..FR-013: hero, identity, photo, résumé, social links, old-contact exclusion | T025-T036 |
| FR-014..FR-018: About journey, preferences, hobbies, ambition, authenticity | T058, T062, T066-T067, T070 |
| FR-019..FR-029: skills, education, Dheo/TechnoNext/Cartup, confidentiality | T059-T061, T064, T066-T069 |
| FR-030..FR-038: featured projects, cards, case studies, archive, media/links, EventHive exclusion | T037-T048, T098 |
| FR-039..FR-042: Engineering Lab workflow, roles, boundaries, implemented/planned | T071-T076 |
| FR-043..FR-046: stories placeholders/final genuine stories, editable content | T077-T084, T102-T103 |
| FR-047..FR-050: video placeholder/final <=120s, content, captions/transcript, accessible controls | T085-T092, T102-T103 |
| FR-051..FR-055: email, approved phone/WhatsApp/location, current links | T025, T027, T030-T031, T035-T036, T100, T110, T115 |
| FR-056..FR-061: content integrity, metrics, npm labels, placeholders, confidentiality | T010-T013, T022, T039, T100-T103, T116 |
| FR-062..FR-069: WCAG 2.2 AA, contrast, targets, semantics, keyboard, reduced motion, responsive | T014-T020, T049-T057, T090, T109 |
| FR-070..FR-074: Core Web Vitals targets, p75 field data, lab fallback, payload/dependency cost | T005, T020, T096, T104-T106, T115 |
| FR-075..FR-078: public deployment, build/automated checks, exported production-build smoke test, live production verification, all mandatory requirements | T102-T115 |
| SC-001..SC-014 and `REQUIREMENTS.md` P0 gates | T100-T115, with story-level checks T030-T036, T044-T048, T053-T057, T066-T070, T074-T076, T081-T084, T089-T092 |

---

## Implementation Strategy

### MVP First

1. Complete Phase 1 Setup and Phase 2 Foundational.
2. Complete Phase 3 US1 and validate independently.
3. Add Phase 4 US2 immediately as the next P1 increment; do not present a project-free portfolio as release-ready.
4. Keep P0 accessibility and content-integrity gates active from the earliest page.

### Incremental Delivery

1. Setup + Foundational → foundation and validation tooling ready.
2. US1 → identity/contact increment.
3. US2 → project evidence increment.
4. US3 → formal accessibility/responsive hardening and verification.
5. US4 → About/Skills/Experience/Education increment.
6. US5 → Engineering Lab increment.
7. US6 → Stories with placeholders, then owner-approved final stories.
8. US7 → Video Résumé placeholder, then final captions/transcript video.
9. Polish → placeholder cleanup, strict release validation, final build/tests, performance/security evidence, independent review, owner approval, production deployment, live verification, and README.

### Parallel Team Strategy

- Complete Setup + Foundational sequentially or with disjoint-file owners.
- After foundational completion, different owners may work on independent story content/components/routes only with owner-approved ownership boundaries.
- Do not let multiple agents edit `src/app/page.tsx`, shared config, content files, or verification records concurrently.
- A coordinator must reconcile proposals and no agent may automatically merge/deploy another agent's work. Production release remains owner-approved.

---

## Notes

- Tests are included as required verification tasks; do not claim a check passed unless it was actually run and passed.
- `[P]` tasks require different files and no incomplete dependency; shared-file tasks are explicitly non-parallel.
- Clearly labelled development placeholders for mandatory final content are tolerated only in local development and preview and never satisfy mandatory final-release requirements. Preview deployments may use development placeholders with baseline validation and must never auto-promote to production; production release rejects blocking placeholders and uses the explicit fail-closed validation mode (D7) after T102 cleanup. Transparent unconfirmed chronology placeholders may remain only when rendered explicitly as unconfirmed or omitted, and `About.unresolvedAnecdotes` may remain only as internal metadata that is never publicly rendered; neither exception weakens any mandatory final-release requirement.
- `T105`/`T106` provide pre-deployment Lighthouse lab evidence and the existing production field-data check; `T111` tests the exported production build (`out/`) only; `T114` promotes to production only after all applicable T103-T113 gates pass; `T115` verifies the live production deployment and repeats the PSI/CrUX check when field data becomes available.
- Do not invent dates, metrics, stories, screenshots, outcomes, contact details, or capabilities. Keep unresolved facts as explicit placeholders or omit them per the approved specification.
- Do not add analytics, RUM, tracking, database, auth, CMS, backend services, external AI APIs, or unrelated dependencies.
- GitHub Actions/Vercel deployment tasks are future implementation work; this task list itself does not commit, push, merge, deploy, or implement code.

