# h.dev Engineering Lab — Product Definition

> Status: Product direction approved. Some career dates, story details, and media assets remain open and are tracked in `OPEN-QUESTIONS.md`.

## 1. Product identity

- **Brand:** h.dev
- **Product:** h.dev Engineering Lab
- **Repository:** `dev-himel-0o0/h-dev-engineering-lab`
- **Engineering positioning:** AI-Native Software Factory
- **Positioning statement:** Specification-driven engineering. Agent-assisted implementation. Human-controlled delivery.
- **Primary product:** A premium professional engineering portfolio.
- **Signature differentiator:** An AI-Native Software Factory workflow, demonstrated transparently through the Engineering Lab, explaining how ideas become well-engineered software through specifications, agent-assisted implementation, verification, review, and controlled delivery.
- **Owner:** Shahadat Himel
- **Professional designation:** Full-Stack Software Engineer
- **Professional focus:** Full-stack software, TypeScript/JavaScript, developer tools, backend systems, open source, and AI-native engineering workflows.

## 2. Product vision

Create a distinctive, evidence-led professional portfolio that helps recruiters, engineering leaders, founders, and collaborators understand who Himel is, what he has built, how he approaches engineering problems, and how to contact him.

The site must feel like a premium professional portfolio first. The Engineering Lab, which demonstrates the AI-Native Software Factory positioning, is a major part of the identity, but it must support—not replace—evidence of professional experience and shipped work.

## 3. Positioning

**Personal positioning statement**

> I am a Full-Stack Software Engineer who builds practical software, developer tools, and AI-native engineering workflows that remove friction and solve real problems.

**Working hero headline**

> Building software that removes friction and solves real problems.

**Working supporting statement**

> I build developer tools, TypeScript-powered applications, backend systems, and AI-native workflows—with a focus on useful products, thoughtful engineering decisions, and reliable delivery.

These are draft copy directions. Final public wording must be reviewed by Himel.

## 4. Target audiences

1. **Recruiters and hiring managers** evaluating professional experience, technical range, communication, and evidence of impact.
2. **Engineering leaders and product teams** looking for an engineer who can understand a problem, make sound technical decisions, and ship useful software.
3. **Founders and potential collaborators** interested in practical developer tools, open-source products, and AI-assisted engineering.
4. **Open-source developers** who may use, contribute to, or learn from Himel's tools and projects.

## 5. Product objectives

- Establish a clear, credible professional identity.
- Present employment and educational experience accurately.
- Showcase at least three substantial projects with dedicated detail pages.
- Explain engineering decisions, constraints, challenges, and future improvements.
- Demonstrate the usefulness and adoption of developer tools with correctly labelled evidence.
- Present an authentic programming journey and personal interests.
- Publish at least two genuine stories and a video résumé no longer than two minutes.
- Make contact straightforward on desktop and mobile.
- Meet every mandatory portfolio-assignment requirement and deliver a working public deployment.
- Demonstrate the Engineering Lab as a real, documented workflow—not unsupported AI claims or a decorative dashboard.

## 6. Brand and experience principles

### Visual direction

Use the existing `h.dev-portfolio-v0` as a reference for its restrained monochrome editorial language, strong typography, generous whitespace, hairline borders, and purposeful motion. Evolve rather than copy the old site: the new experience must support richer project case studies, career information, real stories, and the Engineering Lab.

- Premium, editorial, modern, and technically literate.
- Primarily black, white, and neutral grays; use an accent only when it has a clear purpose.
- Strong typography and considered spacing.
- Motion should clarify hierarchy or provide feedback, never delay access to content.
- The interface must remain useful and polished without animation.
- Meet WCAG 2.2 AA accessibility requirements, including measured contrast ratios, pointer target sizes subject to applicable WCAG exceptions, keyboard access with visible focus states, and reduced-motion support.
- Target Core Web Vitals LCP <= 2.5 seconds, INP <= 200 milliseconds, and CLS <= 0.1 using 75th-percentile field data by device when sufficient data is available, with documented production-build lab measurements before then.
- Treat mobile and touch interactions as first-class surfaces.

### Voice

- Confident, specific, clear, and human.
- Engineering-led, not buzzword-led.
- Show evidence and trade-offs rather than generic claims.
- Avoid inflated labels, arbitrary skill percentages, fabricated metrics, invented testimonials, and AI-generated personal stories presented as real experiences.

## 7. Information architecture

### Primary navigation

- Home
- About
- Experience
- Skills
- Projects
- Engineering Lab
- Stories
- Contact

