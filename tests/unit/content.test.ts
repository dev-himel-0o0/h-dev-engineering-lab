import { describe, expect, it } from "vitest";
import type {
  Project,
  ProjectArchive,
  ProjectFeatured,
  ProseSlot,
  Story,
  StoryPlaceholder,
  StoryPublished,
} from "@/content/schema";
import {
  deriveFeaturedProjectRouteParams,
  derivePublishedStoryRouteParams,
  deriveSitemapRoutes,
  selectArchiveProjects,
  selectFeaturedProjects,
  selectPublishedStories,
} from "@/lib/content";

function createProseSlot(text: string): ProseSlot {
  return { kind: "prose", blocks: [{ type: "paragraph", text }] };
}

function createFeaturedProject(slug: string): ProjectFeatured {
  return {
    placement: "featured",
    slug,
    name: "Synthetic Featured Project",
    summary: "Synthetic featured project summary.",
    status: "maintained",
    ownerApproved: true,
    intendedUsers: "Synthetic users",
    purpose: createProseSlot("Synthetic purpose."),
    technologies: ["TypeScript"],
    problem: createProseSlot("Synthetic problem."),
    role: "Synthetic role",
    contribution: createProseSlot("Synthetic contribution."),
    approach: createProseSlot("Synthetic approach."),
    decisionsAndTradeoffs: createProseSlot("Synthetic tradeoffs."),
    media: {
      representative: { kind: "image", assetId: "synthetic-representative-image" },
    },
    links: {},
    challenges: createProseSlot("Synthetic challenges."),
    limitations: createProseSlot("Synthetic limitations."),
    futurePlans: createProseSlot("Synthetic future plans."),
    metrics: [],
  };
}

function createArchiveProject(slug: string): ProjectArchive {
  return {
    placement: "archive",
    slug,
    name: "Synthetic Archive Project",
    summary: "Synthetic archive project summary.",
    status: "archived",
    technologies: ["TypeScript"],
    links: {},
  };
}

function createPublishedStory(slug: string): StoryPublished {
  return {
    state: "published",
    slug,
    title: "Synthetic Published Story",
    summary: "Synthetic published story summary.",
    ownerApproved: true,
    realExperienceConfirmed: true,
    body: [{ type: "paragraph", text: "Synthetic story body." }],
  };
}

function createPlaceholderStory(slug: string): StoryPlaceholder {
  return {
    state: "placeholder",
    slug,
    title: "Synthetic Placeholder Story",
    summary: "Synthetic placeholder story summary.",
    placeholder: {
      kind: "placeholder",
      label: "Synthetic story placeholder",
      reason: "awaiting-owner-content",
    },
  };
}

describe("selectFeaturedProjects and selectArchiveProjects", () => {
  it("selects projects by placement while preserving input order", () => {
    const featuredAlpha = createFeaturedProject("featured-alpha");
    const archiveAlpha = createArchiveProject("archive-alpha");
    const featuredBeta = createFeaturedProject("featured-beta");
    const archiveBeta = createArchiveProject("archive-beta");
    const projects: readonly Project[] = [featuredAlpha, archiveAlpha, featuredBeta, archiveBeta];

    expect(selectFeaturedProjects(projects)).toEqual([featuredAlpha, featuredBeta]);
    expect(selectArchiveProjects(projects)).toEqual([archiveAlpha, archiveBeta]);
  });

  it("returns new arrays without mutating or padding the input", () => {
    const onlyFeatured = createFeaturedProject("only-featured");
    const projects: readonly Project[] = [onlyFeatured];
    const originalProjects = [...projects];

    const featured = selectFeaturedProjects(projects);
    const archive = selectArchiveProjects(projects);

    expect(featured).toEqual([onlyFeatured]);
    expect(featured).toHaveLength(1);
    expect(archive).toEqual([]);
    expect(featured).not.toBe(projects);
    expect(archive).not.toBe(projects);
    expect(projects).toEqual(originalProjects);
  });

  it("returns empty selections when no projects match", () => {
    expect(selectFeaturedProjects([])).toEqual([]);
    expect(selectArchiveProjects([])).toEqual([]);

    const archiveOnly: readonly Project[] = [createArchiveProject("archive-only")];
    expect(selectFeaturedProjects(archiveOnly)).toEqual([]);

    const featuredOnly: readonly Project[] = [createFeaturedProject("featured-only")];
    expect(selectArchiveProjects(featuredOnly)).toEqual([]);
  });

  it("preserves duplicate slugs instead of deduplicating them", () => {
    const first = createFeaturedProject("duplicate-project");
    const second = createFeaturedProject("duplicate-project");
    const projects: readonly Project[] = [first, second];

    expect(selectFeaturedProjects(projects)).toEqual([first, second]);
    expect(deriveFeaturedProjectRouteParams(projects)).toEqual([
      { slug: "duplicate-project" },
      { slug: "duplicate-project" },
    ]);
  });
});

