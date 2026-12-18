# Feature Specification: Himel Engineering Lab Portfolio

**Feature Branch**: `001-portfolio-product-spec`  
**Feature Directory**: `specs/001-portfolio-product-spec`  
**Created**: 2026-12-19  
**Status**: Approved (owner-approved 2026-12-19)  
**Input**: User description: "Define a complete, testable product specification for Shahadat Himel's personal engineering portfolio, preserving evidence integrity and the ratified engineering constitution."

## Clarifications

### Session 2026-12-19

- Q: Should the portfolio use a single home page with anchored sections and dedicated detail pages, separate pages for each primary area, or a hybrid structure? → A: Option A — single home page with anchored sections for About, Experience, Skills, Projects, Engineering Lab, Stories, Video Résumé, and Contact; featured project case studies and individual stories have dedicated detail pages.

## User Scenarios & Testing

> **Priority interpretation:** Story priorities indicate implementation sequencing and release criticality. P0 stories are release-blocking. P2 and P3 priorities describe implementation sequencing only; they do not make any mandatory requirement in `REQUIREMENTS.md` optional. Every mandatory requirement, including Stories and the Video Résumé, must be satisfied before final release regardless of story priority.

### User Story 1 - Evaluate professional identity and contact (Priority: P1)

A recruiter or hiring manager wants to quickly understand who Shahadat Himel is, his professional role, how to navigate his portfolio, and how to contact him without searching the entire site.

**Why this priority**: The primary product purpose is a credible professional portfolio. If visitors cannot identify Himel's role and contact route immediately, the portfolio fails its core purpose.

**Independent Test**: Open the home page on desktop and mobile, confirm the hero, navigation, résumé action, social links, and contact routes are present and usable, follow each primary navigation link to verify the corresponding anchored home-page section is reached, and follow each link action to verify the correct destination.

**Acceptance Scenarios**:

1. **Given** a visitor opens the home page, **When** the hero is displayed, **Then** the professional designation **Full-Stack Software Engineer** is prominent and the introduction focuses on practical problem-solving, developer tools, full-stack engineering, and AI-native workflows.
2. **Given** a visitor uses primary navigation, **When** they select Home or move to About, Experience, Skills, Projects, Engineering Lab, Stories, or Contact, **Then** Home returns to the top of the single home page, the selected area's anchored section is reached, and the active navigation state is indicated where appropriate.
3. **Given** a visitor activates the résumé action, **When** the final product is released, **Then** the approved current résumé opens or downloads without a dead or empty link. During the placeholder stage, the action is clearly identified as a placeholder.
4. **Given** a visitor selects email or professional social links, **When** activated, **Then** the verified destination opens correctly. Phone contact is displayed only after public-display approval; old portfolio contact details never appear.
5. **Given** a visitor uses the footer, **When** it is displayed, **Then** it provides compact navigation, selected verified social links, and copyright without excessive duplication.

---

### User Story 2 - Review project evidence and case studies (Priority: P1)

A visitor wants to evaluate Himel's engineering ability through featured projects, an archive, and dedicated case-study pages that explain the problem, implementation, architecture, engineering decisions, trade-offs, and evidence.

**Why this priority**: Project evidence is the strongest proof of engineering capability and is required by the product requirements.

**Independent Test**: From the Projects section, verify that featured projects were selected by the owner from the complete approved project inventory on the basis of genuine engineering evidence and owner approval; confirm that EventHive is absent from featured projects, the project archive, case studies, and related portfolio content; open every featured card, verify the corresponding dedicated case-study page opens and refreshes directly, and confirm every required case-study field and evidence label is present.

**Acceptance Scenarios**:

1. **Given** a visitor views the Projects section, **When** featured projects are displayed, **Then** at least three featured project cards appear, selected by the owner from the complete approved project inventory in `CONTENT-INVENTORY.md` on the basis of genuine engineering evidence, each with project name, representative image or explicit image placeholder, concise summary, and a clear details action.
2. **Given** a visitor selects a featured project card, **When** the dedicated case-study page opens, **Then** it shows the project name, intended users and purpose, main technology stack, problem being solved, Himel's role and contribution, how the solution works including core architecture or implementation approach, important engineering decisions and trade-offs, genuine media or placeholders, available live and repository links, real challenges, known limitations, future plans, and verifiable outcome metrics where evidence exists.
3. **Given** a visitor opens a featured project's dedicated case-study page directly or refreshes it, **When** the production site serves the route, **Then** the correct case-study page loads rather than an error or missing-content state.
4. **Given** a project has no supported outcome metric, **When** the detail page is published, **Then** the unsupported metric is omitted rather than estimated, fabricated, or inferred.
5. **Given** a visitor views the project archive, **When** additional documented projects are listed, **Then** each entry accurately reflects the available evidence and honest project status.
6. **Given** a visitor views the portfolio, **When** featured projects, the project archive, case studies, and related portfolio content are checked, **Then** EventHive is absent from all of them.

