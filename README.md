# Himel Engineering Lab — Project Documentation

This repository contains the approved product foundation and the engineering foundation for `dev-himel-0o0/himel-engineering-lab`.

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

`test:unit`, `test:e2e`, and `test:a11y` include temporary pass-with-no-tests allowances because the first unit and Playwright tests are created by T022 and T023. Remove those allowances when T022/T023 land and before final release verification. A zero-test run is not release evidence.

## Important status

- Project Phase 1 (product foundation), Phase 2 (engineering foundation), and the spec 001 Phase 1 application scaffold (T001–T009) are committed.
- The engineering constitution is ratified at version 1.0.0 (2026-12-18).
- Spec Kit 1.5.1 is installed and the OpenCode integration is initialized; `specify check` reports ready.
- No feature work beyond the Phase 1 scaffold has started; T010 onward remain pending.
- The frontend stack follows the approved technical plan (`specs/001-portfolio-product-spec/plan.md`, Rev 2).