describe("selectPublishedStories", () => {
  it("selects only published stories and preserves input order", () => {
    const publishedAlpha = createPublishedStory("story-alpha");
    const placeholderAlpha = createPlaceholderStory("story-placeholder-alpha");
    const publishedBeta = createPublishedStory("story-beta");
    const placeholderBeta = createPlaceholderStory("story-placeholder-beta");
    const stories: readonly Story[] = [
      publishedAlpha,
      placeholderAlpha,
      publishedBeta,
      placeholderBeta,
    ];

    expect(selectPublishedStories(stories)).toEqual([publishedAlpha, publishedBeta]);
  });

  it("excludes placeholders even when no published stories exist", () => {
    const stories: readonly Story[] = [createPlaceholderStory("story-placeholder")];

    expect(selectPublishedStories(stories)).toEqual([]);
    expect(derivePublishedStoryRouteParams(stories)).toEqual([]);
  });

  it("returns a new array without mutating the input", () => {
    const published = createPublishedStory("story-only");
    const stories: readonly Story[] = [published];
    const originalStories = [...stories];

    const selected = selectPublishedStories(stories);

    expect(selected).toEqual([published]);
    expect(selected).not.toBe(stories);
    expect(stories).toEqual(originalStories);
  });
});

describe("route parameter derivation", () => {
  it("derives featured project params only for eligible featured projects", () => {
    const featured = createFeaturedProject("featured-route");
    const archive = createArchiveProject("archive-route");
    const projects: readonly Project[] = [archive, featured];

    expect(deriveFeaturedProjectRouteParams(projects)).toEqual([{ slug: "featured-route" }]);
    expect(deriveFeaturedProjectRouteParams(projects)).not.toBe(projects);
  });

  it("derives published story params only for eligible published stories", () => {
    const published = createPublishedStory("published-route");
    const placeholder = createPlaceholderStory("placeholder-route");
    const stories: readonly Story[] = [placeholder, published];

    expect(derivePublishedStoryRouteParams(stories)).toEqual([{ slug: "published-route" }]);
    expect(derivePublishedStoryRouteParams(stories)).not.toBe(stories);
  });

  it("preserves exact slugs and returns fresh objects and arrays on each call", () => {
    const projects: readonly Project[] = [
      createFeaturedProject("multi-part-project-slug"),
      createArchiveProject("archive-slug"),
      createFeaturedProject("second-featured-slug"),
    ];
    const stories: readonly Story[] = [
      createPublishedStory("multi-part-story-slug"),
      createPlaceholderStory("placeholder-slug"),
    ];

    const firstProjectParams = deriveFeaturedProjectRouteParams(projects);
    const secondProjectParams = deriveFeaturedProjectRouteParams(projects);
    const firstStoryParams = derivePublishedStoryRouteParams(stories);
    const secondStoryParams = derivePublishedStoryRouteParams(stories);

    expect(firstProjectParams).toEqual([
      { slug: "multi-part-project-slug" },
      { slug: "second-featured-slug" },
    ]);
    expect(firstStoryParams).toEqual([{ slug: "multi-part-story-slug" }]);
    expect(firstProjectParams).not.toBe(secondProjectParams);
    expect(firstProjectParams[0]).not.toBe(secondProjectParams[0]);
    expect(firstStoryParams).not.toBe(secondStoryParams);
    expect(firstStoryParams[0]).not.toBe(secondStoryParams[0]);
  });

  it("returns empty params for empty or ineligible collections", () => {
    const projects: readonly Project[] = [createArchiveProject("archive-only-route")];
    const stories: readonly Story[] = [createPlaceholderStory("placeholder-only-route")];

    expect(deriveFeaturedProjectRouteParams([])).toEqual([]);
    expect(deriveFeaturedProjectRouteParams(projects)).toEqual([]);
    expect(derivePublishedStoryRouteParams([])).toEqual([]);
    expect(derivePublishedStoryRouteParams(stories)).toEqual([]);
  });
});

