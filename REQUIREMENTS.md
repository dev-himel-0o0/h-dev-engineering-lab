# Himel Engineering Lab — Portfolio Requirements

> Source of truth for implementation and acceptance testing. Derived from the supplied portfolio assignment and expanded into verifiable checks.

## Priority definitions

- **P0 — Mandatory:** required by the assignment, constitution, or essential for a valid submission; release-blocking.
- **P1 — Important:** strengthens credibility, usability, or quality.
- **P2 — Optional:** useful polish that must not delay mandatory work.

Accessibility (`A11Y-001`), automated verification (`QA-001`), content verification (`QA-002`), and performance (`PERF-001`) are P0 release-blocking requirements.

## 1. Navigation

### NAV-001 — Responsive navigation (P0)
- Provide navigation to all primary portfolio areas.
- Desktop navigation must be clear and usable without obscuring content.
- Mobile navigation must use accessible open/close behavior.
- Navigation must work with keyboard and pointer input.
- Indicate the current page or active section where appropriate.

**Acceptance:** Verify every destination on desktop, tablet, and mobile; verify keyboard operation and no horizontal overflow.

## 2. Hero and identity

### ID-001 — Professional designation (P0)
- Display **Full-Stack Software Engineer** prominently.
- Include a concise introduction focused on practical problem-solving, developer tools, full-stack engineering, and AI-native workflows.

### ID-002 — Professional photo (P0)
- Use Himel's GitHub profile image as the initial source.
- Apply a visual treatment consistent with the portfolio theme without changing identity or making the photo misleading.
- Use a suitable crop, resolution, and accessible alt text.
- Replace with a higher-resolution original if the avatar is insufficient for the final design.

### ID-003 — Résumé action (P0)
- Display a clearly visible résumé button in the hero.
- During the placeholder stage, it may remain clickable as permitted by the assignment.
- Before final release, connect it to the approved résumé PDF so visitors can view or download it in one action.

**Acceptance:** At submission, the button opens or downloads the correct, current PDF; no dead or empty link is allowed.

## 3. Social links

### SOC-001 — Professional social links (P0)
- Include GitHub: `https://github.com/dev-himel-0o0`.
- Include LinkedIn: `https://www.linkedin.com/in/dev-himel`.
- Include other relevant platforms only when supplied and verified.

**Acceptance:** Test each link and verify the destination identity.

## 4. About

### ABOUT-001 — Programming journey and personality (P0)
- Explain that Himel's programming journey began at university and programming became a lasting passion.
- Explain his preference for solving practical problems and reducing repetitive friction for other developers.
- Include hobbies: cooking, traveling, and teaching.
- Include his ambition to become an excellent engineer whose work has meaningful impact at scale and eventually build his own company.
- Keep the copy authentic and based on Himel's actual experiences.

## 5. Skills

### SKILL-001 — Categorized skill presentation (P0)
- Present skills in a clear graphical layout.
- Initial evidence-based categories: Languages; Frontend; Backend; Data and Infrastructure; Testing and Delivery; AI Engineering.
- Use technology names and project evidence rather than arbitrary percentage meters.
- Do not imply expert-level proficiency for every technology listed in the GitHub profile.

**Acceptance:** Every displayed technology is supported by supplied experience or a public repository; categories remain readable on mobile.

## 6. Education

### EDU-001 — Educational qualification (P0 where applicable)
- Include **Bachelor of Science in Computer Science and Engineering (BSc in CSE)**.
- Institution: **University of Asia Pacific**.
- Attendance and graduation dates remain to be confirmed.
- Do not invent GPA, awards, or coursework.

## 7. Experience

### EXP-001 — Professional experience (P0)
- Include **Dheo** as the delivery-service company where Himel completed a three-month Software Engineer Internship in 2022; exact dates remain unconfirmed.
- Include **TechnoNext** as employer with the title **Software Engineer**.
- Record **13 March 2022** as the user-supplied TechnoNext date, but confirm whether this is the joining date before publishing it as a start date.
- Describe the work as primarily frontend engineering across multiple project surfaces.
- Describe **Cartup.com** as a project/engagement associated with the TechnoNext role, subject to confirming the exact employment/client arrangement.
- Himel reports a Cartup engagement lasting **4 years and 5 months**.
- User-described frontend work includes the customer-facing site UI, product pages, admin dashboard, payment-gateway UI, and other related interfaces.
- Do not imply ownership of payment processing or backend gateway integration unless separately confirmed.
- Exclude confidential employer/client information.

**Acceptance:** Confirm dates, employment status, role titles, project relationship, and public-safe contributions before résumé publication.

## 8. Projects

### PROJ-001 — Featured project cards (P0)
- Show at least three featured projects in card format.
- Each card includes project name, representative image, concise summary, and a clear details action.
- Initial candidates: OpenCode Efficient Agent, Web Dev, Remove Console Log, and dev-xcg.

### PROJ-002 — Dedicated project detail pages (P0)
Each featured project detail page includes:
- Project name.
- Intended users and purpose.
- Main technology stack.
- Brief description and problem being solved.
- Himel's contribution and role.
- How the solution works, including its core architecture or implementation approach.
- Important engineering decisions and trade-offs.
- Genuine project screenshots or other project media.
- Live project link and public GitHub repository link, where available.
- Real engineering challenges and how they were addressed.
- Known limitations.
- Future improvements and plans.
- Verifiable adoption or outcome metrics with source, exact metric label, and measurement period; omit metrics without this evidence.
- Never invent metrics, screenshots, customers, or project outcomes.

**Acceptance:** Every featured project detail page explains how the solution works, its core architecture or implementation approach, and its important engineering decisions and trade-offs.

