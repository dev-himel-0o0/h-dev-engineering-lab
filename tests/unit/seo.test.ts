import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { JsonLd } from "@/components/seo/JsonLd";
import type { ProjectArchive, StoryPlaceholder, ValidationMode } from "@/content/schema";
import {
  buildAbsoluteSiteUrl,
  buildCanonicalUrl,
  buildSitemapEntries,
  createPageMetadata,
  createRobotsMetadata,
  createValidatedSitemap,
  normalizePagePath,
  requireCanonicalSiteOrigin,
  serializeJsonLd,
} from "@/lib/seo";
import type { JsonLdData } from "@/lib/seo";
import {
  ContentValidationError,
  requireValidatedContentForGeneration,
} from "@/lib/content-validation";
import type { ContentModuleInput } from "@/lib/content-validation";
import { deriveSitemapRoutes } from "@/lib/content";
import {
  createCompleteProductionModules,
  createFeaturedProject,
  createSiteConfig,
  replaceModuleValue,
} from "../fixtures/content-fixtures";

const originalSiteUrl = process.env.SITE_URL;
const originalValidationMode = process.env.CONTENT_VALIDATION_MODE;

function restoreEnvironmentVariable(
  name: "SITE_URL" | "CONTENT_VALIDATION_MODE",
  originalValue: string | undefined,
): void {
  if (originalValue === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = originalValue;
  }
}

function setSiteUrl(value: string | undefined): void {
  if (value === undefined) {
    delete process.env.SITE_URL;
  } else {
    process.env.SITE_URL = value;
  }
}

function setValidationMode(value: string | undefined): void {
  if (value === undefined) {
    delete process.env.CONTENT_VALIDATION_MODE;
  } else {
    process.env.CONTENT_VALIDATION_MODE = value;
  }
}

afterEach(() => {
  vi.resetModules();
  restoreEnvironmentVariable("SITE_URL", originalSiteUrl);
  restoreEnvironmentVariable("CONTENT_VALIDATION_MODE", originalValidationMode);
});

