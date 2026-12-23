import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ResponsiveImage } from "@/components/media/ResponsiveImage";
import type { ResponsiveImageProps } from "@/components/media/ResponsiveImage";
import type { ImageAsset } from "@/content/schema";

function createImageAsset(overrides: Partial<ImageAsset> = {}): ImageAsset {
  return {
    id: "project-shot",
    kind: "image",
    path: "/media/images/project-shot.png",
    mimeType: "image/png",
    width: 1200,
    height: 800,
    alt: { decorative: false, alt: "Project interface overview" },
    source: { kind: "owner-supplied" },
    ...overrides,
  };
}

function renderImage(props: ResponsiveImageProps): string {
  return renderToStaticMarkup(createElement(ResponsiveImage, props))
    .replaceAll("srcSet=", "srcset=")
    .replaceAll("fetchPriority=", "fetchpriority=");
}

describe("ResponsiveImage", () => {
  it("renders ordered AVIF and WebP sources followed by a native fallback img", () => {
    const html = renderImage({
      asset: createImageAsset(),
      sizes: "(min-width: 768px) 48rem, 100vw",
    });

    const pictureIndex = html.indexOf("<picture");
    const avifIndex = html.indexOf('type="image/avif"');
    const webpIndex = html.indexOf('type="image/webp"');
    const imgIndex = html.indexOf("<img");

    expect(pictureIndex).toBe(0);
    expect(avifIndex).toBeGreaterThan(pictureIndex);
    expect(webpIndex).toBeGreaterThan(avifIndex);
    expect(imgIndex).toBeGreaterThan(webpIndex);
    expect(html).not.toContain("/_next/image");
    expect(html).not.toContain("<script");
  });

  it("uses width-descriptor srcsets, shared sizes, and direct static paths", () => {
    const html = renderImage({
      asset: createImageAsset(),
      sizes: "(min-width: 768px) 48rem, 100vw",
    });

    expect(html).toContain(
      'srcset="/media/images/generated/project-shot-320.avif 320w, /media/images/generated/project-shot-480.avif 480w, /media/images/generated/project-shot-640.avif 640w, /media/images/generated/project-shot-768.avif 768w, /media/images/generated/project-shot-960.avif 960w, /media/images/generated/project-shot-1200.avif 1200w"',
    );
    expect(html).toContain(
      'srcset="/media/images/generated/project-shot-320.webp 320w, /media/images/generated/project-shot-480.webp 480w, /media/images/generated/project-shot-640.webp 640w, /media/images/generated/project-shot-768.webp 768w, /media/images/generated/project-shot-960.webp 960w, /media/images/generated/project-shot-1200.webp 1200w"',
    );
    expect(html).toContain(
      'srcset="/media/images/generated/project-shot-320.png 320w, /media/images/generated/project-shot-480.png 480w, /media/images/generated/project-shot-640.png 640w, /media/images/generated/project-shot-768.png 768w, /media/images/generated/project-shot-960.png 960w, /media/images/generated/project-shot-1200.png 1200w"',
    );
    expect(html.match(/sizes="\(min-width: 768px\) 48rem, 100vw"/g)).toHaveLength(3);
    expect(html).toContain('src="/media/images/project-shot.png"');
    expect(html).not.toContain("/_next/image");
    expect(html).not.toContain("/media/images/generated/project-shot-1280");
    expect(html).not.toContain("/media/images/generated/project-shot-1920");
  });

  it("renders explicit dimensions and exact informative alternative text", () => {
    const html = renderImage({
      asset: createImageAsset({
        width: 640,
        height: 360,
        alt: { decorative: false, alt: 'Diagram of <Result<T, E>> & "error" flow' },
      }),
      sizes: "100vw",
    });

    expect(html).toContain('width="640"');
    expect(html).toContain('height="360"');
    expect(html).toContain(
      'alt="Diagram of &lt;Result&lt;T, E&gt;&gt; &amp; &quot;error&quot; flow"',
    );
  });

  it("renders an explicitly empty alt for decorative images", () => {
    const html = renderImage({
      asset: createImageAsset({
        alt: { decorative: true, alt: "" },
      }),
      sizes: "100vw",
    });

    expect(html).toContain('alt=""');
  });

  it("rejects malformed alt contracts and invalid image assets", () => {
    const invalidDecorativeAsset = createImageAsset({
      alt: { decorative: true, alt: "Should be empty" } as unknown as ImageAsset["alt"],
    });
    const missingAltAsset = {
      ...createImageAsset(),
      alt: undefined,
    } as unknown as ImageAsset;

    expect(() => renderImage({ asset: invalidDecorativeAsset, sizes: "100vw" })).toThrow(
      /valid ImageAsset/,
    );
    expect(() => renderImage({ asset: missingAltAsset, sizes: "100vw" })).toThrow(
      /valid ImageAsset/,
    );
  });

  it("defaults to native lazy loading and async decoding", () => {
    const html = renderImage({ asset: createImageAsset(), sizes: "100vw" });

    expect(html).toContain('loading="lazy"');
    expect(html).toContain('decoding="async"');
    expect(html).not.toContain('fetchpriority="high"');
    expect(html).not.toContain('loading="eager"');
  });

  it("supports explicit eager loading and high fetch priority", () => {
    const explicitHtml = renderImage({
      asset: createImageAsset(),
      sizes: "100vw",
      loading: "eager",
      fetchPriority: "high",
    });
    const priorityHtml = renderImage({
      asset: createImageAsset(),
      sizes: "100vw",
      loading: "lazy",
      priority: true,
    });

    expect(explicitHtml).toContain('loading="eager"');
    expect(explicitHtml).toContain('fetchpriority="high"');
    expect(priorityHtml).toContain('loading="eager"');
    expect(priorityHtml).toContain('fetchpriority="high"');
    expect(priorityHtml).not.toContain('loading="lazy"');
  });

  it("rejects a missing or blank sizes value", () => {
    expect(() => renderImage({ asset: createImageAsset(), sizes: "" })).toThrow(/sizes/);
    expect(() => renderImage({ asset: createImageAsset(), sizes: "   " })).toThrow(/sizes/);
  });

  it("keeps caller classes and updates the source fallback for WebP assets", () => {
    const html = renderImage({
      asset: createImageAsset({
        id: "webp-project",
        path: "/media/images/webp-project.webp",
        mimeType: "image/webp",
        width: 320,
        height: 180,
      }),
      sizes: "100vw",
      className: "rounded-[var(--radius-sm)]",
    });

    expect(html).toContain('src="/media/images/webp-project.webp"');
    expect(html).toContain('srcset="/media/images/generated/webp-project-320.webp 320w"');
    expect(html).toContain("rounded-[var(--radius-sm)]");
    expect(html).toContain("block h-auto max-w-full");
  });
});
