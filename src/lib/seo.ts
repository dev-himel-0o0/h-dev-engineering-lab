import type { Metadata, MetadataRoute } from "next";

import { HttpsUrlSchema, NonEmptyTextSchema } from "@/content/schema";
import type { SiteConfig, ValidationMode } from "@/content/schema";
import { deriveSitemapRoutes } from "@/lib/content";
import type { SitemapRoute } from "@/lib/content";
import {
  parseContentValidationMode,
  requireValidatedContentForGeneration,
} from "@/lib/content-validation";
import type { ContentModuleInput } from "@/lib/content-validation";

type CanonicalSiteConfig = Pick<SiteConfig, "canonicalUrl">;
type PageMetadataSiteConfig = Pick<SiteConfig, "canonicalUrl" | "title" | "description" | "locale">;

const CONTROL_OR_WHITESPACE_PATTERN = /[\u0000-\u001f\u007f-\u009f\s]/;

function requireNonEmptyText(value: unknown, label: string): string {
  const parsed = NonEmptyTextSchema.safeParse(value);
  if (!parsed.success) {
    throw new Error(`${label} must be a non-empty string.`);
  }
  return parsed.data;
}

function parseCanonicalSiteUrl(siteConfig: unknown): URL {
  if (typeof siteConfig !== "object" || siteConfig === null || Array.isArray(siteConfig)) {
    throw new Error(
      "A site configuration with a canonical HTTPS URL is required to generate SEO URLs.",
    );
  }

  const canonicalUrl = (siteConfig as { readonly canonicalUrl?: unknown }).canonicalUrl;
  if (typeof canonicalUrl !== "string" || canonicalUrl.length === 0) {
    throw new Error(
      "A canonical site URL is required. Configure SITE_URL with the approved HTTPS URL.",
    );
  }

  const parsed = HttpsUrlSchema.safeParse(canonicalUrl);
  if (!parsed.success) {
    const detail = parsed.error.issues.map((issue) => issue.message).join("; ");
    throw new Error(`Invalid canonical site URL. ${detail}`);
  }

  const url = new URL(parsed.data);
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("Canonical site URL must not include credentials.");
  }
  if (url.pathname !== "/" || url.search.length > 0 || url.hash.length > 0) {
    throw new Error("Canonical site URL must be an HTTPS origin without a path, query, or hash.");
  }

  return url;
}

function requireRootRelativePath(path: unknown): string {
  if (typeof path !== "string" || path.length === 0) {
    throw new Error("Route path must be a non-empty root-relative path.");
  }
  if (!path.startsWith("/") || path.startsWith("//")) {
    throw new Error(
      `Route path must start with a single "/" and stay on the configured canonical site: ${JSON.stringify(path)}.`,
    );
  }
  if (path.includes("\\") || path.includes("?") || path.includes("#")) {
    throw new Error(
      `Route path must not include a backslash, query string, or fragment: ${JSON.stringify(path)}.`,
    );
  }
  if (CONTROL_OR_WHITESPACE_PATTERN.test(path)) {
    throw new Error(
      `Route path must not contain whitespace or control characters: ${JSON.stringify(path)}.`,
    );
  }

  const segments = path.split("/");
  for (let index = 1; index < segments.length; index += 1) {
    const segment = segments[index];
    if (segment === undefined || segment.length === 0) {
      if (index === segments.length - 1) {
        continue;
      }
      throw new Error(`Route path must not contain empty path segments: ${JSON.stringify(path)}.`);
    }
    let decodedSegment: string;
    try {
      decodedSegment = decodeURIComponent(segment);
    } catch {
      throw new Error(`Route path contains malformed percent encoding: ${JSON.stringify(path)}.`);
    }
    if (decodedSegment === "." || decodedSegment === "..") {
      throw new Error(`Route path must not contain dot segments: ${JSON.stringify(path)}.`);
    }
  }

  return path;
}

/**
 * Validates the approved canonical site configuration and returns its HTTPS
 * origin. No request, browser, or fallback hostname is ever consulted.
 */
export function requireCanonicalSiteOrigin(siteConfig: CanonicalSiteConfig): string {
  return parseCanonicalSiteUrl(siteConfig).origin;
}

/**
 * Validates a root-relative page path and enforces the project's trailing-slash
 * policy (except for the root path itself, which is already "/").
 */
export function normalizePagePath(path: string): string {
  const validatedPath = requireRootRelativePath(path);
  if (validatedPath === "/" || validatedPath.endsWith("/")) {
    return validatedPath;
  }
  return `${validatedPath}/`;
}

/**
 * Builds an absolute URL for a root-relative site resource, preserving the
 * supplied path exactly (for example "/sitemap.xml").
 */
export function buildAbsoluteSiteUrl(siteConfig: CanonicalSiteConfig, path: string): string {
  const origin = requireCanonicalSiteOrigin(siteConfig);
  const validatedPath = requireRootRelativePath(path);
  return new URL(validatedPath, `${origin}/`).toString();
}

/**
 * Builds an absolute canonical page URL using the configured site origin and
 * the trailing-slash policy required by next.config.ts.
 */
export function buildCanonicalUrl(siteConfig: CanonicalSiteConfig, path: string): string {
  const origin = requireCanonicalSiteOrigin(siteConfig);
  const canonicalPath = normalizePagePath(path);
  return new URL(canonicalPath, `${origin}/`).toString();
}