describe("canonical site URL and path helpers", () => {
  const siteConfig = createSiteConfig();

  it("uses only the validated canonical origin and accepts root trailing slashes", () => {
    expect(requireCanonicalSiteOrigin(siteConfig)).toBe("https://example.com");
    expect(requireCanonicalSiteOrigin({ canonicalUrl: "https://example.com/" })).toBe(
      "https://example.com",
    );
    expect(requireCanonicalSiteOrigin({ canonicalUrl: "https://Example.com:8443/" })).toBe(
      "https://example.com:8443",
    );
  });

  it("rejects missing, invalid, or non-origin canonical site URLs", () => {
    const invalidConfigurations: readonly unknown[] = [
      undefined,
      null,
      {},
      { canonicalUrl: undefined },
      { canonicalUrl: "" },
      { canonicalUrl: "   " },
      { canonicalUrl: "http://example.com" },
      { canonicalUrl: "https://example.com/path" },
      { canonicalUrl: "https://example.com/?query=1" },
      { canonicalUrl: "https://example.com/#fragment" },
      { canonicalUrl: "https://user:secret@example.com" },
      { canonicalUrl: "not-a-url" },
    ];

    for (const invalidConfiguration of invalidConfigurations) {
      expect(() =>
        requireCanonicalSiteOrigin(
          invalidConfiguration as Parameters<typeof requireCanonicalSiteOrigin>[0],
        ),
      ).toThrow();
    }
  });

  it("preserves the trailing-slash policy for canonical page URLs", () => {
    expect(normalizePagePath("/")).toBe("/");
    expect(normalizePagePath("/projects/project-one/")).toBe("/projects/project-one/");
    expect(normalizePagePath("/projects/project-one")).toBe("/projects/project-one/");

    expect(buildCanonicalUrl(siteConfig, "/")).toBe("https://example.com/");
    expect(buildCanonicalUrl(siteConfig, "/projects/project-one/")).toBe(
      "https://example.com/projects/project-one/",
    );
    expect(buildCanonicalUrl(siteConfig, "/projects/project-one")).toBe(
      "https://example.com/projects/project-one/",
    );
    expect(buildCanonicalUrl({ canonicalUrl: "https://example.com/" }, "/stories/story-one")).toBe(
      "https://example.com/stories/story-one/",
    );
  });

  it("builds exact absolute URLs for site resources", () => {
    expect(buildAbsoluteSiteUrl(siteConfig, "/sitemap.xml")).toBe(
      "https://example.com/sitemap.xml",
    );
    expect(buildAbsoluteSiteUrl(siteConfig, "/robots.txt")).toBe("https://example.com/robots.txt");
  });

  it("rejects paths that could escape the configured canonical origin", () => {
    const invalidPaths: readonly unknown[] = [
      undefined,
      null,
      "",
      "projects/project-one/",
      "//evil.example/projects/",
      "https://evil.example/projects/project-one/",
      "/projects/../secret/",
      "/projects/./secret/",
      "/projects//secret/",
      "/projects/project one/",
      "/projects/project-one/?preview=1",
      "/projects/project-one/#section",
      "/projects/project-one\\",
      "/projects/\nproject-one/",
    ];

    for (const invalidPath of invalidPaths) {
      expect(() => buildCanonicalUrl(siteConfig, invalidPath as string)).toThrow();
    }
  });

  it("rejects percent-encoded dot segments in page and resource paths", () => {
    const encodedDotPaths = [
      "/projects/%2e%2e/admin/",
      "/projects/%2E%2E/admin/",
      "/projects/.%2e/admin/",
      "/projects/%2e./admin/",
      "/projects/.%2E/admin/",
      "/projects/%2e/admin/",
      "/projects/%2E/admin/",
      "/%2e%2e/sitemap.xml",
    ];

    for (const invalidPath of encodedDotPaths) {
      expect(() => normalizePagePath(invalidPath)).toThrow(/dot segments/);
      expect(() => buildCanonicalUrl(siteConfig, invalidPath)).toThrow(/dot segments/);
      expect(() => buildAbsoluteSiteUrl(siteConfig, invalidPath)).toThrow(/dot segments/);
    }
  });

  it("fails closed on malformed percent encoding in path segments", () => {
    const malformedPaths = [
      "/projects/%2/admin/",
      "/projects/%ZZ/admin/",
      "/projects/100%/",
      "/projects/%E0%A4%A/",
    ];

    for (const invalidPath of malformedPaths) {
      expect(() => normalizePagePath(invalidPath)).toThrow(/malformed percent encoding/);
      expect(() => buildCanonicalUrl(siteConfig, invalidPath)).toThrow(
        /malformed percent encoding/,
      );
      expect(() => buildAbsoluteSiteUrl(siteConfig, invalidPath)).toThrow(
        /malformed percent encoding/,
      );
    }
  });

  it("preserves ordinary percent-encoded path segments", () => {
    expect(buildCanonicalUrl(siteConfig, "/projects/foo%2ebar")).toBe(
      "https://example.com/projects/foo%2ebar/",
    );
    expect(buildCanonicalUrl(siteConfig, "/stories/caf%C3%A9/")).toBe(
      "https://example.com/stories/caf%C3%A9/",
    );
    expect(buildAbsoluteSiteUrl(siteConfig, "/media/My%20File.pdf")).toBe(
      "https://example.com/media/My%20File.pdf",
    );
  });
});