---

### User Story 3 - Use the portfolio accessibly on any device (Priority: P0)

A visitor using mobile, touch, keyboard navigation, a screen reader, or reduced-motion preferences wants to access all content and complete all interactions without barriers.

**Why this priority**: Accessibility and its release verification are non-negotiable, release-blocking requirements under the ratified engineering constitution. A P0 priority means the portfolio cannot be accepted or released with unresolved accessibility failures, regardless of progress elsewhere.

**Independent Test**: Run automated accessibility checks on representative pages, complete a manual keyboard review, test mobile and desktop layouts, verify no horizontal overflow or inaccessible controls, and confirm unresolved release-blocking issues prevent final release.

**Acceptance Scenarios**:

1. **Given** a visitor uses a mobile, tablet, laptop, or desktop viewport, **When** any primary page is displayed, **Then** the layout remains readable and usable without horizontal overflow or broken content.
2. **Given** a visitor uses only a keyboard, **When** they navigate the site and operate interactive controls, **Then** all navigation, links, buttons, navigation toggles, and media controls are operable with visible focus states.
3. **Given** a visitor uses assistive technology, **When** the page is inspected, **Then** headings are semantic, landmarks and accessible names are present, and meaningful images have appropriate alternative text.
4. **Given** a visitor has reduced-motion enabled, **When** they use the site, **Then** essential content and actions are not dependent on animation and reduced-motion preferences are respected.
5. **Given** the automated accessibility checks and manual review are complete, **When** evaluated against WCAG 2.2 AA, **Then** normal text contrast is at least 4.5:1, large text contrast is at least 3:1, pointer targets meet 24x24 CSS pixels subject to applicable WCAG exceptions, and no release-blocking accessibility issue remains.
6. **Given** a release is being assessed for final readiness, **When** release-blocking accessibility verification is incomplete or failing, **Then** the portfolio must not be considered ready for final release.

---

### User Story 4 - Assess experience, education, and skills (Priority: P2)

A hiring evaluator wants accurate information about Himel's professional experience, education, skills, and personal engineering journey without inflated claims or invented dates.

**Why this priority**: Experience, education, and skills support professional credibility after the hero and project evidence; unresolved facts must remain explicit placeholders rather than fabricated claims. P2 indicates implementation sequencing only and does not reduce the mandatory release requirements.

**Independent Test**: Review the About, Skills, Education, and Experience content against `CONTENT-INVENTORY.md` and `OPEN-QUESTIONS.md`, confirming every claim is evidenced, provisional, or explicitly marked as a placeholder.

**Acceptance Scenarios**:

1. **Given** a visitor views the About section, **When** it is displayed, **Then** it explains that the programming journey began at university and became a lasting passion, the preference for solving practical problems and reducing developer friction, hobbies of cooking, traveling, and teaching, and the ambition to become an excellent engineer with meaningful impact who eventually builds a company.
2. **Given** a visitor views Skills, **When** categories are displayed, **Then** skills are organized into Languages, Frontend, Backend, Data and Infrastructure, Testing and Delivery, and AI Engineering, with evidence-based labels such as regularly used, built with, or explored rather than arbitrary percentage bars.
3. **Given** a visitor views Education, **When** it is displayed, **Then** the BSc in Computer Science and Engineering at University of Asia Pacific appears, while unresolved attendance/graduation dates remain explicit placeholders and GPA, awards, or coursework are not invented.
4. **Given** a visitor views Experience, **When** it is displayed, **Then** Dheo is shown as a three-month Software Engineer Internship in 2022 with exact dates left as placeholders; TechnoNext is shown as employer with title Software Engineer and the user-supplied 13 March 2022 date is not presented as confirmed until verified; and Cartup is presented as a project/engagement associated with TechnoNext subject to confirmation, without implying ownership of payment processing or backend gateway integration.
5. **Given** the Cartup engagement duration is shown, **When** it is published, **Then** it is identified as user-reported and remains subject to confirmation; exact dates are not derived or invented.
6. **Given** the Dheo, TechnoNext, Cartup, or education chronology remains unconfirmed, **When** content is rendered, **Then** the unresolved detail remains an explicit placeholder and no conflicting chronology is silently resolved.

