# h.dev Engineering Lab — Content Inventory

> This inventory combines details supplied directly by Himel with information found in public GitHub documentation. **USER CONFIRMED** means supplied by Himel; **GITHUB DOCUMENTED** means present in a public repository/profile; **VERIFY BEFORE PUBLICATION** means a date, claim, metric, or detail still needs evidence or a final check.

## 1. Professional identity

| Field | Current content | Status |
|---|---|---|
| Name | Shahadat Himel | USER CONFIRMED / GITHUB DOCUMENTED |
| Designation | Full-Stack Software Engineer | USER CONFIRMED |
| GitHub | https://github.com/dev-himel-0o0 | USER CONFIRMED |
| GitHub avatar | https://avatars.githubusercontent.com/u/350678772?v=4 | Current public avatar; approved as the starting image |
| Email | dev.himel.0@gmail.com | USER CONFIRMED; intended contact detail |
| Phone | 01600601199 | USER CONFIRMED; public display approval still needed before launch |
| LinkedIn | https://www.linkedin.com/in/dev-himel | USER CONFIRMED; use this URL as canonical |
| Résumé | To be prepared from verified career and education details | PLACEHOLDER / TO CREATE |
| Location | Dhaka, Bangladesh | Mentioned by the previous portfolio/profile material; confirm public display before launch |

## 2. Draft professional introduction

> I'm Shahadat Himel, a Full-Stack Software Engineer who enjoys turning recurring problems into practical software. I build developer tools, TypeScript applications, backend systems, open-source learning experiences, and AI-native developer workflows. I especially enjoy removing friction for other developers—from simplifying editor setup and cleaning up debugging code to scaffolding backend modules and helping coding agents choose suitable models. I care about making software useful, understandable, and dependable.

This is a first draft based on Himel's own description and public repository documentation. Review wording and factual scope before launch.

## 3. Personal background and story material

### Programming journey

- Programming began during university.
- Programming became a passion and a long-term professional direction.
- More detailed origin story, early influences, first project, and turning points: TO COLLECT.

### Preferred engineering work

Himel enjoys solving real-world problems and helping other people work more effectively. Examples he supplied:

- Curating a VS Code setup to reduce the effort of preparing a development environment.
- Building a syntax-aware console-log removal extension.
- Creating `dev-xcg` to scaffold repetitive Express CRUD modules.
- Building `Fix Your First Bug` to make a first open-source contribution less intimidating.
- Developing OpenCode Efficient Agent to select suitable verified free models for different task requirements.

### Interests outside programming

- Cooking
- Traveling
- Teaching

Specific anecdotes, experiences, and photos: TO COLLECT.

### Long-term ambition

Become an excellent engineer whose work has meaningful impact at large scale, and eventually build his own company.

## 4. Professional experience

### Dheo — Software Engineer Intern

- Company: Dheo (described by Himel as a delivery-service company).
- Role: Software Engineer Intern.
- Duration: 3 months.
- Year supplied: 2022.
- Exact start/end dates: VERIFY BEFORE PUBLICATION.
- Specific projects, responsibilities, and outcomes: TO COLLECT.

**Timeline note:** Himel also supplied 13 March 2022 for the TechnoNext Software Engineer role and said the internship came before TechnoNext. A three-month internship in 2022 may conflict with that sequence if 13 March 2022 is the TechnoNext joining date. Do not infer or publish an internship date until exact months are confirmed.

### TechnoNext — Software Engineer

- Employer: TechnoNext.
- Title: Software Engineer.
- Date supplied: 13 March 2022. Treat this as the likely joining date, but confirm before publishing it as such.
- Employment end date / whether currently employed: TO CONFIRM.
- Primary focus: frontend engineering.
- Work context: contributed to multiple projects, including Cartup.com.
- Reported work: shipped frontend code to customer-facing and administrative product surfaces.
- Other project names, responsibilities, and measurable impact: TO COLLECT.

### Cartup.com — e-commerce product / project engagement

- Context: Himel described Cartup as one of the projects he worked on at TechnoNext. Present it as a TechnoNext project/engagement unless he clarifies otherwise.
- Reported engagement duration: 4 years and 5 months.
- Exact start/end dates: TO CONFIRM; do not derive them from the TechnoNext date.
- Primary contribution: frontend engineering.
- Areas Himel identified: customer-facing website UI, product page, admin dashboard, payment-gateway UI, and other related interfaces.
- Avoid implying ownership of payment processing or backend gateway integration unless separately confirmed.
- Do not disclose confidential client, employer, product, or internal implementation details.

### Experience summary

The public GitHub profile README describes 4+ years of production software experience, mostly in TypeScript and PostgreSQL. Himel's TechnoNext date and Cartup duration suggest substantial professional experience, but exact employment chronology and current status must be checked before the résumé is finalized.

## 5. Education

- Degree: Bachelor of Science in Computer Science and Engineering (BSc in CSE).
- Institution: University of Asia Pacific.
- Attendance dates / graduation year: TO CONFIRM.
- GPA, awards, and coursework: not supplied; do not invent.

## 6. Technical skills from GitHub profile and repositories