describe("page metadata and robots helpers", () => {
  it("builds metadata from explicit values and the approved canonical URL without images", () => {
    const siteConfig = createSiteConfig();
    const metadata = createPageMetadata({
      siteConfig,
      path: "/projects/project-one",
      title: "Synthetic project",
      description: "Synthetic project description.",
      openGraphType: "article",
    });

    expect(metadata).toEqual({
      metadataBase: new URL("https://example.com"),
      title: "Synthetic project",
      description: "Synthetic project description.",
      alternates: {
        canonical: "https://example.com/projects/project-one/",
      },
      openGraph: {
        title: "Synthetic project",
        description: "Synthetic project description.",
        url: "https://example.com/projects/project-one/",
        siteName: "Synthetic portfolio",
        locale: "en",
        type: "article",
      },
      twitter: {
        card: "summary",
        title: "Synthetic project",
        description: "Synthetic project description.",
      },
    });
    expect(metadata.openGraph).not.toHaveProperty("images");
    expect(metadata.twitter).not.toHaveProperty("images");
  });

  it("rejects blank metadata text and invalid canonical configuration", () => {
    const siteConfig = createSiteConfig();
    const baseOptions = {
      siteConfig,
      path: "/",
      title: "Synthetic title",
      description: "Synthetic description.",
    };

    expect(() => createPageMetadata({ ...baseOptions, title: "  " })).toThrow(/Page title/);
    expect(() => createPageMetadata({ ...baseOptions, description: "" })).toThrow(
      /Page description/,
    );
    expect(() =>
      createPageMetadata({
        ...baseOptions,
        siteConfig: { ...siteConfig, canonicalUrl: "http://example.com" },
      }),
    ).toThrow(/Invalid canonical site URL/);
  });

  it("builds a minimal robots policy with the absolute canonical sitemap URL", () => {
    expect(createRobotsMetadata({ canonicalUrl: "https://example.com/" })).toEqual({
      rules: {
        userAgent: "*",
        allow: "/",
      },
      sitemap: "https://example.com/sitemap.xml",
    });
    expect(() => createRobotsMetadata({ canonicalUrl: "" })).toThrow(/canonical site URL/i);
    expect(() => createRobotsMetadata({ canonicalUrl: "https://example.com/path" })).toThrow(
      /without a path/,
    );
  });
});

describe("sitemap entries and validated content", () => {
  function createModulesWithIneligibleEntries(): readonly ContentModuleInput[] {
    const archiveProject: ProjectArchive = {
      placement: "archive",
      slug: "archive-project",
      name: "Synthetic archive project",
      summary: "Synthetic archive project summary.",
      status: "archived",
      technologies: ["TypeScript"],
      links: {},
    };
    const placeholderStory: StoryPlaceholder = {
      state: "placeholder",
      slug: "placeholder-story",
      title: "Synthetic placeholder story",
      summary: "Synthetic placeholder story summary.",
      placeholder: {
        kind: "placeholder",
        label: "Synthetic story placeholder",
        reason: "awaiting-owner-content",
      },
    };

    return [
      ...createCompleteProductionModules(),
      {
        kind: "project",
        source: "src/content/projects/archive-project.ts",
        value: archiveProject,
      },
      {
        kind: "story",
        source: "src/content/stories/placeholder-story.ts",
        value: placeholderStory,
      },
    ];
  }

  it("emits only home, eligible featured projects, and eligible published stories in order", () => {
    const entries = createValidatedSitemap(createModulesWithIneligibleEntries(), "preview");

    expect(entries).toEqual([
      { url: "https://example.com/" },
      { url: "https://example.com/projects/project-one/" },
      { url: "https://example.com/projects/project-two/" },
      { url: "https://example.com/projects/project-three/" },
      { url: "https://example.com/stories/story-one/" },
      { url: "https://example.com/stories/story-two/" },
    ]);
    expect(entries.every((entry) => Object.keys(entry).join(",") === "url")).toBe(true);
    expect(JSON.stringify(entries)).not.toContain("archive-project");
    expect(JSON.stringify(entries)).not.toContain("placeholder-story");
    expect(JSON.stringify(entries)).not.toContain("eventhive");
  });

  it("passes complete production content and rejects invalid modes", () => {
    const entries = createValidatedSitemap(createCompleteProductionModules(), "production-release");
    expect(entries.map((entry) => entry.url)).toEqual([
      "https://example.com/",
      "https://example.com/projects/project-one/",
      "https://example.com/projects/project-two/",
      "https://example.com/projects/project-three/",
      "https://example.com/stories/story-one/",
      "https://example.com/stories/story-two/",
    ]);

    expect(() =>
      createValidatedSitemap(createCompleteProductionModules(), "staging" as ValidationMode),
    ).toThrow(/Unsupported content validation mode/);
  });

  it("lets validation failures propagate and rejects EventHive content", () => {
    const modules = replaceModuleValue(
      createCompleteProductionModules(),
      "project",
      createFeaturedProject("eventhive"),
      "src/content/projects/project-one.ts",
    );

    let caughtError: unknown;
    try {
      createValidatedSitemap(modules, "preview");
    } catch (error) {
      caughtError = error;
    }

    expect(caughtError).toBeInstanceOf(ContentValidationError);
    if (!(caughtError instanceof ContentValidationError)) {
      throw new Error("Expected a ContentValidationError.");
    }
    expect(caughtError.issues.some((issue) => issue.code === "eventhive-content")).toBe(true);
  });

  it("requires validated site content and maps routes through T012 derivation", () => {
    const modulesWithoutSite = createCompleteProductionModules().filter(
      (module) => module.kind !== "site",
    );
    expect(() => createValidatedSitemap(modulesWithoutSite, "local-development")).toThrow(
      /validated site content module/,
    );

    const fixtureModules = createCompleteProductionModules();
    const bundle = requireValidatedContentForGeneration(fixtureModules, "preview");
    const routes = deriveSitemapRoutes(bundle.projects, bundle.stories);
    const entries = buildSitemapEntries(createSiteConfig(), routes);
    expect(entries).toEqual(createValidatedSitemap(fixtureModules, "preview"));
  });

  it("re-validates on every call without cached entries", () => {
    const first = createValidatedSitemap(createCompleteProductionModules(), "preview");
    const withoutProjectsAndStories = createCompleteProductionModules().filter(
      (module) => module.kind !== "project" && module.kind !== "story",
    );
    const second = createValidatedSitemap(withoutProjectsAndStories, "preview");

    expect(first).toHaveLength(6);
    expect(second).toEqual([{ url: "https://example.com/" }]);
    expect(first).not.toBe(second);
  });
});