describe("deriveSitemapRoutes", () => {
  it("orders home, featured projects, and published stories with trailing slashes", () => {
    const featuredBeta = createFeaturedProject("featured-beta");
    const featuredAlpha = createFeaturedProject("featured-alpha");
    const publishedBeta = createPublishedStory("story-beta");
    const publishedAlpha = createPublishedStory("story-alpha");
    const projects: readonly Project[] = [
      featuredBeta,
      createArchiveProject("archive-project"),
      featuredAlpha,
    ];
    const stories: readonly Story[] = [
      createPlaceholderStory("placeholder-story"),
      publishedBeta,
      publishedAlpha,
    ];

    expect(deriveSitemapRoutes(projects, stories)).toEqual([
      { kind: "home", path: "/" },
      { kind: "project", slug: "featured-beta", path: "/projects/featured-beta/" },
      { kind: "project", slug: "featured-alpha", path: "/projects/featured-alpha/" },
      { kind: "story", slug: "story-beta", path: "/stories/story-beta/" },
      { kind: "story", slug: "story-alpha", path: "/stories/story-alpha/" },
    ]);
  });

  it("returns only the home route for empty or ineligible collections", () => {
    expect(deriveSitemapRoutes([], [])).toEqual([{ kind: "home", path: "/" }]);

    const archiveOnly: readonly Project[] = [createArchiveProject("archive-sitemap")];
    const placeholderOnly: readonly Story[] = [createPlaceholderStory("placeholder-sitemap")];
    expect(deriveSitemapRoutes(archiveOnly, placeholderOnly)).toEqual([
      { kind: "home", path: "/" },
    ]);
  });

  it("includes only eligible entries without padding or inventing routes", () => {
    const featured = createFeaturedProject("one-featured-project");

    expect(deriveSitemapRoutes([featured], [])).toEqual([
      { kind: "home", path: "/" },
      { kind: "project", slug: "one-featured-project", path: "/projects/one-featured-project/" },
    ]);
  });

  it("does not mutate inputs and returns fresh route objects on each call", () => {
    const projects: readonly Project[] = [
      createFeaturedProject("sitemap-project"),
      createArchiveProject("sitemap-archive"),
    ];
    const stories: readonly Story[] = [
      createPublishedStory("sitemap-story"),
      createPlaceholderStory("sitemap-placeholder"),
    ];
    const originalProjects = structuredClone(projects);
    const originalStories = structuredClone(stories);

    const firstRoutes = deriveSitemapRoutes(projects, stories);
    const secondRoutes = deriveSitemapRoutes(projects, stories);

    expect(firstRoutes).toEqual(secondRoutes);
    expect(firstRoutes).not.toBe(secondRoutes);
    expect(firstRoutes[0]).not.toBe(secondRoutes[0]);
    expect(firstRoutes[1]).not.toBe(secondRoutes[1]);
    expect(firstRoutes[2]).not.toBe(secondRoutes[2]);
    expect(projects).toEqual(originalProjects);
    expect(stories).toEqual(originalStories);
  });
});