---

### User Story 5 - Understand the AI-native Engineering Lab (Priority: P2)

An engineering leader or collaborator wants to understand how Himel moves software ideas from specification to controlled release and how agents are governed.

**Why this priority**: The Engineering Lab is a major differentiator, but it must remain honest and must not overstate implemented capabilities. P2 indicates implementation sequencing only and does not reduce the mandatory release requirements.

**Independent Test**: Open the Engineering Lab section and verify the workflow stages, agent responsibilities, permission boundaries, verification gates, independent review, and human-controlled release are explained and clearly distinguish implemented from planned capabilities.

**Acceptance Scenarios**:

1. **Given** a visitor views the Engineering Lab, **When** the workflow is shown, **Then** it presents the flow: Idea → Specification → Architecture → Tasks → Implementation → Verification/Tests → Independent Review → Human-Approved Deployment.
2. **Given** a visitor reads the Lab content, **When** responsibilities are described, **Then** it explains the roles of the engineering owner, implementation agent, planning/exploration roles, and independent read-only reviewer.
3. **Given** a visitor reviews governance, **When** boundaries are described, **Then** it explains that agents cannot approve their own work and cannot independently push, merge, deploy, rewrite history, or modify out-of-scope files, and that release requires human approval.
4. **Given** a visitor reviews capabilities, **When** implemented and planned features are presented, **Then** they are clearly distinguished and no fabricated dashboards, fictional telemetry, or unsupported automation claims appear.

---

### User Story 6 - Read genuine stories and technical writing (Priority: P2)

A visitor wants to read at least two authentic, owner-approved stories or technical posts that share real experiences and lessons.

**Why this priority**: Stories add human credibility and are a mandatory final-release requirement. P2 describes implementation sequencing only: the section may be developed with placeholders before final content is available, but final release requires at least two genuine, owner-approved stories. Placeholders do not satisfy that requirement.

**Independent Test**: During development, verify that any story placeholders are clearly labelled and not presented as factual stories. At final release, verify that at least two genuine, owner-approved stories are published on dedicated story pages, each grounded in real owner-confirmed experience, no placeholder remains as a substitute, and each story page loads correctly when visited directly or refreshed.

**Acceptance Scenarios**:

1. **Given** the product is in development and final stories have not yet been supplied, **When** the Stories section is displayed, **Then** at least two clearly labelled placeholders are present and none is presented as a finished factual story.
2. **Given** the product is being prepared for final release, **When** the Stories section is verified, **Then** at least two genuine, owner-approved stories are published on dedicated story pages and no placeholder remains as a substitute for a required story.
3. **Given** a story is published, **When** reviewed, **Then** it is based on actual events and experiences supplied or confirmed by Himel, with no fictional anecdotes or unsupported outcomes.
4. **Given** a visitor opens an individual story's dedicated page directly or refreshes it, **When** the production site serves the route, **Then** the correct story page loads.

---

### User Story 7 - Watch the video résumé accessibly (Priority: P3)

A visitor wants to learn about Himel's professional journey through a short video résumé with captions or a complete transcript.

**Why this priority**: The Video Résumé is a mandatory final-release requirement but is sequenced after the core written portfolio, project evidence, and accessibility baseline. P3 describes implementation sequencing only: a placeholder is acceptable during development, but the final recording must be published before final release, and a placeholder does not satisfy the requirement.

**Independent Test**: During development, open the Video Résumé section on the home page, confirm an explicit placeholder is shown, and verify no finished video is claimed. At final release, verify a final recording is published, runs no longer than two minutes, covers the designation, professional journey, key learning and future learning goals, provides mandatory captions or a complete transcript, and has accessible playback controls.

**Acceptance Scenarios**:

1. **Given** the final recording has not yet been supplied during development, **When** the Video Résumé section on the home page is displayed, **Then** it shows an explicit placeholder without claiming a finished video exists.
2. **Given** the product is being prepared for final release, **When** the Video Résumé section on the home page is verified, **Then** the final recording is published and no placeholder remains as a substitute for the required video.
3. **Given** the final video is published, **When** it is played, **Then** it is no longer than two minutes, includes Himel's designation, describes the professional/work-related journey in approximately the first 30 seconds, and explains key learning to date and future learning goals.
4. **Given** the final video is published, **When** it is accessed, **Then** mandatory captions or a complete transcript are available and the player and transcript entry point are usable with keyboard and assistive technology.