describe("sitemap and robots app routes", () => {
  it("reads CONTENT_VALIDATION_MODE on every sitemap invocation", async () => {
    vi.resetModules();
    setSiteUrl("https://example.com");
    setValidationMode("local-development");
    const { default: sitemap } = await import("@/app/sitemap");

    expect(sitemap()).toEqual([{ url: "https://example.com/" }]);

    setValidationMode("preview");
    expect(sitemap()).toEqual([{ url: "https://example.com/" }]);

    setValidationMode("production-release");
    expect(() => sitemap()).toThrow(/Content validation failed/);

    setValidationMode(undefined);
    expect(() => sitemap()).toThrow(/Unsupported content validation mode/);

    setValidationMode("staging");
    expect(() => sitemap()).toThrow(/Unsupported content validation mode/);
  });

  it("passes the current authored content modules to the validation gate", async () => {
    vi.resetModules();
    setSiteUrl("https://example.com");
    setValidationMode("local-development");

    let capturedModules: readonly ContentModuleInput[] | undefined;
    vi.doMock("@/lib/content-validation", async (importOriginal) => {
      const actual = await importOriginal<typeof import("@/lib/content-validation")>();
      return {
        ...actual,
        requireValidatedContentForGeneration: (
          modules: readonly ContentModuleInput[],
          mode: ValidationMode,
        ) => {
          capturedModules = modules;
          return actual.requireValidatedContentForGeneration(modules, mode);
        },
      };
    });

    try {
      const [{ default: sitemap }, siteModule, mediaModule] = await Promise.all([
        import("@/app/sitemap"),
        import("@/content/site"),
        import("@/content/media"),
      ]);

      expect(sitemap()).toEqual([{ url: "https://example.com/" }]);

      const validatedModules = capturedModules;
      if (validatedModules === undefined) {
        throw new Error("Expected the sitemap route to invoke content validation.");
      }
      expect(validatedModules).toEqual([
        { kind: "site", source: "src/content/site.ts", value: siteModule.default },
        { kind: "media", source: "src/content/media.ts", value: mediaModule.default },
      ]);
      expect(validatedModules[0]?.value).toBe(siteModule.default);
      expect(validatedModules[1]?.value).toBe(mediaModule.default);
    } finally {
      vi.doUnmock("@/lib/content-validation");
    }
  });

  it("fails explicitly when canonical site configuration is missing", async () => {
    vi.resetModules();
    setSiteUrl(undefined);
    setValidationMode("local-development");

    await expect(import("@/app/sitemap")).rejects.toThrow(/SITE_URL/);
  });

  it("returns the minimal robots policy from the approved canonical site URL", async () => {
    vi.resetModules();
    setSiteUrl("https://example.com/");
    const { default: robots } = await import("@/app/robots");

    expect(robots()).toEqual({
      rules: {
        userAgent: "*",
        allow: "/",
      },
      sitemap: "https://example.com/sitemap.xml",
    });
  });

  it.each([undefined, "", "   ", "http://example.com"])(
    "fails explicitly on module load when SITE_URL is missing or invalid (%j)",
    async (siteUrl) => {
      vi.resetModules();
      setSiteUrl(siteUrl);

      await expect(import("@/app/robots")).rejects.toThrow(/SITE_URL|canonical site URL/i);
    },
  );

  it("fails explicitly when the configured canonical URL is not a site origin", async () => {
    vi.resetModules();
    setSiteUrl("https://example.com/path");
    const { default: robots } = await import("@/app/robots");

    expect(() => robots()).toThrow(/without a path/);
  });
});