### PROJ-003 — Project evidence integrity (P0)
- Use actual repository documentation, product pages, screenshots, and links.
- Distinguish user-reported metrics from independently verified metrics.
- Require every published metric to include its source, exact metric label, and measurement period; omit unsupported metrics.
- Never fabricate a live link, metric, screenshot, customer, testimonial, project role, or impact claim.
- Do not present npm install/download counts as unique users or active users.
- Label npm figures as user-reported peak weekly npm installs unless analytics evidence is added.

**Acceptance:** Every project card opens the correct detail page with all fields above; every external link is tested; every claim and metric is traceable to evidence or explicitly labelled as user-provided, or is omitted.

## 9. Contact

### CONTACT-001 — Direct contact information (P0)
- Email: `dev.himel.0@gmail.com` with a working `mailto:` link.
- Phone: `01600601199` with a working `tel:` link, subject to final public-display approval.
- WhatsApp is optional; add only after confirming the number is WhatsApp-enabled and Himel wants it linked.

## 10. Footer

### FOOTER-001 — Footer (P2)
- Include compact copyright, navigation, and selected social links.
- Avoid excessive duplication or distraction.

## 11. Stories / blog

### STORY-001 — At least two real-life stories (P0)
- Publish at least two stories based on actual events and experiences.
- Candidate themes include building tools that remove daily developer friction, making first open-source contributions easier, and lessons from building an AI model-selection plugin.
- Do not write fictional anecdotes or imply outcomes that have not been verified.
- Keep stories editable as MDX or structured content.

## 12. Responsive design and visual quality

### UI-001 — Responsive, clean UI (P0)
- Support mobile, tablet, laptop, and desktop.
- Use a cohesive premium visual system.
- Ensure readable typography, spacing, color contrast, and touch targets.
- Avoid horizontal overflow and layout breakage.

### A11Y-001 — Accessibility baseline (P0, release-blocking)
- Target WCAG 2.2 AA.
- Normal text contrast >= 4.5:1.
- Large text contrast >= 3:1.
- Pointer target size >= 24x24 CSS pixels, subject to applicable WCAG exceptions.
- Semantic headings, landmarks, and accessible names.
- Keyboard-accessible navigation and controls with visible focus states.
- Reduced-motion support; essential content does not depend on animation.
- Appropriate image alt text.
- Mandatory captions or a complete transcript for the video résumé.
- Automated accessibility checks and manual keyboard review on representative pages and user-facing features.

**Acceptance:** Automated accessibility checks pass for WCAG 2.2 AA criteria; manual keyboard review confirms navigation, focus visibility, and interactive controls; measured contrast ratios and pointer target sizes meet the criteria above or documented applicable WCAG exceptions; reduced-motion behavior is verified.

## 13. Differentiating section

### LAB-001 — AI-native Engineering Lab (P0)
- Build a distinctive section explaining Himel's AI-native engineering approach.
- Show the intended flow: idea → specification → architecture → tasks → implementation → tests → independent review → human-approved release.
- Explain agent responsibilities, boundaries, and quality gates.
- Be transparent about what is implemented versus planned.
- Avoid ornamental dashboards or fictional agent telemetry.

## 14. Video résumé

### VIDEO-001 — Video résumé (P0)
- Embed a video no longer than two minutes.
- Include designation.
- Describe the work-related journey in approximately the first 30 seconds.
- Explain key learning to date and future learning goals.
- Provide mandatory captions or a complete transcript for the video résumé.
- Use a placeholder until the final recording is supplied.

## 15. Hosting and release

### DEPLOY-001 — Public deployment (P0)
- Host the website and provide a working public URL.
- Configure production build and deployment checks.
- Verify the exact live URL manually before submission.
- Test direct navigation to project detail and story pages, including refreshes.
- Check external links and résumé download from production.

## 16. Quality gates

### PERF-001 — Performance (P0, release-blocking)
- Target Core Web Vitals:
  - LCP <= 2.5 seconds.
  - INP <= 200 milliseconds.
  - CLS <= 0.1.
- Use field data at the 75th percentile, separated by mobile and desktop, when sufficient data becomes available.
- Until sufficient field data is available, require production-build lab measurements for representative pages and document the results.
- Record JavaScript payload and dependency cost in the technical plan and track it in verification.

**Acceptance:** Production-build lab measurements are run and documented before launch; 75th-percentile field data separated by mobile and desktop meets the Core Web Vitals targets when sufficient field data is available; JavaScript payload and dependency cost are recorded in the technical plan and reported in verification.

### QA-001 — Automated verification (P0, release-blocking)
- TypeScript typecheck.
- Lint and formatting checks.
- Production build.
- Unit tests for non-trivial logic and content validation.
- Playwright smoke tests for navigation, responsive layout, project details, stories, and contact actions.
- Accessibility checks against WCAG 2.2 AA, including automated checks and manual keyboard review.
- Performance verification using production-build lab measurements against the LCP, INP, and CLS targets, with documented JavaScript payload and dependency cost.

### QA-002 — Content verification (P0, release-blocking)
- Verify all public professional and personal claims against `CONTENT-INVENTORY.md`, `OPEN-QUESTIONS.md`, or recorded owner confirmation:
  - Professional designation and employment dates.
  - Employers and role titles.
  - Responsibilities and achievements.
  - Education.
  - Project names and technology claims.
  - Social and contact details.
  - Personal stories and public claims.
  - Metric labels, measurement periods, and evidence sources.
- Confirm no confidential employer/client information or old contact information is published.
- Require every public metric to have a source, exact label, and measurement period; omit unsupported metrics.
- Confirm all placeholders are replaced or intentionally excluded before launch.
- Confirm phone number and email are intended for public display.