---

### Edge Cases

- **Unconfirmed dates or chronology**: When a date is not verified, the interface must show an explicit placeholder or omit the detail rather than infer it from another date.
- **Unsupported metrics**: If a metric lacks a source, exact label, and measurement period, it must be omitted rather than displayed with a caveat that still implies certainty.
- **Missing final assets during development**: Missing résumé, photo, screenshots, video, stories, or project media must use clearly labelled placeholders and must never be presented as final evidence. Development placeholders for Stories or the Video Résumé do not satisfy the final-release requirements and must be replaced with genuine final content before release. Other placeholder handling follows the applicable requirement.
- **Stories and video at final release**: A placeholder in either section is not acceptable as final compliance, even if it is clearly labelled.
- **Featured-project selection**: Selection must not be forced to reach a numerical target. If fewer than three projects meet the evidence and owner-approval expectations, that is a release issue to resolve, not a reason to promote an unsupported project.
- **EventHive**: EventHive must be excluded entirely from the portfolio, including featured projects, the project archive, case studies, and related portfolio content. It must not be selected, published, linked, or represented as portfolio work.
- **Phone or location not approved**: If public-display approval is missing, the phone number or location is omitted rather than shown by default.
- **Broken or unavailable external destination**: A live project link or repository link is shown only when available and verified; no dead or fabricated URL is published.
- **Direct deep-link access**: Featured project case-study pages and individual story pages must resolve correctly when visited directly or refreshed.
- **No live or repository link**: A project still renders a complete case study, with unavailable links omitted or clearly explained where the requirement allows absence.
- **Npm or install metrics**: Import/install counts must never be converted into unique users or active users.
- **Long or enlarged text**: Content must remain readable and usable when text is enlarged or viewed on narrow screens.
- **Reduced motion**: Essential content, navigation, and actions must remain fully usable without animation.
- **Missing alt text or captions**: An image without appropriate alternative text or a video without captions/transcript is not release-ready.
- **Conflicting source information**: Conflicts are surfaced for owner resolution; the site does not silently choose a fact.

---

## Requirements

### Functional Requirements

**Navigation and global behavior**

- **FR-001**: The site MUST use a single home page containing anchored sections for About, Experience, Skills, Projects, Engineering Lab, Stories, Video Résumé, and Contact. Primary navigation MUST link to Home (the top of the page) and to the About, Experience, Skills, Projects, Engineering Lab, Stories, and Contact sections.
- **FR-002**: Desktop navigation MUST be clear and MUST NOT obscure content.
- **FR-003**: Mobile navigation MUST use accessible open/close behavior and indicate its state.
- **FR-004**: Navigation MUST work with keyboard and pointer input and indicate the active home-page section or current detail page where appropriate.
- **FR-005**: The footer MUST include compact navigation, selected verified social links, and copyright without excessive duplication.
- **FR-006**: Featured project case studies and individual stories MUST each have dedicated detail pages, and those pages MUST support direct navigation and refresh in production.
- **FR-007**: Placeholder states MUST be explicit and consistent so unfinished assets or claims are never mistaken for final evidence.

**Hero and professional identity**

- **FR-008**: The home hero MUST display **Full-Stack Software Engineer** prominently.
- **FR-009**: The hero MUST include a concise introduction focused on practical problem-solving, developer tools, full-stack engineering, and AI-native workflows.
- **FR-010**: The hero MUST display a professional photograph using the approved GitHub avatar as the starting source or an owner-approved higher-resolution original, with a suitable crop, resolution, and accessible alternative text.
- **FR-011**: The hero MUST display a clearly visible résumé action. Before final release, the action MUST open or download the approved current résumé; during the placeholder stage, it MUST be clearly labelled and MUST NOT be represented as a finished résumé.
- **FR-012**: The site MUST include verified GitHub and LinkedIn links and MUST add other platforms only when supplied and verified by the owner.
- **FR-013**: The site MUST NOT publish old contact details or old social links from a previous portfolio.

**About and personal journey**

- **FR-014**: The About section MUST explain that the programming journey began at university and became a lasting passion.
- **FR-015**: The About section MUST explain the preference for solving practical problems and reducing repetitive friction for other developers.
- **FR-016**: The About section MUST include hobbies of cooking, traveling, and teaching.
- **FR-017**: The About section MUST include the ambition to become an excellent engineer whose work has meaningful impact at scale and eventually build a company.
- **FR-018**: Personal journey copy MUST be authentic and based on Himel's actual experiences; unknown stories or anecdotes MUST remain explicit placeholders.