describe("JSON-LD serialization and server rendering", () => {
  const data: JsonLdData = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: "Synthetic <script>alert('x')</script> & Person\u2028\u2029",
    url: "https://example.com/?a=1&b=2",
    tags: ["<b>", "x > y"],
    nested: null,
    active: true,
    count: 3,
  };

  it("escapes script and HTML-sensitive characters while preserving JSON data", () => {
    const serialized = serializeJsonLd(data);

    expect(serialized).not.toMatch(/[<>&\u2028\u2029]/);
    expect(serialized).toContain("\\u003c/script\\u003e");
    expect(serialized).toContain("\\u0026");
    expect(serialized).toContain("\\u2028");
    expect(serialized).toContain("\\u2029");
    expect(JSON.parse(serialized)).toEqual(data);
  });

  it("renders a native server-side JSON-LD script element", () => {
    const serialized = serializeJsonLd(data);
    const html = renderToStaticMarkup(createElement(JsonLd, { data }));

    expect(html.startsWith('<script type="application/ld+json">')).toBe(true);
    expect(html.endsWith("</script>")).toBe(true);
    expect(html).toContain(serialized);
    expect(html.match(/<\/script>/g)).toHaveLength(1);
    expect(html).not.toContain("<script>alert");
  });

  it("preserves own __proto__ properties as data at the top level and nested", () => {
    const nested = Object.fromEntries([
      ["label", "Nested"],
      ["__proto__", "nested-value"],
    ]);
    const payload = Object.fromEntries([
      ["@type", "Thing"],
      ["__proto__", nested],
    ]);

    expect(Object.getOwnPropertyDescriptor(nested, "__proto__")?.enumerable).toBe(true);
    expect(Object.getOwnPropertyDescriptor(payload, "__proto__")?.enumerable).toBe(true);
    expect(Object.getPrototypeOf(nested)).toBe(Object.prototype);
    expect(Object.getPrototypeOf(payload)).toBe(Object.prototype);

    const serialized = serializeJsonLd(payload as JsonLdData);
    const parsed = JSON.parse(serialized) as Record<string, unknown>;
    const parsedNestedDescriptor = Object.getOwnPropertyDescriptor(parsed, "__proto__");
    const parsedNested = parsedNestedDescriptor?.value as Record<string, unknown>;

    expect(Object.getPrototypeOf(parsed)).toBe(Object.prototype);
    expect(parsedNestedDescriptor?.enumerable).toBe(true);
    expect(Object.getPrototypeOf(parsedNested)).toBe(Object.prototype);
    expect(parsedNested["label"]).toBe("Nested");
    expect(Object.getOwnPropertyDescriptor(parsedNested, "__proto__")?.value).toBe("nested-value");
  });

  it("rejects non-serializable values and cycles", () => {
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    const invalidValues: readonly unknown[] = [
      undefined,
      () => undefined,
      Symbol("value"),
      BigInt(1),
      Number.NaN,
      Number.POSITIVE_INFINITY,
      new Date(),
      { value: undefined },
      [1, , 3],
      cyclic,
    ];

    for (const invalidValue of invalidValues) {
      expect(() => serializeJsonLd(invalidValue as unknown as JsonLdData)).toThrow(TypeError);
    }
  });
});
