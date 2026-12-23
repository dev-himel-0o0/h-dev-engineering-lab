import { MediaAssetIdSchema } from "@/content/schema";
import type {
  ImageAsset,
  ImageMimeType,
  ImagePlaceholder,
  ImageSlot,
  MediaAsset,
  MediaAssetId,
} from "@/content/schema";

/**
 * Single source of truth for build-time responsive image derivatives and the
 * static paths used by `<ResponsiveImage>`. Keep this module free of Node.js
 * APIs so it can be imported from Server Components and build scripts alike.
 */
export const RESPONSIVE_IMAGE_WIDTHS = [320, 480, 640, 768, 960, 1280, 1536, 1920] as const;

export const GENERATED_IMAGE_PUBLIC_DIRECTORY = "/media/images/generated";
export const GENERATED_IMAGE_WORKSPACE_DIRECTORY = "public/media/images/generated";

export type GeneratedImageFormat = "avif" | "webp" | "jpeg" | "png";

export interface ResponsiveImageCandidate {
  readonly url: string;
  readonly width: number;
}

export interface ResponsiveImageSourceSet {
  readonly type: ImageMimeType;
  readonly srcSet: string;
  readonly candidates: readonly ResponsiveImageCandidate[];
}

export interface ResponsiveImageFallback extends ResponsiveImageSourceSet {
  /** Pristine source file used for the native fallback `src` attribute. */
  readonly src: string;
}

export interface ResponsiveImageSources {
  readonly avif: ResponsiveImageSourceSet;
  readonly webp: ResponsiveImageSourceSet;
  readonly fallback: ResponsiveImageFallback;
  readonly widths: readonly number[];
}

export type ResolvedImageSlot =
  | { readonly kind: "image"; readonly asset: ImageAsset }
  | { readonly kind: "placeholder"; readonly placeholder: ImagePlaceholder };

function assertNever(value: never): never {
  throw new Error(`Unsupported image value: ${JSON.stringify(value)}`);
}

function assertPositiveInteger(value: number, label: string): void {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${label} must be a positive integer; received ${String(value)}.`);
  }
}

export function getGeneratedImageExtension(format: GeneratedImageFormat): string {
  switch (format) {
    case "avif":
      return "avif";
    case "webp":
      return "webp";
    case "jpeg":
      return "jpg";
    case "png":
      return "png";
    default:
      return assertNever(format);
  }
}

export function getOriginalImageFormat(mimeType: ImageMimeType): GeneratedImageFormat {
  switch (mimeType) {
    case "image/avif":
      return "avif";
    case "image/webp":
      return "webp";
    case "image/jpeg":
      return "jpeg";
    case "image/png":
      return "png";
    default:
      return assertNever(mimeType);
  }
}

/**
 * Output formats generated for one source image. AVIF and WebP are always
 * emitted; PNG and JPEG sources also emit responsive variants in their source
 * format. AVIF/WebP sources reuse their modern derivative as the fallback so
 * no duplicate file is written.
 */
export function getOutputFormatsForMimeType(
  mimeType: ImageMimeType,
): readonly GeneratedImageFormat[] {
  const formats: GeneratedImageFormat[] = ["avif", "webp"];
  const originalFormat = getOriginalImageFormat(mimeType);

  if (!formats.includes(originalFormat)) {
    formats.push(originalFormat);
  }

  return formats;
}

/**
 * Returns every derivative width for a source, ascending and deduplicated.
 * Never returns a width larger than the source (no upscaling), and always
 * includes the source width so the largest candidate is available.
 */
export function getTargetImageWidths(sourceWidth: number): readonly number[] {
  assertPositiveInteger(sourceWidth, "Source image width");

  const widths: number[] = RESPONSIVE_IMAGE_WIDTHS.filter((width) => width <= sourceWidth);

  if (widths[widths.length - 1] !== sourceWidth) {
    widths.push(sourceWidth);
  }

  return widths;
}

export function getScaledImageHeight(
  sourceWidth: number,
  sourceHeight: number,
  targetWidth: number,
): number {
  assertPositiveInteger(sourceWidth, "Source image width");
  assertPositiveInteger(sourceHeight, "Source image height");
  assertPositiveInteger(targetWidth, "Target image width");

  if (targetWidth > sourceWidth) {
    throw new Error(
      "Target image width must not exceed the source width (upscaling is forbidden).",
    );
  }

  return Math.max(1, Math.round((sourceHeight * targetWidth) / sourceWidth));
}

export function getGeneratedImageFileName(
  id: MediaAssetId,
  width: number,
  format: GeneratedImageFormat,
): string {
  const parsedId = MediaAssetIdSchema.safeParse(id);
  if (!parsedId.success) {
    throw new Error(`Invalid image asset id ${JSON.stringify(id)}.`);
  }

  assertPositiveInteger(width, "Generated image width");

  return `${parsedId.data}-${width}.${getGeneratedImageExtension(format)}`;
}

export function getGeneratedImagePublicPath(
  id: MediaAssetId,
  width: number,
  format: GeneratedImageFormat,
): string {
  return `${GENERATED_IMAGE_PUBLIC_DIRECTORY}/${getGeneratedImageFileName(id, width, format)}`;
}

export function buildImageSrcSet(candidates: readonly ResponsiveImageCandidate[]): string {
  return candidates.map((candidate) => `${candidate.url} ${candidate.width}w`).join(", ");
}

function createCandidates(
  asset: ImageAsset,
  widths: readonly number[],
  format: GeneratedImageFormat,
): readonly ResponsiveImageCandidate[] {
  return widths.map((width) => ({
    url: getGeneratedImagePublicPath(asset.id, width, format),
    width,
  }));
}

export function getResponsiveImageSources(asset: ImageAsset): ResponsiveImageSources {
  const widths = getTargetImageWidths(asset.width);
  const fallbackFormat = getOriginalImageFormat(asset.mimeType);

  const avifCandidates = createCandidates(asset, widths, "avif");
  const webpCandidates = createCandidates(asset, widths, "webp");
  const fallbackCandidates = createCandidates(asset, widths, fallbackFormat);

  return {
    avif: {
      type: "image/avif",
      srcSet: buildImageSrcSet(avifCandidates),
      candidates: avifCandidates,
    },
    webp: {
      type: "image/webp",
      srcSet: buildImageSrcSet(webpCandidates),
      candidates: webpCandidates,
    },
    fallback: {
      type: asset.mimeType,
      src: asset.path,
      srcSet: buildImageSrcSet(fallbackCandidates),
      candidates: fallbackCandidates,
    },
    widths,
  };
}

export function selectImageAssets(assets: readonly MediaAsset[]): readonly ImageAsset[] {
  return assets.filter((asset): asset is ImageAsset => asset.kind === "image");
}

export function findImageAsset(
  assets: readonly MediaAsset[],
  assetId: MediaAssetId,
): ImageAsset | undefined {
  return assets.find(
    (asset): asset is ImageAsset => asset.kind === "image" && asset.id === assetId,
  );
}

export function requireImageAsset(
  assets: readonly MediaAsset[],
  assetId: MediaAssetId,
): ImageAsset {
  const asset = findImageAsset(assets, assetId);

  if (asset === undefined) {
    throw new Error(`Image asset ${JSON.stringify(assetId)} was not found in the media manifest.`);
  }

  return asset;
}

export function resolveImageSlot(
  slot: ImageSlot,
  assets: readonly MediaAsset[],
): ResolvedImageSlot {
  if (slot.kind === "placeholder") {
    return { kind: "placeholder", placeholder: slot };
  }

  return { kind: "image", asset: requireImageAsset(assets, slot.assetId) };
}
