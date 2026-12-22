import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { TagList } from "@/components/ui/TagList";

function renderTagList(items: readonly string[], label?: string) {
  return renderToStaticMarkup(createElement(TagList, { items, label }));
}

describe("TagList", () => {
  it("renders a semantic list with an accessible label and multiple items", () => {
    const html = renderTagList(["TypeScript", "React"], "Technologies");

    expect(html).toContain("<ul");
    expect(html).toContain('role="list"');
    expect(html).toContain('aria-label="Technologies"');
    expect(html.match(/<li/g)).toHaveLength(2);
    expect(html).toContain(">TypeScript</li>");
    expect(html).toContain(">React</li>");
  });

  it("omits the accessible label when no label is supplied", () => {
    const html = renderTagList(["TypeScript"]);

    expect(html).toContain("<ul");
    expect(html).not.toContain("aria-label");
  });

  it("renders nothing for an empty array", () => {
    expect(renderTagList([])).toBe("");
  });

  it("renders duplicate labels with unique keys and no React warnings", () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);

    try {
      const html = renderTagList(["TypeScript", "TypeScript"]);

      expect(html.match(/<li/g)).toHaveLength(2);
      expect(html.match(/TypeScript/g)).toHaveLength(2);
      expect(errorSpy).not.toHaveBeenCalled();
    } finally {
      errorSpy.mockRestore();
    }
  });

  it("uses overflow-safe styling for long labels", () => {
    const longLabel = "very-long-technology-label-without-spaces-".repeat(8);
    const html = renderTagList([longLabel], "Long labels");

    expect(html).toContain(longLabel);
    expect(html).toContain("min-w-0");
    expect(html).toContain("max-w-full");
    expect(html).toContain("[overflow-wrap:anywhere]");
    expect(html).not.toContain("whitespace-nowrap");
  });
});
