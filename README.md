# h.dev Engineering Lab — AI-Native Software Factory

h.dev Engineering Lab is the professional engineering portfolio of Shahadat Himel, a Full-Stack Software Engineer, presented under the **h.dev** personal engineering brand.

The project demonstrates a specification-driven, AI-native software engineering workflow under human control:

> **Specification-driven engineering. Agent-assisted implementation. Human-controlled delivery.**

It is a professional portfolio and engineering demonstration—not a claim that the software factory is fully autonomous, industrialized, or commercially operating.

This repository contains the approved product foundation and engineering foundation for `dev-himel-0o0/h-dev-engineering-lab`: <https://github.com/dev-himel-0o0/h-dev-engineering-lab>.

## Current architecture and engineering approach

- Static-first Next.js App Router application with React, strict TypeScript, and Tailwind CSS.
- Typed local content validated with Zod; no database, authentication, CMS, backend service, analytics, or external AI API.
- An explicit content-validation gate runs before Next.js builds in `local-development`, `preview`, and `production-release` modes; production release validation fails closed until required content is complete.
- Verification is configured with TypeScript, ESLint, Prettier, Vitest, Playwright with axe, and Lighthouse CI; GitHub Actions runs continuous integration and Vercel provides static hosting with security headers from `vercel.json`.
- Completed content-foundation work includes T010–T013: strict content schemas, shared integrity validation, content selectors and navigation configuration, and the explicit content-validation CLI and build gate. Application shell work begins at T014; content configuration begins at T021, followed by authored portfolio content in later tasks.

## Phase 1 — Product foundation

- `PRODUCT.md` — product vision, positioning, audience, visual direction, information architecture, and success criteria.
- `REQUIREMENTS.md` — assignment requirements and acceptance criteria.
- `CONTENT-INVENTORY.md` — user-provided and GitHub-documented portfolio content.
- `OPEN-QUESTIONS.md` — unresolved facts and content to collect later.

## Phase 2 — Engineering foundation

- `AGENTS.md` — persistent OpenCode project instructions.
- `.opencode/agents/reviewer.md` — read-only reviewer subagent using OpenCode V2 permissions.
- `.specify/memory/constitution.md` — ratified engineering constitution, version 1.0.0 (2026-12-18).
- `docs/engineering/ENGINEERING-CONSTITUTION-DRAFT.md` — historical draft only; superseded by the ratified constitution.
- `docs/engineering/AGENT-WORKFLOW.md` — controlled development lifecycle.
- `docs/engineering/PHASE-2-SETUP.md` — setup and verification record.
- `docs/engineering/DEPLOYMENT-POLICY.md` — Vercel static preview/release policy and deployment boundaries.
- `docs/engineering/CONTENT-VALIDATION.md` — validation modes, module contract, and build gate.
- `docs/engineering/ESLINT-TOOLCHAIN-DECISION.md` — ESLint 10 compatibility decision and accepted transitive peer-metadata warnings.
- `.specify/` and `.opencode/commands/` — GitHub Spec Kit 1.5.1 OpenCode integration.

## Local development

The scaffold targets Node.js 26.x; `.nvmrc` pins 26.14.0. The exact package manager is npm 12.2.3. Vercel's Node.js 26 build image uses npm 11, and the `packageManager` field is metadata that npm does not use to switch versions, so install the pinned npm explicitly:

```sh
nvm install
nvm use
npm install --global npm@12.2.3
npm --version # must print 12.2.3
npm ci
```

Then use the project scripts:

```sh
npm run dev
npm run typecheck
npm run lint
npm run format:check
npm run test:unit
npm run build -- --mode preview
npm run test:e2e
npm run test:a11y
npm run lighthouse
```

`npm run build` requires an explicit mode: `npm run build -- --mode local-development`, `npm run build -- --mode preview`, or `npm run build -- --mode production-release`. There is no implicit default. `local-development` and `preview` run baseline schema and integrity validation with labelled placeholders and missing future modules permitted; `preview` is intended for owner review. `production-release` adds the production completeness requirements: all ten top-level content modules, at least three eligible featured projects, at least two eligible published stories, and a published Video Résumé. A successful build writes the static export to `out/`. Use `npm run validate:content:local-development`, `npm run validate:content:preview`, or `npm run validate:content:production-release` to run validation without building. `npm run dev` always validates in `local-development` mode and rejects `--mode` arguments.

Vercel builds through the same validated wrapper: `VERCEL=1` with `VERCEL_ENV=preview` selects `preview`, and `VERCEL=1` with `VERCEL_ENV=production` selects `production-release`. Missing, partial, unknown, or conflicting Vercel/CLI mode information aborts before Next.js starts; Vercel project settings must enable System Environment Variables. GitHub Actions runs `npm run build -- --mode preview`. Vercel pins the same npm version in `vercel.json`; see `docs/engineering/CONTENT-VALIDATION.md` for mode rules and `docs/engineering/DEPLOYMENT-POLICY.md` for deployment rationale and limitations.

## Temporary scaffold allowances

`test:unit`, `test:e2e`, and `test:a11y` retain temporary pass-with-no-tests allowances. Unit coverage already exists from T010–T013; T022 adds broader integrated content-validation coverage, while T023 adds the baseline Playwright smoke and axe checks for the e2e/accessibility allowances. Remove the allowances when T022/T023 land and before final release verification. A zero-test run is not release evidence.

## Important status

- Project Phase 1 (product foundation), Phase 2 (engineering foundation), and the spec 001 Phase 1 application scaffold (T001–T009) are committed.
- The engineering constitution is ratified at version 1.0.0 (2026-12-18); its historical ratification record is preserved.
- Spec Kit 1.5.1 is installed and the OpenCode integration is initialized; `specify check` reports ready.
- T010–T013 are complete and committed. T014 and subsequent implementation tasks remain pending.
- The frontend stack follows the approved technical plan (`specs/001-portfolio-product-spec/plan.md`, Rev 2).
