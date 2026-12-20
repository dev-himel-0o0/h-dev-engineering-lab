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
npm run build
npm run test:e2e
npm run test:a11y
npm run lighthouse
```

`npm run build` writes the static export to `out/`. Vercel pins the same npm version in `vercel.json`; see `docs/engineering/DEPLOYMENT-POLICY.md` for the deployment rationale and limitations.

## Temporary scaffold allowances

`test:unit`, `test:e2e`, and `test:a11y` include temporary pass-with-no-tests allowances because the first unit and Playwright tests are created by T022 and T023. Remove those allowances when T022/T023 land and before final release verification. A zero-test run is not release evidence.

## Important status

- Project Phase 1 (product foundation) and Phase 2 (engineering foundation) are committed. The spec 001 Phase 1 application scaffold (T001–T009) is implemented and verified locally; those scaffold changes are uncommitted pending the owner's commit approval and have not been pushed.
- The engineering constitution is ratified at version 1.0.0 (2026-12-18).
- Spec Kit 1.5.1 is installed and the OpenCode integration is initialized; `specify check` reports ready.
- No feature work beyond the Phase 1 scaffold has started; T010 onward remain pending.
- The frontend stack follows the approved technical plan (`specs/001-portfolio-product-spec/plan.md`, Rev 2).
