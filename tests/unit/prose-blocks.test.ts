import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ProseBlocks } from "@/components/ui/ProseBlocks";
import type { ProseImageRenderer } from "@/components/ui/ProseBlocks";
import type { ImageSlot, ProseBlock } from "@/content/schema";

function renderBlocks(blocks: readonly ProseBlock[], renderImageSlot?: ProseImageRenderer) {
  return renderToStaticMarkup(createElement(ProseBlocks, { blocks, renderImageSlot }));
}

describe("ProseBlocks", () => {
  it("renders paragraph text as escaped React text without stripping technical text", () => {
    const html = renderBlocks([
      {
        type: "paragraph",
        text: 'Use Result<T, E> when LCP <= 2.5. <script>alert("x")</script>',
      },
    ]);

    expect(html).toContain("Result&lt;T, E&gt;");
    expect(html).toContain("LCP &lt;= 2.5");
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>");
  });

  it("renders exact heading levels with supplied IDs", () => {
    const html = renderBlocks([
      { type: "heading", id: "approach", level: "h2", text: "Approach" },
      { type: "heading", id: "tradeoffs", level: "h3", text: "Tradeoffs" },
    ]);

    expect(html).toContain('<h2 id="approach"');
    expect(html).toContain(">Approach</h2>");
    expect(html).toContain('<h3 id="tradeoffs"');
    expect(html).toContain(">Tradeoffs</h3>");
  });

  it("renders ordered and unordered lists with semantic list items", () => {
    const html = renderBlocks([
      { type: "list", ordered: false, items: ["First bullet", "Second bullet"] },
      { type: "list", ordered: true, items: ["First step", "Second step"] },
    ]);

    expect(html).toContain("<ul");
    expect(html).toContain("<ol");
    expect(html.match(/<li/g)).toHaveLength(4);
    expect(html).toContain(">First bullet</li>");
    expect(html).toContain(">First step</li>");
  });

  it("renders quotes with optional attribution in a semantic caption", () => {
    const withAttribution = renderBlocks([
      {
        type: "quote",
        text: "A genuine quotation.",
        attribution: "Source attribution",
      },
    ]);
    const withoutAttribution = renderBlocks([
      { type: "quote", text: "An unattributed quotation." },
    ]);

    expect(withAttribution).toContain("<blockquote");
    expect(withAttribution).toContain("<figcaption");
    expect(withAttribution).toContain("Source attribution");
    expect(withoutAttribution).toContain("<blockquote");
    expect(withoutAttribution).not.toContain("<figcaption");
  });

  it("passes complete original image slots to the figure renderer with captions", () => {
    const imageReference: ImageSlot = { kind: "image", assetId: "architecture-diagram" };
    const imagePlaceholder: ImageSlot = {
      kind: "placeholder",
      intendedKind: "image",
      label: "Architecture diagram",
      reason: "awaiting-owner-asset",
    };
    const receivedImages: ImageSlot[] = [];
    const renderImageSlot: ProseImageRenderer = (image) => {
      receivedImages.push(image);
      return createElement("span", null, `Media: ${image.kind}`);
    };

    const html = renderBlocks(
      [
        { type: "figure", image: imageReference, caption: "System architecture overview." },
        { type: "figure", image: imagePlaceholder },
      ],
      renderImageSlot,
    );

    expect(receivedImages).toHaveLength(2);
    expect(receivedImages[0]).toBe(imageReference);
    expect(receivedImages[1]).toBe(imagePlaceholder);
    expect(html).toContain("<figure");
    expect(html).toContain("Media: image");
    expect(html).toContain("Media: placeholder");
    expect(html).toContain("<figcaption");
    expect(html).toContain("System architecture overview.");
  });

  it("fails explicitly when rendering a figure without an image renderer", () => {
    const image: ImageSlot = { kind: "image", assetId: "missing-renderer" };

    expect(() => renderBlocks([{ type: "figure", image }])).toThrow(/renderImageSlot/);
  });

  it("does not require an image renderer for prose without figures", () => {
    expect(() => renderBlocks([{ type: "paragraph", text: "No figure here." }])).not.toThrow();
  });

  it("renders all five variants in source order", () => {
    const image: ImageSlot = { kind: "image", assetId: "fifth-image" };
    const html = renderBlocks(
      [
        { type: "paragraph", text: "First paragraph." },
        { type: "heading", id: "second-heading", level: "h2", text: "Second heading." },
        { type: "list", ordered: false, items: ["Third item."] },
        { type: "quote", text: "Fourth quote." },
        { type: "figure", image, caption: "Fifth caption." },
      ],
      () => createElement("span", null, "Fifth media."),
    );

    const markerPositions = [
      "First paragraph.",
      "Second heading.",
      "Third item.",
      "Fourth quote.",
      "Fifth media.",
      "Fifth caption.",
    ].map((marker) => html.indexOf(marker));

    expect(markerPositions.every((position) => position >= 0)).toBe(true);
    expect(markerPositions).toEqual([...markerPositions].sort((left, right) => left - right));
  });

  it("throws on an unexpected runtime block variant", () => {
    const unknownBlock = { type: "table", rows: [] } as unknown as ProseBlock;

    expect(() => renderBlocks([unknownBlock])).toThrow(/Unsupported prose block/);
  });
});