**Skills**

- **FR-019**: Skills MUST be presented in a clear graphical layout across the categories: Languages; Frontend; Backend; Data and Infrastructure; Testing and Delivery; and AI Engineering.
- **FR-020**: Every displayed skill MUST be supported by supplied experience or public repository evidence and MUST NOT use arbitrary percentage meters or imply equal proficiency across all listed technologies.
- **FR-021**: Where practical, skills MUST distinguish regularly used technologies, technologies used in specific projects, and technologies currently being explored.

**Education and professional experience**

- **FR-022**: Education MUST include the Bachelor of Science in Computer Science and Engineering (BSc in CSE) at University of Asia Pacific.
- **FR-023**: Education attendance and graduation dates MUST remain placeholders until confirmed; GPA, awards, and coursework MUST NOT be invented.
- **FR-024**: Experience MUST include Dheo as a delivery-service company with a three-month Software Engineer Internship in 2022, while exact dates remain unconfirmed placeholders.
- **FR-025**: Experience MUST include TechnoNext as employer with the title Software Engineer and must record 13 March 2022 as the user-supplied date without publishing it as a confirmed start date until the owner confirms it.
- **FR-026**: Experience MUST describe Cartup.com as a project or engagement associated with the TechnoNext role, subject to confirming the exact employment or client arrangement.
- **FR-027**: Himel's reported Cartup engagement of four years and five months MUST be presented as user-reported and subject to confirmation; exact dates MUST NOT be inferred from the TechnoNext date.
- **FR-028**: Experience content MUST describe frontend contributions across customer-facing and administrative surfaces as supplied, including customer-facing site UI, product pages, admin dashboard, and payment-gateway UI, while avoiding any implication of ownership of payment processing or backend gateway integration unless separately confirmed.
- **FR-029**: Experience content MUST NOT publish confidential employer or client information.

**Projects**

- **FR-030**: The Projects section MUST display at least three featured project cards.
- **FR-031**: Each featured project card MUST include the project name, a representative image or explicit image placeholder, a concise summary, and a clear details action.
- **FR-032**: Featured projects MUST be selected by the owner from the complete approved project inventory in `CONTENT-INVENTORY.md`, excluding EventHive, on the basis of genuine engineering evidence and owner approval, and MUST include at least three projects. The selection MUST NOT be limited to a fixed four-project candidate list. Initial prioritization is OpenCode Efficient Agent, Web Dev, Remove Console Log, and dev-xcg; other owner-approved documented projects, including Fix Your First Bug and ts-architecture-patterns where appropriate, MAY also be selected. A project MUST NOT be forced into featured selection merely to meet the minimum count.
- **FR-033**: Every featured project detail page MUST include: project name; intended users and purpose; main technology stack; brief description and problem being solved; Himel's contribution and role; how the solution works including core architecture or implementation approach; important engineering decisions and trade-offs; genuine screenshots or other project media; live project link and public GitHub repository link where available; real engineering challenges and how they were addressed; known limitations; future improvements and plans; and verifiable adoption or outcome metrics with source, exact metric label, and measurement period, omitting unsupported metrics.
- **FR-034**: The project archive MUST include additional documented projects from `CONTENT-INVENTORY.md`, excluding EventHive, with honest status descriptions, including early-stage or learning-project status where applicable.
- **FR-035**: Project media MUST be genuine project screenshots or approved repository/live-project media; stock, invented, or misleading visuals MUST NOT be used.
- **FR-036**: Live and repository links MUST be tested and MUST NOT be fabricated; links are included only where available or appropriate.
- **FR-037**: Project content MUST never invent metrics, screenshots, customers, testimonials, outcomes, project roles, or impact claims.
- **FR-038**: EventHive MUST be excluded entirely from the portfolio, including featured projects, the project archive, case studies, and related portfolio content. It MUST NOT be selected, published, linked, or otherwise represented as portfolio work.

**Engineering Lab**

- **FR-039**: The Engineering Lab MUST explain how ideas move through: Idea → Specification → Architecture → Tasks → Implementation → Verification/Tests → Independent Review → Human-Approved Deployment.
- **FR-040**: The Engineering Lab MUST explain agent responsibilities, permission boundaries, verification and quality gates, independent review, and human-controlled release.
- **FR-041**: The Engineering Lab MUST clearly distinguish implemented capabilities from planned capabilities and MUST NOT claim automation or outcomes that have not been implemented and verified.
- **FR-042**: The Engineering Lab MUST NOT present fictional dashboards, mock agent telemetry, ornamental metrics, or unsupported claims about automation.

