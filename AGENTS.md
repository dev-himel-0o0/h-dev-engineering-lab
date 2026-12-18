# Himel Engineering Lab — Agent Instructions

## Project purpose

This repository contains a premium professional portfolio for Shahadat Himel, a Full-Stack Software Engineer. A major differentiator is the AI-native Engineering Lab: a transparent explanation and demonstration of a controlled, specification-driven software engineering workflow.

## Read these sources first

Before planning or changing the product, read:

1. `PRODUCT.md` — product vision, audience, brand direction, information architecture, and non-goals.
2. `REQUIREMENTS.md` — mandatory assignment requirements and acceptance criteria.
3. `CONTENT-INVENTORY.md` — user-approved and GitHub-documented content, including evidence and caveats.
4. `OPEN-QUESTIONS.md` — unresolved details; do not silently fill them in.
5. `docs/engineering/ENGINEERING-CONSTITUTION-DRAFT.md` — engineering principles.
6. `docs/engineering/AGENT-WORKFLOW.md` — required workflow and approval boundaries.

If instructions or source content conflict, do not invent a resolution. Point out the conflict and ask the project owner to decide. Direct, recent user instructions take precedence over older drafts, but changes to approved requirements must be reflected in the documents.

## Engineering workflow

- Work from a specification, plan, and task list for each meaningful feature.
- Do not start application implementation merely from a broad idea or a one-line request when requirements are not sufficiently defined.
- Use the Spec Kit workflow where available: specify, clarify, plan, checklist, tasks, analyze, implement, and converge. Review each artifact before proceeding to the next stage.
- Keep changes small, scoped, and reviewable. Do not combine unrelated features in one change.
- Do not run multiple agents against the same files concurrently.
- Report assumptions, changed files, verification performed, failures, and remaining work.

## Content integrity — non-negotiable

- Never invent employers, clients, dates, job responsibilities, education details, project features, testimonials, personal stories, metrics, or user counts.
- Use `CONTENT-INVENTORY.md` as the source for portfolio copy. Treat entries marked to confirm as unavailable for definitive public claims.
- Preserve the distinction between employer (TechnoNext) and project/engagement (Cartup) unless the owner corrects it.
- Describe OpenCode Efficient Agent as a task-aware model-selection/router plugin. Do not claim it compresses prompts or directly reduces token usage.
- Label npm figures as user-reported peak weekly npm installs unless analytics evidence is added. Never turn download/install counts into unique-user or active-user claims.
- Do not publish confidential employer or client information.
- Do not use old contact details from the previous portfolio. Current contact source: `CONTENT-INVENTORY.md`.
- Keep unresolved media and story content as clear placeholders; do not fabricate personal stories.

## Product and design principles

- The portfolio is primarily a premium professional portfolio. The Engineering Lab is a major differentiator, not the entire identity.
- Prioritize evidence, clarity, accessibility, responsiveness, performance, and maintainability over novelty.
- Use the approved editorial monochrome direction as the starting point. Do not introduce gradients, decorative effects, or motion without a clear design purpose.
- Respect reduced-motion preferences. Never make essential content dependent on animation.
- Treat mobile, touch, keyboard navigation, and visible focus as first-class requirements.
- Avoid arbitrary skill percentage bars, fictional dashboards, mock agent metrics, and AI-generated personal claims.

## Technical decision boundaries

- The proposed Next.js, React, TypeScript, Tailwind, MDX, Vitest, Playwright, GitHub Actions, and Vercel stack is provisional until approved in the feature plan.
- Prefer static-first architecture. Do not add a database, authentication, CMS, server, external analytics, or AI API integration without a concrete requirement and approval.
- Do not add dependencies merely for convenience or decoration. Explain the need and trade-offs.
- Read the installed version's official documentation before using APIs that may have changed.
- Do not invent build/test commands. Inspect `package.json` and project configuration once the application scaffold exists.

## Safety and approval boundaries

- Never read, print, copy, commit, or expose secrets, tokens, private keys, or production environment values.
- Do not modify files outside this repository unless explicitly requested.
- Do not use destructive commands such as `git reset --hard`, `git clean -fd`, force-push, or recursive deletion without explicit owner approval.
- Do not push commits, merge pull requests, change repository settings, or deploy to production without explicit approval.
- Do not modify Git history to hide work.
- Before broad changes, inspect `git status` and preserve any user modifications.

## Verification and reporting

- Run only checks supported by the current project configuration.
- For UI changes, verify desktop and mobile behavior and capture any known limitations.
- For content changes, verify URLs, metric labels, dates, and claims against the inventory or the owner's latest confirmation.
- Do not state that a check passed unless it was actually run and passed.
- Finish with a concise summary of changes, tests/checks, and unresolved items.
