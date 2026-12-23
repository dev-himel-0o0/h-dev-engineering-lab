import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Placeholder } from "@/components/media/Placeholder";
import type { PlaceholderProps } from "@/components/media/Placeholder";

function renderPlaceholder(props: PlaceholderProps): string {
  return renderToStaticMarkup(createElement(Placeholder, props));
}

describe("Placeholder", () => {
  it("visibly renders the supplied label with an explicit placeholder marker", () => {
    const html = renderPlaceholder({ label: "Portrait photo pending owner approval" });

    expect(html).toContain('role="note"');
    expect(html).toContain(">Placeholder</span>");
    expect(html).toContain(">Portrait photo pending owner approval</span>");
    expect(html).toContain("border-dashed");
  });

  it("renders only text and never invents an image, fake URL, or reason prose", () => {
    const html = renderPlaceholder({ label: "Architecture diagram pending" });

    expect(html).not.toContain("<img");
    expect(html).not.toContain("<a ");
    expect(html).not.toContain("href=");
    expect(html).not.toContain("http");
    expect(html).not.toContain("awaiting-owner");
    expect(html).not.toContain("<script");
  });

  it("uses restrained monochrome token styling", () => {
    const html = renderPlaceholder({ label: "Synthetic placeholder" });

    expect(html).toContain("border-rule");
    expect(html).toContain("bg-paper");
    expect(html).toContain("text-ink");
    expect(html).toContain("text-muted");
    expect(html).toContain("font-mono");
    expect(html).not.toContain("gradient");
    expect(html).not.toContain("animate-");
  });

  it("keeps long labels overflow-safe and wraps anywhere", () => {
    const longLabel = "unbroken-placeholder-label-".repeat(20);
    const html = renderPlaceholder({ label: longLabel });

    expect(html).toContain(longLabel);
    expect(html).toContain("min-w-0");
    expect(html).toContain("max-w-full");
    expect(html).toContain("[overflow-wrap:anywhere]");
    expect(html).toContain("overflow-hidden");
    expect(html).not.toContain("whitespace-nowrap");
  });

  it("escapes label text and accepts an optional class name", () => {
    const html = renderPlaceholder({
      label: '<script>alert("x")</script>',
      className: "my-placeholder",
    });

    expect(html).toContain("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");
    expect(html).not.toContain("<script>");
    expect(html).toContain("my-placeholder");
  });

  it("rejects a missing or blank label", () => {
    expect(() => renderPlaceholder({ label: "" })).toThrow(/non-empty label/);
    expect(() => renderPlaceholder({ label: "   " })).toThrow(/non-empty label/);
    expect(() => renderPlaceholder({ label: undefined as unknown as string })).toThrow(
      /non-empty label/,
    );
  });
});