export function buildSitemapEntries(
  siteConfig: CanonicalSiteConfig,
  routes: readonly SitemapRoute[],
): MetadataRoute.Sitemap {
  return routes.map((route) => ({
    url: buildCanonicalUrl(siteConfig, route.path),
  }));
}

/**
 * Validates the supplied authored content modules on every call, derives only
 * T012-eligible routes, and maps them to absolute canonical sitemap entries.
 */
export function createValidatedSitemap(
  modules: readonly ContentModuleInput[],
  mode: ValidationMode,
): MetadataRoute.Sitemap {
  const validatedMode = parseContentValidationMode(mode);
  const bundle = requireValidatedContentForGeneration(modules, validatedMode);
  const siteConfig = bundle.site;
  if (siteConfig === undefined) {
    throw new Error("Sitemap generation requires a validated site content module.");
  }

  const routes = deriveSitemapRoutes(bundle.projects, bundle.stories);
  return buildSitemapEntries(siteConfig, routes);
}

export type PageMetadataOpenGraphType = "website" | "article" | "profile";

export interface PageMetadataOptions {
  readonly siteConfig: PageMetadataSiteConfig;
  readonly path: string;
  readonly title: string;
  readonly description: string;
  readonly openGraphType?: PageMetadataOpenGraphType;
}

/**
 * Builds basic page metadata from explicit caller-supplied title/description
 * values and the approved canonical site configuration. It never invents
 * descriptions, identity facts, or share images.
 */
export function createPageMetadata(options: PageMetadataOptions): Metadata {
  if (typeof options !== "object" || options === null) {
    throw new Error("Page metadata options are required.");
  }

  const { siteConfig, path, title, description, openGraphType = "website" } = options;
  const origin = requireCanonicalSiteOrigin(siteConfig);
  const canonicalUrl = buildCanonicalUrl(siteConfig, path);
  const validTitle = requireNonEmptyText(title, "Page title");
  const validDescription = requireNonEmptyText(description, "Page description");
  const siteTitle = requireNonEmptyText(siteConfig.title, "Site title");
  const locale = requireNonEmptyText(siteConfig.locale, "Site locale");

  return {
    metadataBase: new URL(origin),
    title: validTitle,
    description: validDescription,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: validTitle,
      description: validDescription,
      url: canonicalUrl,
      siteName: siteTitle,
      locale,
      type: openGraphType,
    },
    twitter: {
      card: "summary",
      title: validTitle,
      description: validDescription,
    },
  };
}

/**
 * Builds a minimal, stable robots policy with the absolute sitemap URL derived
 * from the approved canonical site URL.
 */
export function createRobotsMetadata(siteConfig: CanonicalSiteConfig): MetadataRoute.Robots {
  const sitemapUrl = buildAbsoluteSiteUrl(siteConfig, "/sitemap.xml");

  return {
    rules: {
      userAgent: "*",
      allow: "/",
    },
    sitemap: sitemapUrl,
  };
}

export type JsonLdPrimitive = string | number | boolean | null;

export interface JsonLdObject {
  readonly [key: string]: JsonLdValue;
}

export type JsonLdValue = JsonLdPrimitive | readonly JsonLdValue[] | JsonLdObject;
export type JsonLdData = JsonLdValue;

function normalizeJsonLdValue(value: unknown, seen: Set<object>, path: string): JsonLdValue {
  if (value === null || typeof value === "string" || typeof value === "boolean") {
    return value;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new TypeError(`JSON-LD value at ${path} must be a finite number.`);
    }
    return value;
  }
  if (typeof value !== "object") {
    throw new TypeError(
      `JSON-LD value at ${path} must be JSON-serializable; received ${typeof value}.`,
    );
  }
  if (seen.has(value)) {
    throw new TypeError(`JSON-LD value at ${path} must not contain circular references.`);
  }

  if (Array.isArray(value)) {
    const array: readonly unknown[] = value;
    seen.add(value);
    const normalized: JsonLdValue[] = [];
    for (let index = 0; index < array.length; index += 1) {
      if (!(index in array)) {
        throw new TypeError(`JSON-LD array at ${path} must not contain empty slots.`);
      }
      normalized.push(normalizeJsonLdValue(array[index], seen, `${path}[${index}]`));
    }
    seen.delete(value);
    return normalized;
  }

  const prototype: unknown = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new TypeError(
      `JSON-LD value at ${path} must be a plain object, array, or JSON primitive.`,
    );
  }

  const record = value as Record<string, unknown>;
  seen.add(value);
  const normalized = Object.create(null) as Record<string, JsonLdValue>;
  for (const key of Object.keys(record)) {
    normalized[key] = normalizeJsonLdValue(record[key], seen, `${path}.${key}`);
  }
  seen.delete(value);
  return normalized;
}

/**
 * Serializes typed JSON-LD data for safe inline script embedding. Script and
 * HTML-sensitive characters, plus JavaScript line separators, are escaped so
 * untrusted text cannot break out of the script element.
 */
export function serializeJsonLd(data: JsonLdData): string {
  const normalized = normalizeJsonLdValue(data, new Set<object>(), "$");
  return JSON.stringify(normalized)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}
