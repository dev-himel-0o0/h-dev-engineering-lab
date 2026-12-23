import { describe, expect, it } from "vitest";

import type { ImageAsset, ImageSlot, MediaAsset, VideoAsset } from "@/content/schema";
import {
  GENERATED_IMAGE_PUBLIC_DIRECTORY,
  GENERATED_IMAGE_WORKSPACE_DIRECTORY,
  RESPONSIVE_IMAGE_WIDTHS,
  buildImageSrcSet,
  findImageAsset,
  getGeneratedImageExtension,
  getGeneratedImageFileName,
  getGeneratedImagePublicPath,
  getOutputFormatsForMimeType,
  getResponsiveImageSources,
  getScaledImageHeight,
  getTargetImageWidths,
  requireImageAsset,
  resolveImageSlot,
  selectImageAssets,
} from "@/lib/media";

function createImageAsset(overrides: Partial<ImageAsset> = {}): ImageAsset {
  return {
    id: "hero-image",
    kind: "image",
    path: "/media/images/hero-image.png",
    mimeType: "image/png",
    width: 400,
    height: 200,
    alt: { decorative: false, alt: "Synthetic responsive image" },
    source: { kind: "owner-supplied" },
    ...overrides,
  };
}

function createVideoAsset(): VideoAsset {
  return {
    id: "video-resume",
    kind: "video",
    path: "/media/video/resume.mp4",
    mimeType: "video/mp4",
    width: 1920,
    height: 1080,
    durationSeconds: 90,
    source: { kind: "owner-supplied" },
  };
}