**Stories and technical blog**

- **FR-043**: At final release, the Stories section MUST contain at least two genuine, owner-approved stories or technical posts based on actual events and experiences.
- **FR-044**: During development, when final stories have not been supplied, the Stories section MUST use clearly labelled placeholders for at least two entries and MUST NOT present placeholder text as a finished factual story. Placeholders do not satisfy the final assignment requirement.
- **FR-045**: Stories MUST NOT include fictional anecdotes, invented lessons, or outcomes that have not been verified.
- **FR-046**: Story content MUST be maintainable as structured or editable content so final genuine stories can be published without redesigning the section.

**Video résumé**

- **FR-047**: During development, when the final recording has not been supplied, the Video Résumé section MUST display an explicit placeholder and MUST NOT claim that a finished video exists. A placeholder does not satisfy the final-release requirement.
- **FR-048**: Before final release, the final Video Résumé recording MUST be embedded and published, MUST NOT exceed two minutes, MUST include Himel's designation, MUST describe the professional/work-related journey in approximately the first 30 seconds, and MUST explain key learning to date and future learning goals.
- **FR-049**: The final video MUST provide mandatory captions or a complete transcript.
- **FR-050**: The video player and transcript entry point MUST be usable with keyboard and assistive technology.

**Contact and social links**

- **FR-051**: Contact MUST include `dev.himel.0@gmail.com` with a working email link.
- **FR-052**: Contact MUST include `01600601199` with a working phone link only after the owner approves public phone display; otherwise the phone number MUST NOT be published.
- **FR-053**: WhatsApp MUST be added only after confirming the number is WhatsApp-enabled and the owner wants it linked.
- **FR-054**: Contact and social links MUST use current verified destinations from `CONTENT-INVENTORY.md` and MUST NOT use old portfolio details.
- **FR-055**: Location MAY be displayed only after the owner confirms it is intended for public display.

**Content integrity and placeholders**

- **FR-056**: Every public professional and personal claim MUST be verified against `CONTENT-INVENTORY.md`, `OPEN-QUESTIONS.md`, or recorded owner confirmation.
- **FR-057**: Every published metric MUST include its source, exact metric label, and measurement period; unsupported metrics MUST be omitted.
- **FR-058**: Npm figures MUST be labelled as user-reported peak weekly npm installs unless analytics evidence is added, and MUST NEVER be presented as unique users, active users, or user counts.
- **FR-059**: Unresolved media, metrics, stories, dates, education details, and personal facts MUST remain clear placeholders or be excluded until completed; they MUST NOT be filled with fabricated content.
- **FR-060**: All placeholders MUST be resolved or intentionally excluded before launch as required by the applicable requirement. Placeholder stories and a placeholder Video Résumé MUST NOT remain at final release.
- **FR-061**: Confidential employer or client information MUST NOT be published.

**Accessibility and responsive quality**

- **FR-062**: Interfaces MUST target WCAG 2.2 AA.
- **FR-063**: Normal text contrast MUST be at least 4.5:1; large text contrast MUST be at least 3:1.
- **FR-064**: Pointer targets MUST be at least 24x24 CSS pixels, subject to applicable WCAG exceptions.
- **FR-065**: Pages MUST use semantic headings, landmarks, accessible names, and appropriate image alternative text.
- **FR-066**: Navigation and controls MUST be keyboard-accessible with visible focus states.
- **FR-067**: The site MUST support reduced-motion preferences and MUST NOT make essential content depend on animation.
- **FR-068**: Layouts MUST work on mobile, tablet, laptop, and desktop without horizontal overflow or layout breakage.
- **FR-069**: Automated accessibility checks and manual keyboard review MUST be performed on representative pages and user-facing features before release.

**Performance**

- **FR-070**: The product MUST target Core Web Vitals: LCP ≤ 2.5 seconds, INP ≤ 200 milliseconds, and CLS ≤ 0.1.
- **FR-071**: When sufficient field data is available, performance MUST be evaluated using 75th-percentile field data separated by mobile and desktop.
- **FR-072**: Before sufficient field data exists, production-build lab measurements for representative pages MUST be run and documented.
- **FR-073**: Client-side payload and dependency cost MUST be documented and tracked during verification.
- **FR-074**: Added client-side code, dependencies, and runtime services MUST be justified by a concrete product requirement and approved during technical planning.

