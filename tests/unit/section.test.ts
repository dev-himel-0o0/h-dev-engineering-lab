import { createElement } from "react";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Section } from "@/components/ui/Section";
import type { SectionProps } from "@/components/ui/Section";

function renderSection(props: SectionProps, ...children: ReactNode[]) {
  return renderToStaticMarkup(createElement(Section, props, ...children));
}

describe("Section", () => {
  it("renders a native section landmark associated with its heading", () => {
    const html = renderSection({ id: "projects", heading: "Projects" });

    expect(html).toContain('<section id="projects"');
    expect(html).toContain('aria-labelledby="projects-heading"');
    expect(html).toContain('<h2 id="projects-heading"');
    expect(html).toContain(">Projects</h2>");
  });

  it("renders optional eyebrow and description text", () => {
    const html = renderSection({
      id: "about",
      heading: "About",
      eyebrow: "Profile",
      description: "Background, interests, and engineering approach.",
    });

    expect(html).toContain(">Profile</p>");
    expect(html).toContain(">Background, interests, and engineering approach.</p>");
  });

  it("omits optional eyebrow and description content when not provided", () => {
    const html = renderSection({ id: "contact", heading: "Contact" });

    expect(html).toContain(">Contact</h2>");
    expect(html).not.toContain("<p");
  });

  it("renders children in source order", () => {
    const html = renderSection(
      { id: "experience", heading: "Experience" },
      createElement("p", { key: "first" }, "First child"),
      createElement("p", { key: "second" }, "Second child"),
    );

    const firstChildIndex = html.indexOf("First child");
    const secondChildIndex = html.indexOf("Second child");

    expect(firstChildIndex).toBeGreaterThan(-1);
    expect(secondChildIndex).toBeGreaterThan(firstChildIndex);
  });

  it("uses shared container, spacing, and typography styling", () => {
    const html = renderSection({ id: "skills", heading: "Skills" });

    expect(html).toContain("py-[var(--space-section)]");
    expect(html).toContain("max-w-container");
    expect(html).toContain("px-[var(--space-gutter)]");
    expect(html).toContain("font-serif");
  });
});