### Main pages and sections

1. **Home:** professional designation, professional photo, concise positioning, résumé action, social links, selected work, and a clear contact route.
2. **About:** programming journey, preferred engineering problems, personality, hobbies, and education summary.
3. **Experience:** Dheo internship and TechnoNext employment/project history, with confirmed dates, roles, responsibilities, and impact.
4. **Skills:** evidence-based categories for languages, frontend, backend, data/infrastructure, testing/delivery, and AI engineering.
5. **Projects:** at least three featured projects and an archive. Each featured project links to a dedicated case-study route.
6. **Engineering Lab:** the signature section describing the personal software-factory workflow, specification-driven development, agent responsibilities and permissions, verification, review, and human-controlled releases. Clearly distinguish implemented capabilities from planned capabilities.
7. **Stories:** at least two real-life stories based on actual experiences.
8. **Video résumé:** embedded video of no more than two minutes, with captions or a complete transcript.
9. **Contact:** email, phone (subject to final public-display approval), and verified social links.
10. **Footer:** compact navigation, selected social links, and copyright.

### Project detail page template

Every featured project detail page should include:

- Project name and concise summary.
- Problem, purpose, and intended users.
- Himel's role and contribution.
- Main technology stack.
- How the solution works, including its core architecture or implementation approach, and important engineering decisions and trade-offs.
- Genuine screenshots or other project media.
- Live link and public source repository link, where available.
- Real development challenges and how they were addressed.
- Known limitations, potential improvements, and future plans.
- Verifiable adoption or outcome metrics with source, exact metric label, and measurement period; omit metrics without this evidence.
- Never invent metrics, screenshots, customers, or project outcomes.

## 8. Initial project selection

The initial featured-project candidates are:

1. **OpenCode Efficient Agent** — AI-native developer tooling and task-aware model selection.
2. **Web Dev** — VS Code extension pack focused on reducing setup friction and improving developer experience.
3. **Remove Console Log** — a focused editor tool using syntax-aware code transformation.
4. **dev-xcg** — TypeScript CLI that scaffolds Express CRUD modules safely.

Additional projects suitable for the project archive or secondary cards:

- **Fix Your First Bug** — an open-source contribution learning playground.
- **ts-architecture-patterns** — an early-stage TypeScript library/experiment for explicit result and async-state modeling.
- **Scalable Backend Architecture & Clean Code** — a supporting backend learning project; its current limitations must be represented honestly.

Final ordering depends on Himel's preference, current project status, images, and metric verification.

## 9. Engineering direction (provisional)

- Next.js App Router and React.
- TypeScript with strict settings.
- Tailwind CSS with a small, intentional component system.
- MDX or typed local content for stories and project case studies.
- Zod or equivalent validation for structured content where useful.
- Vitest for focused unit tests; Playwright for browser-level acceptance tests.
- Accessibility checks integrated into quality assurance.
- GitHub Actions for continuous integration.
- Vercel for hosting and preview deployments.
- Static-first rendering; no database, authentication, or backend unless a validated feature requires one.

The final stack is approved in the technical planning stage after feature requirements and design constraints are understood.

## 10. Non-goals

- Building an elaborate autonomous agent platform before shipping the portfolio.
- Adding a database, authentication, admin dashboard, or CMS without a validated need.
- Adding AI chat solely as a visual novelty.
- Claiming the Engineering Lab is fully automated before its workflows exist and are tested.
- Publishing confidential employer/client details.
- Publishing unverified metrics, fabricated testimonials, or invented personal stories.
- Using arbitrary skill percentages or unsupported expertise claims.
- Treating npm download/install counts as unique active users.

## 11. Success criteria

- Every mandatory assignment item has a traceable requirement and passes its acceptance checks.
- At least three featured projects have complete, accurate detail pages.
- All public contact, social, source, and live links are checked.
- The site works on mobile, tablet, laptop, and desktop.
- Keyboard navigation, visible focus, semantic structure, WCAG 2.2 AA accessibility criteria, and reduced-motion behavior are verified.
- Production build and automated checks pass.
- Core Web Vitals targets are met using 75th-percentile field data by device when sufficient data is available; until then, production-build lab measurements and JavaScript payload/dependency cost are documented.
- All public metrics include a source, exact label, and measurement period; unsupported metrics are omitted.
- The production deployment is reachable and manually smoke-tested before submission.
- A visitor can understand Himel's role, strongest evidence, and how to contact him without searching through the entire site.
