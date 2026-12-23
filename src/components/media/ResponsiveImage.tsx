import type { ImageAsset } from "@/content/schema";
import { ImageAssetSchema } from "@/content/schema";
import { getResponsiveImageSources } from "@/lib/media";

export interface ResponsiveImageProps {
  readonly asset: ImageAsset;
  readonly sizes: string;
  readonly className?: string;
  /** Defaults to native lazy loading. Use "eager" for above-the-fold imagery. */
  readonly loading?: "lazy" | "eager";
  readonly fetchPriority?: "high" | "low" | "auto";
  readonly decoding?: "async" | "sync" | "auto";
  /**
   * Convenience mode for a hero/LCP image: forces eager loading and high
   * fetch priority without shipping any client-side JavaScript.
   */
  readonly priority?: boolean;
}

/**
 * Renders pre-generated AVIF, WebP, and source-format fallback files through a
 * semantic `<picture>` element. This is a Server Component: it performs no
 * runtime image optimization and emits direct static media URLs only.
 */
export function ResponsiveImage({
  asset,
  sizes,
  className,
  loading = "lazy",
  fetchPriority,
  decoding = "async",
  priority = false,
}: ResponsiveImageProps) {
  const parsedAsset = ImageAssetSchema.safeParse(asset);
  if (!parsedAsset.success) {
    throw new Error("ResponsiveImage requires a valid ImageAsset.");
  }

  if (typeof sizes !== "string" || sizes.trim().length === 0) {
    throw new Error("ResponsiveImage requires a non-empty sizes value.");
  }

  const validAsset = parsedAsset.data;
  const sources = getResponsiveImageSources(validAsset);
  const effectiveLoading = priority ? "eager" : loading;
  const effectiveFetchPriority = priority ? "high" : fetchPriority;
  const imageClassName = ["block h-auto max-w-full", className].filter(Boolean).join(" ");

  return (
    <picture className="block max-w-full">
      <source type={sources.avif.type} srcSet={sources.avif.srcSet} sizes={sizes} />
      <source type={sources.webp.type} srcSet={sources.webp.srcSet} sizes={sizes} />
      <img
        src={validAsset.path}
        srcSet={sources.fallback.srcSet}
        sizes={sizes}
        width={validAsset.width}
        height={validAsset.height}
        alt={validAsset.alt.decorative ? "" : validAsset.alt.alt}
        loading={effectiveLoading}
        fetchPriority={effectiveFetchPriority}
        decoding={decoding}
        className={imageClassName}
      />
    </picture>
  );
}