These are evidence-based starting candidates. The final site should distinguish regularly used technologies from tools used in selected projects or currently being explored. Do not use arbitrary skill percentages or imply equal proficiency across the list.

### Languages and application development

- TypeScript
- JavaScript
- React
- Next.js
- Tailwind CSS
- Node.js
- Express.js
- NestJS

### Data and infrastructure

- PostgreSQL
- Redis
- Drizzle ORM
- Docker
- AWS
- GitHub Actions
- NeonDB
- Vercel

### AI engineering and developer tooling

- OpenCode plugin development
- Model selection / routing
- Model Context Protocol (MCP)
- Tool calling
- LangChain
- Retrieval-Augmented Generation (RAG)
- VS Code Extension API

### Testing and quality

- Vitest
- Playwright
- Mocha
- ESLint
- TypeScript type-level testing
- GitHub Actions CI

### Evidence note

The public profile lists these technologies and the linked repositories demonstrate some of them. Himel should review which to label as regularly used, built with, or explored. The website should prioritize technologies directly evidenced by featured projects.

## 7. Project inventory

### A. OpenCode Efficient Agent — OpenCode plugin

- **Repository:** https://github.com/dev-himel-0o0/opencode-efficient-agent
- **npm:** https://www.npmjs.com/package/opencode-efficient-agent
- **What it does:** Adds an OpenCode primary agent named Efficient. It profiles a prompt and selects a compatible, verified zero-cost model from the OpenCode provider based on task type and reported capabilities such as tool use or vision.
- **Implementation evidence:** TypeScript; Node.js 20+; OpenCode V2 plugin API / `@opencode/plugin`; Vitest; TypeScript typechecking and build.
- **Important accuracy note:** This is a model router, not a token compressor. It does not shorten prompts or directly reduce token usage. Describe its value as automated task-aware model selection and avoiding paid-model selection when no verified free compatible model is available.
- **Safety/behavior:** Requires explicit zero pricing across input, output, cache-read, and cache-write tiers; no silent paid fallback; routing runs only while Efficient is selected; no mid-request failover.
- **Documented challenges:** Modeling task capability requirements; handling incomplete pricing/capability metadata conservatively; selecting reasoning variants; keeping existing Build and Plan workflows intact.
- **Metric:** Himel reports **624 peak weekly npm installs**. User-confirmed metric label; retain as a user-reported weekly peak until an npm analytics screenshot/date is archived. Do not call this 624 users or active users.
- **Case-study angle:** Building a transparent model-selection layer that prioritizes capability matching and verified free pricing.

### B. Web Dev — VS Code extension pack

- **Repository:** https://github.com/dev-himel-0o0/vscode-web-dev-extension-pack
- **Marketplace:** https://marketplace.visualstudio.com/items?itemName=c0der-himel.vscode-wev-dev-extension-pack
- **What it does:** Curates 23 VS Code extensions into one install for HTML, CSS, JavaScript, TypeScript, React, Tailwind CSS, Git, linting, formatting, and productivity.
- **Value:** Reduces editor setup effort and choice overload for developers, students, and teams.
- **Implementation:** Declarative VS Code extension manifest; no runtime application code or runtime npm dependencies; packaged/published with `@vscode/vsce`.
- **Documented challenges:** Curation versus bloat; upstream extension churn and compatibility; Marketplace IDs; keeping README, manifest, artwork, and changelog aligned.
- **Metric:** GitHub profile README reports **90,000+ Marketplace installs**. Refresh the current Marketplace figure and record its check date before publication.
- **Case-study angle:** Choosing a native extension-pack abstraction rather than reimplementing existing editor tools.

### C. Remove Console Log — VS Code extension

- **Repository:** https://github.com/dev-himel-0o0/remove-console-log
- **Marketplace:** https://marketplace.visualstudio.com/items?itemName=c0der-himel.remove-console-log
- **What it does:** Removes `console.log` calls from the active JS/TS/JSX/TSX file using syntax-aware parsing instead of broad regex replacement.
- **Implementation:** JavaScript/CommonJS; `@babel/parser`; VS Code `WorkspaceEdit` API; Mocha and VS Code extension tests; ESLint; GitHub Actions.
- **Notable behavior:** Handles nested and multiline calls, JSX expressions, template literals, unsaved/remote buffers, and undo; provides a safe fallback for unsupported syntax.
- **Documented challenges:** Avoiding syntax corruption; preserving non-code text; handling expression and control-statement contexts; supporting unsaved and remote editor buffers.
- **Metric:** GitHub profile README reports **70,000+ Marketplace installs**. Refresh the current Marketplace figure and record its check date before publication.
- **Case-study angle:** A small developer-experience tool where correctness matters more than a quick text replacement.

### D. dev-xcg — Express CRUD generator CLI

