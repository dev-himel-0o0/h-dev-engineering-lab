import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import NotFoundPage from "@/app/not-found";

function renderNotFoundPage(): string {
  return renderToStaticMarkup(createElement(NotFoundPage));
}

describe("NotFoundPage", () => {
  it("renders a semantic main landmark that the skip link can focus", () => {
    const html = renderNotFoundPage();

    expect(html.match(/<main/g)).toHaveLength(1);
    expect(html).toMatch(/<main[^>]*id="main-content"[^>]*tabindex="-1"/);
    expect(html).toMatch(/<main[^>]*aria-labelledby="not-found-heading"/);
    expect(html).toContain('<h1 id="not-found-heading"');
    expect(html).toContain(">Page not found</h1>");
  });

  it("explains the situation and provides an accessible native home link", () => {
    const html = renderNotFoundPage();

    expect(html).toContain("The address may be mistyped, or the page may have moved.");
    expect(html).toMatch(/<a[^>]*href="\/"[^>]*>Return to the home page<\/a>/);
    expect(html).not.toContain("target=");
    expect(html).not.toContain("rel=");
  });

  it("does not duplicate the root shell or add non-static content", () => {
    const html = renderNotFoundPage();

    expect(html).not.toContain("<header");
    expect(html).not.toContain("<footer");
    expect(html).not.toContain("Skip to main content");
    expect(html).not.toContain("<script");
    expect(html).not.toContain("<img");
    expect(html).not.toContain("<svg");
  });

  it("uses responsive monochrome tokens and a focus-friendly link treatment", () => {
    const html = renderNotFoundPage();

    expect(html).toContain("max-w-container");
    expect(html).toContain("px-[var(--space-gutter)]");
    expect(html).toContain("py-[var(--space-section)]");
    expect(html).toContain("border-rule");
    expect(html).toContain("font-serif");
    expect(html).toContain("min-h-11");
    expect(html).not.toContain("outline-none");
    expect(html).not.toContain("outline-hidden");
    expect(html).not.toContain("gradient");
    expect(html).not.toContain("animate-");
  });
});