describe("responsive image configuration", () => {
  it("centralizes ascending, unique, positive widths", () => {
    expect(RESPONSIVE_IMAGE_WIDTHS.length).toBeGreaterThan(0);
    expect([...RESPONSIVE_IMAGE_WIDTHS].sort((left, right) => left - right)).toEqual([
      ...RESPONSIVE_IMAGE_WIDTHS,
    ]);
    expect(new Set(RESPONSIVE_IMAGE_WIDTHS).size).toBe(RESPONSIVE_IMAGE_WIDTHS.length);
    expect(RESPONSIVE_IMAGE_WIDTHS.every((width) => Number.isInteger(width) && width > 0)).toBe(
      true,
    );
    expect(GENERATED_IMAGE_PUBLIC_DIRECTORY).toBe("/media/images/generated");
    expect(GENERATED_IMAGE_WORKSPACE_DIRECTORY).toBe("public/media/images/generated");
  });

  it("never upscales and always includes the source width", () => {
    expect(getTargetImageWidths(300)).toEqual([300]);
    expect(getTargetImageWidths(400)).toEqual([320, 400]);
    expect(getTargetImageWidths(640)).toEqual([320, 480, 640]);
    expect(getTargetImageWidths(1000)).toEqual([320, 480, 640, 768, 960, 1000]);
    expect(getTargetImageWidths(1280)).toEqual([320, 480, 640, 768, 960, 1280]);
    expect(getTargetImageWidths(2500)).toEqual([...RESPONSIVE_IMAGE_WIDTHS, 2500]);
  });

  it("rejects invalid widths instead of producing unsafe paths", () => {
    for (const width of [0, -1, 1.5, Number.NaN]) {
      expect(() => getTargetImageWidths(width)).toThrow(/positive integer/);
    }

    expect(() => getGeneratedImageFileName("hero-image", 0, "avif")).toThrow(/positive integer/);
    expect(() => getGeneratedImageFileName("../escape", 320, "avif")).toThrow(
      /Invalid image asset id/,
    );
    expect(() => getGeneratedImageFileName("Hero_Image", 320, "avif")).toThrow(
      /Invalid image asset id/,
    );
  });

  it("scales heights proportionally with integer rounding and refuses enlargement", () => {
    expect(getScaledImageHeight(400, 200, 320)).toBe(160);
    expect(getScaledImageHeight(100, 33, 30)).toBe(10);
    expect(getScaledImageHeight(7, 5, 4)).toBe(3);
    expect(getScaledImageHeight(320, 1, 320)).toBe(1);

    expect(() => getScaledImageHeight(400, 200, 480)).toThrow(/must not exceed/);
    expect(() => getScaledImageHeight(400, 0, 320)).toThrow(/positive integer/);
  });

  it("maps formats to canonical extensions and output lists", () => {
    expect(getGeneratedImageExtension("avif")).toBe("avif");
    expect(getGeneratedImageExtension("webp")).toBe("webp");
    expect(getGeneratedImageExtension("jpeg")).toBe("jpg");
    expect(getGeneratedImageExtension("png")).toBe("png");

    expect(getGeneratedImageFileName("hero-image", 320, "jpeg")).toBe("hero-image-320.jpg");
    expect(getGeneratedImagePublicPath("hero-image", 320, "webp")).toBe(
      "/media/images/generated/hero-image-320.webp",
    );

    expect(getOutputFormatsForMimeType("image/jpeg")).toEqual(["avif", "webp", "jpeg"]);
    expect(getOutputFormatsForMimeType("image/png")).toEqual(["avif", "webp", "png"]);
    expect(getOutputFormatsForMimeType("image/avif")).toEqual(["avif", "webp"]);
    expect(getOutputFormatsForMimeType("image/webp")).toEqual(["avif", "webp"]);
  });

  it("builds ordered width-descriptor srcsets for AVIF, WebP, and source fallback", () => {
    const asset = createImageAsset();
    const sources = getResponsiveImageSources(asset);

    expect(sources.widths).toEqual([320, 400]);
    expect(sources.avif.type).toBe("image/avif");
    expect(sources.avif.srcSet).toBe(
      "/media/images/generated/hero-image-320.avif 320w, /media/images/generated/hero-image-400.avif 400w",
    );
    expect(sources.webp.type).toBe("image/webp");
    expect(sources.webp.srcSet).toBe(
      "/media/images/generated/hero-image-320.webp 320w, /media/images/generated/hero-image-400.webp 400w",
    );
    expect(sources.fallback.type).toBe("image/png");
    expect(sources.fallback.src).toBe("/media/images/hero-image.png");
    expect(sources.fallback.srcSet).toBe(
      "/media/images/generated/hero-image-320.png 320w, /media/images/generated/hero-image-400.png 400w",
    );
    expect(sources.avif.candidates).toEqual([
      { url: "/media/images/generated/hero-image-320.avif", width: 320 },
      { url: "/media/images/generated/hero-image-400.avif", width: 400 },
    ]);
    expect(buildImageSrcSet(sources.webp.candidates)).toBe(sources.webp.srcSet);
  });

  it("reuses modern derivatives as fallback URLs for AVIF and WebP sources", () => {
    const avifSources = getResponsiveImageSources(
      createImageAsset({
        id: "avif-source",
        path: "/media/images/avif-source.avif",
        mimeType: "image/avif",
        width: 320,
        height: 180,
      }),
    );
    const webpSources = getResponsiveImageSources(
      createImageAsset({
        id: "webp-source",
        path: "/media/images/webp-source.webp",
        mimeType: "image/webp",
        width: 320,
        height: 180,
      }),
    );

    expect(avifSources.fallback.type).toBe("image/avif");
    expect(avifSources.fallback.srcSet).toBe(avifSources.avif.srcSet);
    expect(webpSources.fallback.type).toBe("image/webp");
    expect(webpSources.fallback.srcSet).toBe(webpSources.webp.srcSet);
  });
});

describe("image asset lookup", () => {
  const image = createImageAsset({ id: "portrait", path: "/media/images/portrait.png" });
  const video = createVideoAsset();
  const mediaAssets: readonly MediaAsset[] = [video, image];

  it("selects and looks up image entries while ignoring non-image media", () => {
    expect(selectImageAssets(mediaAssets)).toEqual([image]);
    expect(findImageAsset(mediaAssets, "portrait")).toBe(image);
    expect(findImageAsset(mediaAssets, "missing-image")).toBeUndefined();
    expect(findImageAsset(mediaAssets, video.id)).toBeUndefined();
    expect(requireImageAsset(mediaAssets, "portrait")).toBe(image);
    expect(() => requireImageAsset(mediaAssets, "missing-image")).toThrow(/not found/);
  });

  it("resolves asset references and preserves placeholder slots", () => {
    const reference: ImageSlot = { kind: "image", assetId: "portrait" };
    const placeholder: ImageSlot = {
      kind: "placeholder",
      intendedKind: "image",
      label: "Portrait pending owner asset",
      reason: "awaiting-owner-asset",
    };

    expect(resolveImageSlot(reference, mediaAssets)).toEqual({ kind: "image", asset: image });
    expect(resolveImageSlot(placeholder, mediaAssets)).toEqual({
      kind: "placeholder",
      placeholder,
    });
    expect(() =>
      resolveImageSlot({ kind: "image", assetId: "missing-image" }, mediaAssets),
    ).toThrow(/not found/);
  });
});