- **Repository:** https://github.com/dev-himel-0o0/dev-xcg
- **npm:** https://www.npmjs.com/package/dev-xcg
- **What it does:** A lightweight TypeScript CLI that scaffolds a five-file Express module (interface, controller, service, repository, route) under `src/modules/<resource>/`.
- **Implementation:** TypeScript; Node.js 20+; native ESM; Node test runner; zero runtime dependencies.
- **Notable behavior:** Validates kebab-case resource names, never overwrites existing files, creates only missing files, and cleans up its own partial output if generation fails.
- **Documented challenges:** Safe file generation, validation and path-traversal protection, idempotent behavior, and rollback after failed generation.
- **Metric:** Himel reports **1,102 peak weekly npm installs**. User-confirmed metric label; retain as a user-reported weekly peak until an npm analytics screenshot/date is archived. Do not call this 1,102 users or active users.
- **Case-study angle:** Turning repetitive backend setup into a safe, predictable command-line workflow.

### E. Fix Your First Bug — open-source contribution playground

- **Repository:** https://github.com/dev-himel-0o0/fix-your-first-bug
- **Live demo:** https://fix-your-first-bug.vercel.app/
- **What it does:** A small Next.js learning app with three deliberately broken TypeScript functions. It teaches beginners the fork → branch → fix → test → commit → pull request workflow.
- **Implementation:** Next.js; React; strict TypeScript; Tailwind CSS; Playwright; ESLint; GitHub Actions; Vercel.
- **Quality evidence:** Repository README documents eight Playwright end-to-end tests and automated quality checks.
- **Documented challenges:** Making the first contribution approachable; isolating each exercise so a change cannot break unrelated code; immediate visual feedback; making the site production-ready and testable.
- **Case-study angle:** Engineering for the contributor experience, not only for the application's runtime.

### F. ts-architecture-patterns — TypeScript library / engineering experiment

- **Repository:** https://github.com/dev-himel-0o0/ts-architecture-patterns
- **What it does:** A small, zero-runtime-dependency TypeScript library with `Result<T, E>` and `AsyncState<T, E>` primitives for representing success, failure, and async state explicitly.
- **Implementation:** TypeScript; native ESM; Vitest; type-level assertions; ESLint; Prettier; GitHub Actions.
- **Status:** Repository README identifies it as early-stage (`v0.1.0`); additional type utilities are roadmap items, not implemented features.
- **Case-study angle:** Modeling failure explicitly and using compile-time guarantees to make invalid states harder to represent.

### G. Scalable Backend Architecture & Clean Code — supporting backend project

- **Repository:** https://github.com/dev-himel-0o0/scalable-backend-architecture---clean-code
- **What it does:** Express 5 + TypeScript + PostgreSQL CRUD API with feature-based modules and route/controller/service/repository separation.
- **Implementation:** Node.js, strict TypeScript, Express 5, `pg` connection pool, parameterized SQL, `tsx`, and dotenv.
- **Status note:** Its README describes it as a learning project and notes that request validation, migrations, tests, and authentication/authorization remain roadmap items. Do not present it as production-ready.
- **Portfolio use:** Supporting evidence for backend architecture learning; likely not a featured project unless expanded.

## 8. Existing portfolio as a design reference

- **Repository:** https://github.com/dev-himel-0o0/h.dev-portfolio-v0
- **Live site:** https://h-dev-portfolio-v0.vercel.app/
- **Documented direction:** Monochrome editorial layout, large typography, generous whitespace, purposeful GSAP/ScrollTrigger motion, Lenis, reduced-motion branches, mobile-specific behavior, and Playwright coverage.
- **Use:** Inspect and selectively reuse ideas or components. The new portfolio should evolve the visual language to make project case studies and the Engineering Lab central.
- **Do not assume:** Old contact details, social URLs, placeholder projects, metrics, or positioning remain current. The previous product document contains an older email address; use `dev.himel.0@gmail.com` from this project's current content inventory.

## 9. Current measurable claims

| Claim | Evidence / source | Publication status |
|---|---|---|
| 4+ years of production software experience | Public GitHub profile README and supplied work history | Keep provisional until chronology is confirmed |
| 90,000+ Web Dev Marketplace installs | Public GitHub profile README | Refresh live Marketplace count and date-stamp |
| 70,000+ Remove Console Log Marketplace installs | Public GitHub profile README | Refresh live Marketplace count and date-stamp |
| 1,102 dev-xcg peak weekly npm installs | Supplied directly by Himel | User-reported; archive analytics screenshot and period |
| 624 OpenCode Efficient Agent peak weekly npm installs | Supplied directly by Himel | User-reported; archive analytics screenshot and period |

Do not combine or compare these figures as unique people. Clearly label the measurement and its period.

## 10. Media and future content

| Item | Source / status |
|---|---|
| Professional photo | GitHub avatar approved as starting source; final crop/treatment pending |
| Résumé PDF | To be created after career chronology and education dates are confirmed |
| Project screenshots | Use actual screenshots from repositories or live apps; curate later |
| Blog story 1 | Placeholder — collect a real story |
| Blog story 2 | Placeholder — collect a real story |
| Video résumé | Placeholder — maximum two minutes; record after outline approval |

## 11. Contact information for the site

- Email: `dev.himel.0@gmail.com`
- Phone: `01600601199` (confirm public display before release)
- GitHub: `https://github.com/dev-himel-0o0`
- LinkedIn: `https://www.linkedin.com/in/dev-himel`
- WhatsApp: optional; not yet confirmed.