**Deployment and release verification**

- **FR-075**: The portfolio MUST be publicly deployed at a working URL before submission.
- **FR-076**: Production build and automated checks MUST pass before release.
- **FR-077**: The production site MUST be manually smoke-tested, including direct navigation and refresh on project detail and story pages, external links, résumé download, and contact actions.
- **FR-078**: The final release MUST satisfy every mandatory requirement and acceptance criterion in `REQUIREMENTS.md`.

### Content and Evidence Constraints

- `PRODUCT.md`, `REQUIREMENTS.md`, `CONTENT-INVENTORY.md`, `OPEN-QUESTIONS.md`, the ratified `.specify/memory/constitution.md`, and `docs/engineering/AGENT-WORKFLOW.md` are authoritative sources.
- Unknown facts remain unknown; conflicts are escalated to the owner rather than silently resolved.
- User-reported metrics are explicitly distinguished from independently verified metrics.
- No fictional project stories, testimonials, customers, screenshots, outcomes, or personal anecdotes are permitted.
- The Engineering Lab description must reflect actual implemented capabilities and may not imply a fully autonomous or fully automated engineering system.
- Development placeholders are not final content. At final release, at least two genuine, owner-approved stories and a compliant final Video Résumé must be present; placeholders do not satisfy these requirements.
- Featured projects are owner-selected from the complete approved project inventory in `CONTENT-INVENTORY.md` on the basis of genuine engineering evidence and owner approval; selection is not restricted to four fixed candidates, and no project is promoted solely to reach the minimum count.
- EventHive is excluded entirely from the portfolio, including featured projects, the project archive, case studies, and related portfolio content. It MUST NOT be published, linked, or otherwise represented as portfolio work.

### Out of Scope

- Implementing the portfolio website during this specification stage.
- Selecting or installing final dependencies or finalizing the technical stack.
- Creating implementation tasks before technical planning.
- Adding a database, authentication, CMS, admin dashboard, analytics/tracking platform, external AI API integration, AI chat feature, or backend service without a separately approved requirement.
- Building an autonomous engineering platform or claiming the Engineering Lab is fully automated.
- Adding arbitrary skill percentage meters, fictional dashboards, mock telemetry, fabricated user counts, or invented testimonials.
- Adding EventHive to the portfolio in any form, including featured projects, the project archive, case studies, or related portfolio content.
- Publishing confidential employer/client data or old contact details.
- Adding accounts, comments, newsletter subscriptions, or other engagement features without an approved product requirement.

### Key Entities

- **Professional Profile**: Name, designation, introduction, professional photograph, verified social links, résumé asset, and public contact details with approval status.
- **About Content**: Programming journey, engineering preferences, hobbies, long-term ambition, and placeholder state for unresolved personal anecdotes.
- **Skill Category**: Category name, evidence-based skills, usage context labels, and supporting project or repository evidence.
- **Education Entry**: Degree, institution, attendance/graduation status, and explicit unresolved-date placeholders.
- **Experience Entry**: Employer or engagement, role, dates or placeholder status, responsibilities, public-safe contributions, and confidentiality constraints.
- **Project**: Name, owner-approved featured/archive status, summary, media, links, intended users and purpose, technology stack, problem, contribution, solution/architecture approach, engineering decisions/trade-offs, challenges, limitations, future plans, and verified metrics.
- **Engineering Lab Content**: Workflow stages, agent roles, permission boundaries, verification gates, review process, human release controls, and implemented-versus-planned status.
- **Story/Post**: Title, genuine owner-confirmed source, owner approval status, publication state, placeholder state, and accessible story route.
- **Video Résumé**: Recording or development placeholder, publication state, duration limit, designation, journey summary, learning and future goals, captions or transcript, and accessible playback state.
- **Metric Evidence Record**: Source, exact metric label, measurement period, verification status (user-reported or independently verified), and permission to publish.
- **Placeholder**: Clearly labelled temporary content awaiting owner-supplied information. It is never presented as final evidence and never satisfies a mandatory final-release requirement where final content is required.

## Success Criteria

### Measurable Outcomes

