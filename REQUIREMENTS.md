# Himel Engineering Lab — Portfolio Requirements

> Source of truth for implementation and acceptance testing. Derived from the supplied portfolio assignment and expanded into verifiable checks.

## Priority definitions

- **P0 — Mandatory:** required by the assignment or essential for a valid submission.
- **P1 — Important:** strengthens credibility, usability, or quality.
- **P2 — Optional:** useful polish that must not delay mandatory work.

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
Each featured project page includes:
- Project name.
- Main technology stack.
- Brief description and problem being solved.
- Himel's contribution and role.
- Live project link where available.
- Public GitHub repository link where appropriate.
- Genuine development challenges and how they were addressed.
- Potential improvements and future plans.

### PROJ-003 — Project evidence integrity (P0)
- Use actual repository documentation, product pages, screenshots, and links.
- Distinguish user-reported metrics from independently verified metrics.
- Include source, exact metric label, and measurement period for metrics where available.
- Never fabricate a live link, user count, testimonial, project role, or impact claim.
- Do not present npm install/download counts as unique users or active users.

**Acceptance:** Every project card opens the correct detail page; every external link is tested; claims are traceable to evidence or explicitly labelled as user-provided.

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

### A11Y-001 — Accessibility baseline (P1)
- Semantic headings and landmarks.
- Keyboard-accessible navigation and controls.
- Visible focus states.
- Appropriate image alt text.
- Reduced-motion support.
- Captions or transcript for the video résumé.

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
- Provide captions or a transcript where possible.
- Use a placeholder until the final recording is supplied.

## 15. Hosting and release

### DEPLOY-001 — Public deployment (P0)
- Host the website and provide a working public URL.
- Configure production build and deployment checks.
- Verify the exact live URL manually before submission.
- Test direct navigation to project detail and story pages, including refreshes.
- Check external links and résumé download from production.

## 16. Quality gates

### QA-001 — Automated verification (P1)
- TypeScript typecheck.
- Lint and formatting checks.
- Production build.
- Unit tests for non-trivial logic and content validation.
- Playwright smoke tests for navigation, responsive layout, project details, stories, and contact actions.
- Accessibility checks on representative pages.

### QA-002 — Content verification (P0)
- Verify every date, employer, project name, technology, metric, and public link.
- Confirm all placeholders are replaced or intentionally excluded before launch.
- Confirm phone number and email are intended for public display.
