import type {
  Project,
  ProjectArchive,
  ProjectFeatured,
  Slug,
  Story,
  StoryPublished,
} from "@/content/schema";

export interface SlugRouteParams {
  readonly slug: Slug;
}

export type SitemapRoute =
  | Readonly<{
      kind: "home";
      path: "/";
    }>
  | Readonly<{
      kind: "project";
      slug: Slug;
      path: `/projects/${string}/`;
    }>
  | Readonly<{
      kind: "story";
      slug: Slug;
      path: `/stories/${string}/`;
    }>;

/**
 * Selects owner-approved featured projects in input order. Archive projects
 * and unapproved entries are never eligible for case-study routes.
 */
export function selectFeaturedProjects(projects: readonly Project[]): readonly ProjectFeatured[] {
  return projects.filter(
    (project): project is ProjectFeatured =>
      project.placement === "featured" && project.ownerApproved === true,
  );
}

export function selectArchiveProjects(projects: readonly Project[]): readonly ProjectArchive[] {
  return projects.filter((project): project is ProjectArchive => project.placement === "archive");
}

/**
 * Selects published stories that are owner-approved and confirmed as real
 * experience. Placeholder stories are never eligible for public routes.
 */
export function selectPublishedStories(stories: readonly Story[]): readonly StoryPublished[] {
  return stories.filter(
    (story): story is StoryPublished =>
      story.state === "published" &&
      story.ownerApproved === true &&
      story.realExperienceConfirmed === true,
  );
}

export function deriveFeaturedProjectRouteParams(
  projects: readonly Project[],
): readonly SlugRouteParams[] {
  return selectFeaturedProjects(projects).map((project) => ({ slug: project.slug }));
}

export function derivePublishedStoryRouteParams(
  stories: readonly Story[],
): readonly SlugRouteParams[] {
  return selectPublishedStories(stories).map((story) => ({ slug: story.slug }));
}

/**
 * Derives deterministic root-relative sitemap inputs: home, then eligible
 * featured projects in input order, then eligible published stories in input
 * order. Canonical URLs and sitemap metadata are owned by T018.
 */
export function deriveSitemapRoutes(
  projects: readonly Project[],
  stories: readonly Story[],
): readonly SitemapRoute[] {
  const homeRoute: SitemapRoute = { kind: "home", path: "/" };
  const projectRoutes = deriveFeaturedProjectRouteParams(projects).map(
    ({ slug }): SitemapRoute => ({
      kind: "project",
      slug,
      path: `/projects/${slug}/`,
    }),
  );
  const storyRoutes = derivePublishedStoryRouteParams(stories).map(({ slug }): SitemapRoute => ({
    kind: "story",
    slug,
    path: `/stories/${slug}/`,
  }));

  return [homeRoute, ...projectRoutes, ...storyRoutes];
}