- **SC-001**: At least three featured projects are available, selected by the owner from the complete approved project inventory in `CONTENT-INVENTORY.md`, excluding EventHive, on the basis of genuine engineering evidence and owner approval; selection is not restricted to four fixed candidates; 100% of their detail pages satisfy every required case-study field and evidence constraint.
- **SC-002**: Every mandatory capability defined in `REQUIREMENTS.md` is implemented and accessible through primary navigation or an appropriate linked section; 100% of mandatory capabilities are present, with none missing or unreachable.
- **SC-003**: Accessibility verification is P0 and release-blocking: every primary page and user-facing feature passes automated WCAG 2.2 AA checks and manual keyboard review on representative pages, with no release-blocking accessibility failure; an unresolved failure prevents final release.
- **SC-004**: The site is usable on mobile, tablet, laptop, and desktop viewports with no horizontal overflow or layout breakage.
- **SC-005**: Core Web Vitals meet the LCP ≤ 2.5 seconds, INP ≤ 200 milliseconds, and CLS ≤ 0.1 targets using 75th-percentile field data separated by mobile and desktop when sufficient data is available; before then, representative production-build lab measurements and payload/dependency costs are documented.
- **SC-006**: 100% of published metrics include a source, exact label, and measurement period, or are omitted; zero fabricated metrics, user counts, screenshots, testimonials, customers, or outcomes appear.
- **SC-007**: Before final release, at least two genuine, owner-approved stories are published; placeholders are acceptable only during development and never count toward final-release compliance; no fictional story content is published.
- **SC-008**: Before final release, the final Video Résumé is published, is no longer than two minutes, includes Himel's designation, describes the professional/work-related journey including within approximately the first 30 seconds, explains key learning to date and future learning goals, and provides mandatory captions or a complete transcript. A placeholder is acceptable only during development and does not satisfy final release.
- **SC-009**: Every external link, contact action, social link, and résumé download is verified from the production deployment; direct navigation and refresh on project detail and story pages succeed.
- **SC-010**: The Engineering Lab accurately distinguishes implemented capabilities from planned capabilities, and no fictional dashboards, telemetry, or unsupported automation claims appear.
- **SC-011**: Unconfirmed dates, education details, employment chronology, contact-display approvals, and asset gaps remain explicit placeholders or are omitted; no invented personal or professional facts appear.
- **SC-012**: The production deployment is reachable at a working public URL and passes a manual smoke test before submission.
- **SC-013**: Every mandatory requirement and acceptance criterion in `REQUIREMENTS.md`, including at least two genuine, owner-approved stories and the final compliant Video Résumé, is satisfied before final release; development placeholders are never counted as satisfying mandatory final-release requirements.
- **SC-014**: EventHive is entirely absent from the portfolio, including featured projects, the project archive, case studies, and related portfolio content; no EventHive project card, archive entry, case-study page, link, or other related portfolio content is published.

## Assumptions

- The portfolio is a public, English-language professional website for Shahadat Himel, primarily serving recruiters and hiring managers, with secondary audiences of engineering leaders, founders, collaborators, and open-source developers.
- The site is static-first and does not require user accounts, authentication, a database, a CMS, or a backend service for the initial product.
- Final media and personal content may begin as explicit placeholders and must be replaced or handled as the applicable requirements direct before launch. Placeholders are not acceptable final content where the requirements mandate a published story or final video.
- The GitHub avatar is the approved starting image unless a higher-resolution original is supplied and approved.
- The phone number and location are omitted from public display until the owner explicitly approves them; WhatsApp is optional and requires separate confirmation.
- The final résumé, final video résumé, final project screenshots, and final story content are content dependencies, not reasons to invent substitute content.
- Featured projects are selected by the owner from the complete approved project inventory in `CONTENT-INVENTORY.md` on the basis of genuine engineering evidence and owner approval. The initial priorities are OpenCode Efficient Agent, Web Dev, Remove Console Log, and dev-xcg; other owner-approved documented projects, including Fix Your First Bug and ts-architecture-patterns where appropriate, may also be considered. Selection is not restricted to exactly four candidates. EventHive is excluded entirely from the portfolio, including featured projects, the project archive, case studies, and related portfolio content. No project is forced into featured selection solely to meet the minimum count.
- Additional archive projects are shown with honest status labels and may remain supporting/archive content rather than featured case studies.
- Unresolved dates and chronology, including Dheo, TechnoNext, Cartup, and education dates, remain open questions tracked in `OPEN-QUESTIONS.md` until the owner confirms them.
- Story priorities labeled P2 or P3 reflect implementation sequencing only and do not permit omission of mandatory final-release requirements.
- The final technology stack, dependencies, deployment provider configuration, and architecture remain deferred to technical planning.
- No analytics, tracking, external AI API, or third-party data collection is required for the initial product.
