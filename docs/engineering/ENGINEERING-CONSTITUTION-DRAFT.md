# Engineering Constitution — Himel Engineering Lab

> **Historical document:** This original draft is superseded by `.specify/memory/constitution.md`, the authoritative engineering constitution (version 1.0.0, ratified 2026-12-18). It is retained for historical reference only; do not use it as active engineering instructions.

## 1. Evidence before claims

Every public statement about work history, projects, skills, metrics, and impact must be supported by user-provided facts or verifiable project evidence. Unknowns stay unknown. Download counts must not be presented as unique users. Personal stories must be based on real events supplied or confirmed by Himel.

## 2. Intent before implementation

Meaningful features must have a reviewed specification, technical plan, and actionable task list before implementation. Acceptance criteria must be testable. Resolve material ambiguity before coding rather than allowing an agent to guess.

## 3. Human ownership and controlled autonomy

Himel remains the engineering owner. Agents may research, plan, implement scoped changes, and review, but must not independently approve their own work, merge changes, push to the protected production branch, or deploy production. Human approval is required at architecture decisions, scope changes, merge, and release boundaries.

## 4. Small, reviewable changes

Prefer narrow changes with clear intent. Keep unrelated work separate. Avoid parallel agents editing the same files. Each task should identify affected areas, expected behavior, and verification steps.

## 5. Correctness and maintainability

Prefer simple, explicit, maintainable solutions over premature abstraction. Use TypeScript strictness and runtime validation where appropriate. Handle errors deliberately. Avoid `any` and unsafe casts unless justified and documented. Keep content, presentation, and behavior separated where it improves clarity.

## 6. Accessibility and responsive quality are core requirements

Semantic HTML, keyboard operation, visible focus, sufficient contrast, meaningful alternative text, reduced-motion support, and responsive behavior are required design properties—not post-launch polish.

## 7. Performance is a product feature

Prefer static rendering and minimal client-side JavaScript. Use animation selectively and avoid heavy effects that delay access to content, degrade mobile performance, or break reduced-motion preferences. Add runtime services only when validated by requirements.

## 8. Security and privacy by default

Never expose secrets or private personal/employer information. Validate external and user-controlled input. Minimize dependencies and third-party services. Do not add tracking or data collection without a stated need and informed approval.

## 9. Automated verification and honest reporting

Run the relevant type checks, lint, tests, build, accessibility checks, and browser tests supported by the project. A reviewer must inspect meaningful changes independently. Do not claim verification that was not performed; report skipped or failed checks accurately.

## 10. Reproducible engineering decisions

Document significant architecture and dependency decisions, including alternatives and trade-offs. Prefer official documentation for the installed tool/library version. Keep setup and verification instructions reproducible for a fresh clone.

## 11. No premature infrastructure

Do not add a database, authentication, CMS, microservices, orchestration framework, vector store, analytics platform, or autonomous multi-agent runtime unless a concrete product requirement justifies it. Use the simplest system that satisfies the specification.

## 12. Continuous convergence

Implementation is not complete when code has been written. Compare the result with the specification and acceptance criteria, fix gaps, run verification, and record any accepted limitations before declaring a feature complete.
