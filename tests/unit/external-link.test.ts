import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ExternalLink } from "@/components/ui/ExternalLink";
import type { ExternalLinkProps } from "@/components/ui/ExternalLink";
import type { HttpsUrl } from "@/content/schema";

function renderExternalLink(href: HttpsUrl, text: string) {
  const props: ExternalLinkProps = { href, children: text };

  return renderToStaticMarkup(createElement(ExternalLink, props));
}

describe("ExternalLink", () => {
  it("renders a native same-tab anchor with an HTTPS href and link text", () => {
    const html = renderExternalLink("https://github.com/dev-himel-0o0", "GitHub profile");

    expect(html).toContain('<a href="https://github.com/dev-himel-0o0"');
    expect(html).toContain(">GitHub profile</a>");
    expect(html).not.toContain("target=");
    expect(html).not.toContain("rel=");
  });

  it("uses visible link styling without suppressing focus-visible outlines", () => {
    const html = renderExternalLink("https://example.com/resource", "Example resource");

    expect(html).toContain("text-ink");
    expect(html).toContain("underline");
    expect(html).toContain("underline-offset-4");
    expect(html).not.toContain("outline-none");
    expect(html).not.toContain("outline-hidden");
  });

  it("uses overflow-safe styling for long labels and URLs", () => {
    const longHref = `https://example.com/${"long-segment-".repeat(20)}`;
    const longLabel = "Long external link label ".repeat(12);
    const html = renderExternalLink(longHref, longLabel);

    expect(html).toContain(longHref);
    expect(html).toContain(longLabel);
    expect(html).toContain("[overflow-wrap:anywhere]");
    expect(html).not.toContain("whitespace-nowrap");
  });

  it("rejects unsupported URL schemes at runtime", () => {
    const invalidHrefs = [
      "http://example.com",
      "javascript:alert(1)",
      "mailto:person@example.com",
      "/media/resume.pdf",
      "https://",
    ];

    for (const href of invalidHrefs) {
      expect(() => renderExternalLink(href, "Unsupported link")).toThrow(/valid HTTPS URL/);
    }
  });
});
