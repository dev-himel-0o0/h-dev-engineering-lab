import type { ZodType } from "zod";
import { describe, expect, it } from "vitest";
import {
  AboutSchema,
  CaptionAssetSchema,
  ContactSchema,
  DocumentAssetSchema,
  EducationSchema,
  EngineeringLabSchema,
  ExperienceSchema,
  HttpsUrlSchema,
  ImageAssetSchema,
  ImageSlotSchema,
  MediaAssetSchema,
  MetricEvidenceSchema,
  NonEmptyTextSchema,
  PlaceholderSchema,
  ProfileSchema,
  ProjectArchiveSchema,
  ProjectFeaturedSchema,
  ProjectSchema,
  ProseBlockSchema,
  ProseBlocksSchema,
  ProseSlotSchema,
  SiteConfigSchema,
  SkillsSchema,
  SlugSchema,
  StorySchema,
  TranscriptSchema,
  ValidationModeSchema,
  VideoAssetSchema,
  VideoResumePublishedSchema,
  VideoResumeSchema,
} from "@/content/schema";
import type {
  MetricEvidence,
  ProjectArchive,
  StoryPlaceholder,
  ValidationMode,
} from "@/content/schema";
import { derivePublishedStoryRouteParams, selectPublishedStories } from "@/lib/content";
import {
  ContentValidationError,
  parseContentValidationMode,
  requireValidatedContentForGeneration,
  validateContentModules,
} from "@/lib/content-validation";
import type {
  ContentModuleInput,
  ContentValidationIssue,
  ContentValidationResult,
} from "@/lib/content-validation";
import {
  NPM_USER_REPORTED_PEAK_WEEKLY_INSTALLS_LABEL,
  validateContactApproval,
  validateSlugCollection,
} from "@/lib/validation";
import {
  createAbout,
  createCompleteProductionModules,
  createContact,
  createEducation,
  createEngineeringLab,
  createExperience,
  createFeaturedProject,
  createMediaAsset,
  createProfile,
  createPublishedStory,
  createPublishedVideoResume,
  createSiteConfig,
  createSkills,
  replaceModuleValue,
} from "../fixtures/content-fixtures";

const VALIDATION_MODES = ["local-development", "preview", "production-release"] as const;

const PROJECT_ONE_SOURCE = "src/content/projects/project-one.ts";
const PROJECT_THREE_SOURCE = "src/content/projects/project-three.ts";
const STORY_ONE_SOURCE = "src/content/stories/story-one.ts";
const STORY_TWO_SOURCE = "src/content/stories/story-two.ts";

interface SchemaIssueShape {
  readonly path: readonly PropertyKey[];
  readonly message: string;
}

function schemaIssues(schema: ZodType, value: unknown): readonly SchemaIssueShape[] {
  const result = schema.safeParse(value);
  expect(result.success).toBe(false);
  if (result.success) {
    throw new Error("Expected schema validation to fail.");
  }
  return result.error.issues;
}

function expectValidationFailure(
  result: ContentValidationResult,
): readonly ContentValidationIssue[] {
  expect(result.ok).toBe(false);
  if (result.ok) {
    throw new Error("Expected content validation to fail.");
  }
  expect(result).not.toHaveProperty("bundle");
  return result.issues;
}

function expectValidationSuccess(result: ContentValidationResult) {
  expect(result.ok).toBe(true);
  if (!result.ok) {
    throw new Error("Expected content validation to pass.");
  }
  return result;
}

interface ExpectedValidationIssue {
  readonly code: ContentValidationIssue["code"];
  readonly severity?: ContentValidationIssue["severity"];
  readonly source?: string;
  readonly path?: readonly (string | number)[];
}

function hasValidationIssue(
  issues: readonly ContentValidationIssue[],
  expected: ExpectedValidationIssue,
): boolean {
  return issues.some(
    (issue) =>
      issue.code === expected.code &&
      (expected.severity === undefined || issue.severity === expected.severity) &&
      (expected.source === undefined || issue.source === expected.source) &&
      (expected.path === undefined ||
        (issue.path.length === expected.path.length &&
          issue.path.every((segment, index) => segment === expected.path?.[index]))),
  );
}

function createUserReportedNpmMetric(): MetricEvidence {
  return {
    label: NPM_USER_REPORTED_PEAK_WEEKLY_INSTALLS_LABEL,
    value: "321 peak weekly installs",
    source: {
      kind: "npm",
      label: "Synthetic npm package page",
      url: "https://www.npmjs.com/package/synthetic-package",
    },
    period: {
      label: "Synthetic peak week",
      chronology: {
        kind: "period",
        start: { precision: "year", year: 2026 },
      },
    },
    provenance: "user-reported",
    publicationApproved: true,
    notes: "Synthetic fixture; not a portfolio metric.",
  };
}

function createArchiveProject(slug: string = "synthetic-archive"): ProjectArchive {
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

function createVideoAsset() {
  return {
    id: "sample-video",
    kind: "video",
    path: "/media/video/sample-video.mp4",
    mimeType: "video/mp4",
    width: 1280,
    height: 720,
    durationSeconds: 30,
    source: { kind: "owner-supplied" },
  };
}

function createCaptionAsset() {
  return {
    id: "sample-captions",
    kind: "caption",
    path: "/media/captions/sample-captions.vtt",
    mimeType: "text/vtt",
    language: "en",
    source: { kind: "owner-supplied" },
  };
}

function createDocumentAsset() {
  return {
    id: "sample-resume",
    kind: "document",
    path: "/media/resume/sample-resume.pdf",
    mimeType: "application/pdf",
    title: "Synthetic résumé document",
    source: { kind: "owner-supplied" },
  };
}

function createImagePlaceholder() {
  return {
    kind: "placeholder",
    intendedKind: "image",
    label: "Synthetic missing image",
    reason: "awaiting-owner-asset",
  };
}

function createDocumentPlaceholder() {
  return {
    kind: "placeholder",
    intendedKind: "document",
    label: "Synthetic missing document",
    reason: "awaiting-owner-content",
  };
}

function createProsePlaceholder() {
  return {
    kind: "placeholder",
    intendedKind: "prose",
    label: "Synthetic missing prose",
    reason: "awaiting-owner-content",
  };
}

function createChronologyPlaceholder() {
  return {
    kind: "placeholder",
    intendedKind: "chronology",
    label: "Synthetic unconfirmed chronology",
    reason: "awaiting-owner-confirmation",
  };
}

function createExperiencePlaceholderEntry() {
  return {
    state: "placeholder",
    id: "synthetic-experience",
    organization: "Synthetic Organization",
    role: "Synthetic Role",
    relationship: "employer",
    placeholder: {
      kind: "placeholder",
      label: "Synthetic experience placeholder",
      reason: "awaiting-owner-content",
    },
  };
}

function createStoryPlaceholderEntry(): StoryPlaceholder {
  return {
    state: "placeholder",
    slug: "synthetic-placeholder-story",
    title: "Synthetic Placeholder Story",
    summary: "Synthetic placeholder story summary.",
    placeholder: {
      kind: "placeholder",
      label: "Synthetic story placeholder",
      reason: "awaiting-owner-content",
    },
  };
}

function createVideoResumePlaceholderEntry() {
  return {
    state: "placeholder",
    intendedKind: "video",
    placeholder: {
      kind: "placeholder",
      label: "Synthetic video résumé placeholder",
      reason: "awaiting-owner-asset",
    },
  };
}

describe("content schema validation", () => {
  it("accepts only the three explicit validation mode values", () => {
    for (const mode of VALIDATION_MODES) {
      expect(ValidationModeSchema.safeParse(mode).success).toBe(true);
    }

    for (const invalidMode of [
      "",
      "Preview",
      " preview",
      "preview ",
      "production_release",
      "staging",
      null,
      undefined,
      1,
    ]) {
      expect(ValidationModeSchema.safeParse(invalidMode).success).toBe(false);
    }
  });

  it("enforces non-empty text, HTTPS URLs, and strict object keys", () => {
    expect(NonEmptyTextSchema.safeParse("Synthetic text").success).toBe(true);
    expect(NonEmptyTextSchema.safeParse("Synthetic text").data).toBe("Synthetic text");
    for (const blank of ["", "   ", "\t\n", " \u00A0 "]) {
      expect(NonEmptyTextSchema.safeParse(blank).success).toBe(false);
    }

    const validUrl = "https://example.com/synthetic/path";
    expect(HttpsUrlSchema.safeParse(validUrl).success).toBe(true);
    for (const invalidUrl of [
      "http://example.com",
      "javascript:alert(1)",
      "https://",
      " https://example.com",
      "https://example.com/with space",
      "https://example.com/\n",
      "https://example.com\\synthetic",
      "",
    ]) {
      expect(HttpsUrlSchema.safeParse(invalidUrl).success).toBe(false);
    }

    const strictCases: readonly { readonly schema: ZodType; readonly value: unknown }[] = [
      { schema: SiteConfigSchema, value: { ...createSiteConfig(), unexpected: true } },
      { schema: ContactSchema, value: { ...createContact(), unexpected: true } },
      { schema: PlaceholderSchema, value: { ...createImagePlaceholder(), unexpected: true } },
      {
        schema: MetricEvidenceSchema,
        value: { ...createUserReportedNpmMetric(), unexpected: true },
      },
    ];
    for (const testCase of strictCases) {
      expect(testCase.schema.safeParse(testCase.value).success).toBe(false);
    }
  });

  it("validates site configuration and profile constraints", () => {
    expect(SiteConfigSchema.safeParse(createSiteConfig()).success).toBe(true);
    expect(ProfileSchema.safeParse(createProfile()).success).toBe(true);

    expect(
      schemaIssues(SiteConfigSchema, {
        ...createSiteConfig(),
        canonicalUrl: "http://example.com",
      }),
    ).toContainEqual(expect.objectContaining({ path: ["canonicalUrl"] }));
    expect(
      schemaIssues(SiteConfigSchema, { ...createSiteConfig(), socialLinks: [] }),
    ).toContainEqual(expect.objectContaining({ path: ["socialLinks"] }));
    expect(
      schemaIssues(SiteConfigSchema, {
        ...createSiteConfig(),
        navigation: [{ label: "Home", href: "#unknown", scope: "primary" }],
      }),
    ).toContainEqual(expect.objectContaining({ path: ["navigation", 0, "href"] }));
    expect(schemaIssues(SiteConfigSchema, { ...createSiteConfig(), title: "   " })).toContainEqual(
      expect.objectContaining({ path: ["title"] }),
    );
    expect(schemaIssues(SiteConfigSchema, { ...createSiteConfig(), locale: "fr" })).toContainEqual(
      expect.objectContaining({ path: ["locale"] }),
    );

    expect(
      schemaIssues(ProfileSchema, {
        ...createProfile(),
        designation: "Synthetic Engineer",
      }),
    ).toContainEqual(expect.objectContaining({ path: ["designation"] }));
    const wrongPhotoSlot = schemaIssues(ProfileSchema, {
      ...createProfile(),
      photo: { kind: "video", assetId: "synthetic-video" },
    });
    expect(wrongPhotoSlot.some((issue) => issue.path[0] === "photo")).toBe(true);
    expect(
      ProfileSchema.safeParse({
        ...createProfile(),
        resume: createDocumentPlaceholder(),
      }).success,
    ).toBe(true);
  });

  it("validates contact channels and explicit approval literals", () => {
    const email = "synthetic.person@example.com";
    expect(ContactSchema.safeParse({ email }).success).toBe(true);
    expect(
      ContactSchema.safeParse({
        email,
        phone: { value: "+15551234567", publicApproved: true },
        location: { value: "Synthetic City", publicApproved: true },
        whatsapp: { value: "+15557654321", publicApproved: true },
      }).success,
    ).toBe(true);

    const unapprovedCases = [
      {
        channel: "phone",
        value: { value: "+15551234567", publicApproved: false },
      },
      {
        channel: "location",
        value: { value: "Synthetic City", publicApproved: false },
      },
      {
        channel: "whatsapp",
        value: { value: "+15557654321", publicApproved: false },
      },
    ];
    for (const { channel, value } of unapprovedCases) {
      expect(schemaIssues(ContactSchema, { email, [channel]: value })).toContainEqual(
        expect.objectContaining({ path: [channel, "publicApproved"] }),
      );
    }

    expect(schemaIssues(ContactSchema, { email, phone: { value: "+15551234567" } })).toContainEqual(
      expect.objectContaining({ path: ["phone", "publicApproved"] }),
    );
    expect(schemaIssues(ContactSchema, { email: "not-an-email" })).toContainEqual(
      expect.objectContaining({ path: ["email"] }),
    );
    expect(
      schemaIssues(ContactSchema, {
        email,
        phone: { value: "not-a-phone", publicApproved: true },
      }),
    ).toContainEqual(expect.objectContaining({ path: ["phone", "value"] }));
    expect(
      schemaIssues(ContactSchema, {
        email,
        location: { value: "   ", publicApproved: true },
      }),
    ).toContainEqual(expect.objectContaining({ path: ["location", "value"] }));
  });

  it("validates image assets, alt text, source provenance, and safe paths", () => {
    const image = createMediaAsset();
    expect(ImageAssetSchema.safeParse(image).success).toBe(true);
    expect(MediaAssetSchema.safeParse(image).success).toBe(true);
    expect(
      ImageAssetSchema.safeParse({
        ...image,
        alt: { decorative: true, alt: "" },
      }).success,
    ).toBe(true);
    expect(
      ImageAssetSchema.safeParse({
        ...image,
        source: { kind: "project-repository", url: "https://github.com/example/repo" },
      }).success,
    ).toBe(true);

    expect(
      schemaIssues(ImageAssetSchema, {
        ...image,
        alt: { decorative: false, alt: "   " },
      }),
    ).toContainEqual(expect.objectContaining({ path: ["alt", "alt"] }));
    expect(
      schemaIssues(ImageAssetSchema, {
        ...image,
        alt: { decorative: true, alt: "Unexpected description" },
      }),
    ).toContainEqual(expect.objectContaining({ path: ["alt", "alt"] }));

    const mutableImage: Record<string, unknown> = { ...image };
    delete mutableImage.alt;
    expect(schemaIssues(ImageAssetSchema, mutableImage)).toContainEqual(
      expect.objectContaining({ path: ["alt"] }),
    );
    const missingSource: Record<string, unknown> = { ...image };
    delete missingSource.source;
    expect(schemaIssues(ImageAssetSchema, missingSource)).toContainEqual(
      expect.objectContaining({ path: ["source"] }),
    );

    for (const invalidDimension of [{ width: 0 }, { width: 1.5 }, { height: -1 }, { height: 0 }]) {
      const issues = schemaIssues(ImageAssetSchema, { ...image, ...invalidDimension });
      const field = "width" in invalidDimension ? "width" : "height";
      expect(issues).toContainEqual(expect.objectContaining({ path: [field] }));
    }

    for (const invalidPath of [
      "/media/images/../secret.avif",
      "/media/images/./sample.avif",
      "/media/other/sample.avif",
      "/media/images/sample",
    ]) {
      expect(schemaIssues(ImageAssetSchema, { ...image, path: invalidPath })).toEqual(
        expect.arrayContaining([expect.objectContaining({ path: ["path"] })]),
      );
    }
    expect(
      schemaIssues(ImageAssetSchema, {
        ...image,
        path: "/media/images/sample.webp",
      }),
    ).toContainEqual(expect.objectContaining({ path: ["mimeType"] }));
    expect(schemaIssues(ImageAssetSchema, { ...image, mimeType: "image/svg+xml" })).toContainEqual(
      expect.objectContaining({ path: ["mimeType"] }),
    );
    expect(
      schemaIssues(ImageAssetSchema, {
        ...image,
        source: { kind: "project-repository" },
      }),
    ).toContainEqual(expect.objectContaining({ path: ["source", "url"] }));
    expect(
      schemaIssues(ImageAssetSchema, {
        ...image,
        source: { kind: "project-live-site", url: "http://example.com" },
      }),
    ).toContainEqual(expect.objectContaining({ path: ["source", "url"] }));
    expect(schemaIssues(MediaAssetSchema, { ...image, kind: "audio" }).length).toBeGreaterThan(0);
  });

  it("validates video, caption, and document asset metadata and paths", () => {
    const video = createVideoAsset();
    const caption = createCaptionAsset();
    const document = createDocumentAsset();

    for (const asset of [video, caption, document]) {
      expect(MediaAssetSchema.safeParse(asset).success).toBe(true);
    }
    expect(VideoAssetSchema.safeParse(video).success).toBe(true);
    expect(CaptionAssetSchema.safeParse(caption).success).toBe(true);
    expect(DocumentAssetSchema.safeParse(document).success).toBe(true);

    const missingDuration: Record<string, unknown> = { ...video };
    delete missingDuration.durationSeconds;
    expect(schemaIssues(VideoAssetSchema, missingDuration)).toContainEqual(
      expect.objectContaining({ path: ["durationSeconds"] }),
    );
    for (const invalidDuration of [0, -5, 1.5]) {
      expect(
        schemaIssues(VideoAssetSchema, { ...video, durationSeconds: invalidDuration }),
      ).toContainEqual(expect.objectContaining({ path: ["durationSeconds"] }));
    }
    expect(
      schemaIssues(VideoAssetSchema, { ...video, path: "/media/images/sample-video.mp4" }),
    ).toContainEqual(expect.objectContaining({ path: ["path"] }));
    expect(
      schemaIssues(VideoAssetSchema, { ...video, path: "/media/video/sample-video.webm" }),
    ).toContainEqual(expect.objectContaining({ path: ["mimeType"] }));

    expect(schemaIssues(CaptionAssetSchema, { ...caption, mimeType: "text/plain" })).toContainEqual(
      expect.objectContaining({ path: ["mimeType"] }),
    );
    expect(schemaIssues(CaptionAssetSchema, { ...caption, language: "fr" })).toContainEqual(
      expect.objectContaining({ path: ["language"] }),
    );
    expect(
      schemaIssues(CaptionAssetSchema, { ...caption, path: "/media/captions/sample.txt" }),
    ).toContainEqual(expect.objectContaining({ path: ["path"] }));

    expect(schemaIssues(DocumentAssetSchema, { ...document, title: "   " })).toContainEqual(
      expect.objectContaining({ path: ["title"] }),
    );
    expect(
      schemaIssues(DocumentAssetSchema, { ...document, mimeType: "text/plain" }),
    ).toContainEqual(expect.objectContaining({ path: ["mimeType"] }));
    expect(
      schemaIssues(DocumentAssetSchema, { ...document, path: "/media/resume/resume.docx" }),
    ).toContainEqual(expect.objectContaining({ path: ["path"] }));
  });

  it("validates featured and archive project placements and rejects invalid states", () => {
    const featured = createFeaturedProject("synthetic-project");
    const archive = createArchiveProject();
    expect(ProjectFeaturedSchema.safeParse(featured).success).toBe(true);
    expect(ProjectArchiveSchema.safeParse(archive).success).toBe(true);
    expect(ProjectSchema.safeParse(featured).success).toBe(true);
    expect(ProjectSchema.safeParse(archive).success).toBe(true);

    expect(
      schemaIssues(ProjectFeaturedSchema, { ...featured, ownerApproved: false }),
    ).toContainEqual(expect.objectContaining({ path: ["ownerApproved"] }));
    expect(schemaIssues(ProjectFeaturedSchema, { ...featured, summary: "   " })).toContainEqual(
      expect.objectContaining({ path: ["summary"] }),
    );
    expect(schemaIssues(ProjectFeaturedSchema, { ...featured, technologies: [] })).toContainEqual(
      expect.objectContaining({ path: ["technologies"] }),
    );
    expect(schemaIssues(ProjectFeaturedSchema, { ...featured, status: "draft" })).toContainEqual(
      expect.objectContaining({ path: ["status"] }),
    );
    expect(
      schemaIssues(ProjectFeaturedSchema, {
        ...featured,
        purpose: {
          kind: "prose",
          blocks: [{ type: "html", html: "<p>Unsafe raw HTML</p>" }],
        },
      }).some((issue) => issue.path[0] === "purpose"),
    ).toBe(true);
    expect(schemaIssues(ProjectSchema, { ...featured, placement: "draft" }).length).toBeGreaterThan(
      0,
    );

    expect(schemaIssues(ProjectArchiveSchema, { ...archive, technologies: [] })).toContainEqual(
      expect.objectContaining({ path: ["technologies"] }),
    );
    expect(
      schemaIssues(ProjectArchiveSchema, { ...archive, links: { live: "http://example.com" } }),
    ).toContainEqual(expect.objectContaining({ path: ["links", "live"] }));
    expect(
      schemaIssues(ProjectArchiveSchema, {
        ...archive,
        ownerApproved: true,
      }).length,
    ).toBeGreaterThan(0);
  });

  it("validates story states and required publication approvals", () => {
    const published = createPublishedStory("synthetic-story");
    const placeholder = createStoryPlaceholderEntry();
    expect(StorySchema.safeParse(published).success).toBe(true);
    expect(StorySchema.safeParse(placeholder).success).toBe(true);

    expect(schemaIssues(StorySchema, { ...published, ownerApproved: false })).toContainEqual(
      expect.objectContaining({ path: ["ownerApproved"] }),
    );
    expect(
      schemaIssues(StorySchema, { ...published, realExperienceConfirmed: false }),
    ).toContainEqual(expect.objectContaining({ path: ["realExperienceConfirmed"] }));
    expect(schemaIssues(StorySchema, { ...published, title: "   " })).toContainEqual(
      expect.objectContaining({ path: ["title"] }),
    );
    expect(schemaIssues(StorySchema, { ...published, summary: "" })).toContainEqual(
      expect.objectContaining({ path: ["summary"] }),
    );
    expect(schemaIssues(StorySchema, { ...published, body: [] })).toContainEqual(
      expect.objectContaining({ path: ["body"] }),
    );
    expect(
      schemaIssues(StorySchema, {
        ...published,
        body: [{ type: "mdx", source: "<Component />" }],
      }).some((issue) => issue.path[0] === "body"),
    ).toBe(true);
    expect(
      schemaIssues(StorySchema, {
        ...placeholder,
        placeholder: { ...placeholder.placeholder, label: "   " },
      }),
    ).toContainEqual(expect.objectContaining({ path: ["placeholder", "label"] }));
    expect(schemaIssues(StorySchema, { ...published, state: "draft" }).length).toBeGreaterThan(0);
  });

  it("validates video résumé publication, captions, transcript, and duration bounds", () => {
    const published = createPublishedVideoResume();
    expect(VideoResumePublishedSchema.safeParse(published).success).toBe(true);
    expect(VideoResumeSchema.safeParse(published).success).toBe(true);
    expect(VideoResumeSchema.safeParse(createVideoResumePlaceholderEntry()).success).toBe(true);

    const withoutCaptions: Record<string, unknown> = { ...createPublishedVideoResume() };
    delete withoutCaptions.captions;
    expect(
      VideoResumePublishedSchema.safeParse({
        ...withoutCaptions,
        transcript: { complete: true, text: "Synthetic complete transcript." },
      }).success,
    ).toBe(true);
    expect(schemaIssues(VideoResumePublishedSchema, withoutCaptions)).toContainEqual(
      expect.objectContaining({ path: ["captions"] }),
    );

    expect(
      schemaIssues(TranscriptSchema, { complete: false, text: "Synthetic transcript." }),
    ).toContainEqual(expect.objectContaining({ path: ["complete"] }));
    expect(schemaIssues(TranscriptSchema, { complete: true, text: "   " })).toContainEqual(
      expect.objectContaining({ path: ["text"] }),
    );
    expect(
      schemaIssues(VideoResumePublishedSchema, {
        ...published,
        transcript: { complete: false, text: "Synthetic transcript." },
      }),
    ).toContainEqual(expect.objectContaining({ path: ["transcript", "complete"] }));
    expect(
      schemaIssues(VideoResumePublishedSchema, { ...published, transcript: { complete: true } }),
    ).toContainEqual(expect.objectContaining({ path: ["transcript", "text"] }));

    expect(VideoResumePublishedSchema.safeParse(createPublishedVideoResume(1)).success).toBe(true);
    expect(VideoResumePublishedSchema.safeParse(createPublishedVideoResume(120)).success).toBe(
      true,
    );
    for (const invalidDuration of [0, 121, 90.5]) {
      expect(
        schemaIssues(VideoResumePublishedSchema, createPublishedVideoResume(invalidDuration)),
      ).toContainEqual(expect.objectContaining({ path: ["durationSeconds"] }));
    }

    expect(
      schemaIssues(VideoResumePublishedSchema, { ...published, ownerApproved: false }),
    ).toContainEqual(expect.objectContaining({ path: ["ownerApproved"] }));
    const missingVideo: Record<string, unknown> = { ...published };
    delete missingVideo.video;
    expect(schemaIssues(VideoResumePublishedSchema, missingVideo)).toContainEqual(
      expect.objectContaining({ path: ["video"] }),
    );
    expect(
      schemaIssues(VideoResumePublishedSchema, {
        ...published,
        video: { kind: "image", assetId: "synthetic-image" },
      }).some((issue) => issue.path[0] === "video"),
    ).toBe(true);
    expect(
      schemaIssues(VideoResumePublishedSchema, {
        ...published,
        captions: createImagePlaceholder(),
      }).some((issue) => issue.path[0] === "captions"),
    ).toBe(true);
    expect(
      schemaIssues(VideoResumePublishedSchema, { ...published, designation: "   " }),
    ).toContainEqual(expect.objectContaining({ path: ["designation"] }));
  });

  it("validates every structured prose block and rejects raw HTML and MDX", () => {
    const proseBlocks = [
      {
        type: "paragraph",
        text: "Synthetic technical prose with Result<T, E> and LCP <= 2.5.",
      },
      {
        type: "heading",
        id: "synthetic-heading",
        level: "h2",
        text: "Synthetic heading",
      },
      {
        type: "heading",
        id: "synthetic-subheading",
        level: "h3",
        text: "Synthetic subheading",
      },
      {
        type: "list",
        ordered: false,
        items: ["Synthetic item one", "Synthetic item two"],
      },
      {
        type: "list",
        ordered: true,
        items: ["Synthetic ordered item"],
      },
      {
        type: "quote",
        text: "Synthetic quote.",
        attribution: "Synthetic attribution",
      },
      {
        type: "figure",
        image: { kind: "image", assetId: "synthetic-figure" },
        caption: "Synthetic figure caption.",
      },
      {
        type: "figure",
        image: createImagePlaceholder(),
      },
    ];

    expect(ProseBlocksSchema.safeParse(proseBlocks).success).toBe(true);
    for (const block of proseBlocks) {
      expect(ProseBlockSchema.safeParse(block).success).toBe(true);
    }
    expect(ProseSlotSchema.safeParse({ kind: "prose", blocks: proseBlocks }).success).toBe(true);
    expect(ProseSlotSchema.safeParse(createProsePlaceholder()).success).toBe(true);

    expect(ProseBlocksSchema.safeParse([]).success).toBe(false);
    expect(schemaIssues(ProseBlockSchema, { type: "paragraph", text: "   " })).toContainEqual(
      expect.objectContaining({ path: ["text"] }),
    );
    expect(
      schemaIssues(ProseBlockSchema, {
        type: "heading",
        id: "synthetic-heading",
        level: "h1",
        text: "Synthetic heading",
      }),
    ).toContainEqual(expect.objectContaining({ path: ["level"] }));
    expect(
      schemaIssues(ProseBlockSchema, {
        type: "heading",
        id: "Invalid Heading Id",
        level: "h2",
        text: "Synthetic heading",
      }),
    ).toContainEqual(expect.objectContaining({ path: ["id"] }));
    expect(
      schemaIssues(ProseBlockSchema, { type: "list", ordered: false, items: [] }),
    ).toContainEqual(expect.objectContaining({ path: ["items"] }));
    expect(
      schemaIssues(ProseBlockSchema, {
        type: "list",
        ordered: false,
        items: ["Synthetic item", "   "],
      }),
    ).toContainEqual(expect.objectContaining({ path: ["items", 1] }));
    expect(
      schemaIssues(ProseBlockSchema, { type: "quote", text: "Synthetic quote.", extra: true }),
    ).toContainEqual(expect.objectContaining({ path: [] }));
    expect(
      schemaIssues(ProseBlockSchema, {
        type: "figure",
        image: { kind: "video", assetId: "synthetic-video" },
      }).some((issue) => issue.path[0] === "image"),
    ).toBe(true);

    for (const prohibitedBlock of [
      { type: "html", html: "<p>Unsafe raw HTML</p>" },
      { type: "mdx", source: "export default function Synthetic() {}" },
      { type: "raw-html", content: "<script>alert(1)</script>" },
      "<p>Raw string block</p>",
    ]) {
      expect(ProseBlocksSchema.safeParse([prohibitedBlock]).success).toBe(false);
    }
    expect(ProseSlotSchema.safeParse({ kind: "prose", blocks: [] }).success).toBe(false);
    expect(
      ProseSlotSchema.safeParse({
        kind: "placeholder",
        intendedKind: "image",
        label: "Synthetic malformed prose placeholder",
        reason: "awaiting-owner-content",
      }).success,
    ).toBe(false);
  });

  it("validates metric evidence, provenance, numeric bounds, and chronology", () => {
    const metric = createUserReportedNpmMetric();
    expect(MetricEvidenceSchema.safeParse(metric).success).toBe(true);
    expect(
      MetricEvidenceSchema.safeParse({
        label: "Synthetic verified deployments",
        value: "42 synthetic deployments",
        source: { kind: "owner-report", label: "Synthetic owner report" },
        period: {
          label: "Synthetic verification period",
          chronology: {
            kind: "period",
            start: { precision: "year", year: 2026 },
            end: { precision: "year", year: 2026 },
          },
        },
        provenance: "verified",
        publicationApproved: true,
      }).success,
    ).toBe(true);

    for (const requiredField of [
      "label",
      "value",
      "source",
      "period",
      "provenance",
      "publicationApproved",
    ] as const) {
      const mutableMetric: Record<string, unknown> = { ...metric };
      delete mutableMetric[requiredField];
      expect(schemaIssues(MetricEvidenceSchema, mutableMetric)).toContainEqual(
        expect.objectContaining({ path: [requiredField] }),
      );
    }
    expect(schemaIssues(MetricEvidenceSchema, { ...metric, label: "   " })).toContainEqual(
      expect.objectContaining({ path: ["label"] }),
    );
    expect(schemaIssues(MetricEvidenceSchema, { ...metric, value: "" })).toContainEqual(
      expect.objectContaining({ path: ["value"] }),
    );
    expect(
      schemaIssues(MetricEvidenceSchema, {
        ...metric,
        source: { kind: "npm" },
      }),
    ).toContainEqual(expect.objectContaining({ path: ["source", "label"] }));
    expect(
      schemaIssues(MetricEvidenceSchema, {
        ...metric,
        source: { ...metric.source, url: "http://example.com" },
      }),
    ).toContainEqual(expect.objectContaining({ path: ["source", "url"] }));
    expect(
      schemaIssues(MetricEvidenceSchema, { ...metric, provenance: "estimated" }),
    ).toContainEqual(expect.objectContaining({ path: ["provenance"] }));
    expect(
      schemaIssues(MetricEvidenceSchema, {
        ...metric,
        source: { ...metric.source, kind: "social-media" },
      }),
    ).toContainEqual(expect.objectContaining({ path: ["source", "kind"] }));
    expect(
      schemaIssues(MetricEvidenceSchema, { ...metric, publicationApproved: false }),
    ).toContainEqual(expect.objectContaining({ path: ["publicationApproved"] }));
    expect(schemaIssues(MetricEvidenceSchema, { ...metric, value: 321 })).toContainEqual(
      expect.objectContaining({ path: ["value"] }),
    );
    expect(schemaIssues(MetricEvidenceSchema, { value: 321 }).length).toBeGreaterThan(0);

    expect(
      schemaIssues(MetricEvidenceSchema, {
        ...metric,
        period: { label: "Synthetic period" },
      }),
    ).toContainEqual(expect.objectContaining({ path: ["period", "chronology"] }));
    expect(
      schemaIssues(MetricEvidenceSchema, {
        ...metric,
        period: {
          ...metric.period,
          chronology: {
            kind: "period",
            start: { precision: "day", date: "2026-05-02" },
            end: { precision: "day", date: "2026-05-01" },
          },
        },
      }),
    ).toContainEqual(expect.objectContaining({ path: ["period", "chronology", "end"] }));
    expect(
      schemaIssues(MetricEvidenceSchema, {
        ...metric,
        period: {
          ...metric.period,
          chronology: {
            kind: "period",
            start: { precision: "year", year: 1899 },
          },
        },
      }),
    ).toContainEqual(expect.objectContaining({ path: ["period", "chronology", "start", "year"] }));
    expect(
      schemaIssues(MetricEvidenceSchema, {
        ...metric,
        period: {
          ...metric.period,
          chronology: {
            kind: "period",
            start: { precision: "month", year: 2026, month: 13 },
          },
        },
      }),
    ).toContainEqual(expect.objectContaining({ path: ["period", "chronology", "start", "month"] }));
    expect(
      schemaIssues(MetricEvidenceSchema, {
        ...metric,
        period: {
          ...metric.period,
          chronology: {
            kind: "period",
            start: { precision: "day", date: "2026-02-30" },
          },
        },
      }),
    ).toContainEqual(expect.objectContaining({ path: ["period", "chronology", "start", "date"] }));
  });

  it("validates placeholder structures across all documented reasons and kinds", () => {
    for (const reason of [
      "awaiting-owner-content",
      "awaiting-owner-asset",
      "awaiting-owner-approval",
      "awaiting-owner-confirmation",
      "not-yet-recorded",
    ]) {
      const result = PlaceholderSchema.safeParse({
        kind: "placeholder",
        label: "Synthetic placeholder",
        reason,
      });
      expect(result.success).toBe(true);
    }

    expect(
      schemaIssues(PlaceholderSchema, {
        kind: "placeholder",
        label: "   ",
        reason: "awaiting-owner-content",
      }),
    ).toContainEqual(expect.objectContaining({ path: ["label"] }));
    expect(
      schemaIssues(PlaceholderSchema, {
        kind: "placeholder",
        label: "Synthetic placeholder",
        reason: "unknown-reason",
      }),
    ).toContainEqual(expect.objectContaining({ path: ["reason"] }));
    const missingLabel: Record<string, unknown> = {
      kind: "placeholder",
      reason: "awaiting-owner-content",
    };
    expect(schemaIssues(PlaceholderSchema, missingLabel)).toContainEqual(
      expect.objectContaining({ path: ["label"] }),
    );
    expect(
      schemaIssues(ImageSlotSchema, {
        kind: "placeholder",
        intendedKind: "video",
        label: "Synthetic malformed image placeholder",
        reason: "awaiting-owner-asset",
      }).length,
    ).toBeGreaterThan(0);
    expect(
      schemaIssues(ImageSlotSchema, {
        kind: "placeholder",
        intendedKind: "image",
        label: "Synthetic ambiguous placeholder",
        reason: "awaiting-owner-content",
        extra: true,
      }).length,
    ).toBeGreaterThan(0);
  });

  it("validates About, Skills, Education, and Experience entities", () => {
    expect(AboutSchema.safeParse(createAbout()).success).toBe(true);
    expect(SkillsSchema.safeParse(createSkills()).success).toBe(true);
    expect(EducationSchema.safeParse(createEducation()).success).toBe(true);
    expect(ExperienceSchema.safeParse(createExperience()).success).toBe(true);
    expect(ExperienceSchema.safeParse([createExperiencePlaceholderEntry()]).success).toBe(true);

    expect(schemaIssues(AboutSchema, { ...createAbout(), hobbies: [] })).toContainEqual(
      expect.objectContaining({ path: ["hobbies"] }),
    );
    expect(schemaIssues(AboutSchema, { ...createAbout(), hobbies: ["   "] })).toContainEqual(
      expect.objectContaining({ path: ["hobbies", 0] }),
    );
    expect(
      schemaIssues(AboutSchema, {
        ...createAbout(),
        unresolvedAnecdotes: [
          { kind: "placeholder", label: "   ", reason: "awaiting-owner-content" },
        ],
      }),
    ).toContainEqual(expect.objectContaining({ path: ["unresolvedAnecdotes", 0, "label"] }));

    const skills = createSkills();
    expect(schemaIssues(SkillsSchema, [])).toContainEqual(expect.objectContaining({ path: [] }));
    expect(
      schemaIssues(SkillsSchema, [
        {
          ...skills[0],
          name: "Unknown Category",
        },
      ]),
    ).toContainEqual(expect.objectContaining({ path: [0, "name"] }));
    const skillCategory = skills[0];
    if (skillCategory === undefined) {
      throw new Error("Expected synthetic skill category.");
    }
    expect(
      schemaIssues(SkillsSchema, [
        {
          ...skillCategory,
          skills: [{ ...skillCategory.skills[0], usage: "unknown-context" }],
        },
      ]),
    ).toContainEqual(expect.objectContaining({ path: [0, "skills", 0, "usage"] }));
    expect(
      schemaIssues(SkillsSchema, [
        {
          ...skillCategory,
          skills: [{ ...skillCategory.skills[0], evidence: [] }],
        },
      ]),
    ).toContainEqual(expect.objectContaining({ path: [0, "skills", 0, "evidence"] }));

    const educationEntry = createEducation()[0];
    if (educationEntry === undefined) {
      throw new Error("Expected synthetic education entry.");
    }
    expect(schemaIssues(EducationSchema, [])).toContainEqual(expect.objectContaining({ path: [] }));
    expect(
      schemaIssues(EducationSchema, [{ ...educationEntry, id: "Invalid Education Id" }]),
    ).toContainEqual(expect.objectContaining({ path: [0, "id"] }));
    expect(
      schemaIssues(EducationSchema, [
        {
          ...educationEntry,
          chronology: {
            kind: "period",
            start: { precision: "year", year: 2024 },
            end: { precision: "year", year: 2020 },
          },
        },
      ]),
    ).toContainEqual(expect.objectContaining({ path: [0, "chronology", "end"] }));
    expect(
      EducationSchema.safeParse([
        {
          ...educationEntry,
          chronology: createChronologyPlaceholder(),
        },
      ]).success,
    ).toBe(true);

    const experienceEntry = createExperience()[0];
    if (experienceEntry === undefined) {
      throw new Error("Expected synthetic experience entry.");
    }
    expect(
      schemaIssues(ExperienceSchema, [{ ...experienceEntry, confidentialityReviewed: false }]),
    ).toContainEqual(expect.objectContaining({ path: [0, "confidentialityReviewed"] }));
    expect(
      schemaIssues(ExperienceSchema, [{ ...experienceEntry, contributions: [] }]),
    ).toContainEqual(expect.objectContaining({ path: [0, "contributions"] }));
    expect(
      schemaIssues(ExperienceSchema, [{ ...experienceEntry, relationship: "client" }]),
    ).toContainEqual(expect.objectContaining({ path: [0, "relationship"] }));
    expect(schemaIssues(ExperienceSchema, [{ ...experienceEntry, state: "draft" }])).toContainEqual(
      expect.objectContaining({ path: [0, "state"] }),
    );
  });

  it("validates Engineering Lab structure, sequencing, and capability states", () => {
    const lab = createEngineeringLab();
    expect(EngineeringLabSchema.safeParse(lab).success).toBe(true);

    const workflowStage = lab.workflow[0];
    if (workflowStage === undefined) {
      throw new Error("Expected synthetic Lab workflow stage.");
    }
    expect(
      schemaIssues(EngineeringLabSchema, {
        ...lab,
        workflow: [{ ...workflowStage, sequence: 0 }],
      }),
    ).toContainEqual(expect.objectContaining({ path: ["workflow", 0, "sequence"] }));
    expect(
      schemaIssues(EngineeringLabSchema, {
        ...lab,
        workflow: [{ ...workflowStage, state: "in-progress" }],
      }),
    ).toContainEqual(expect.objectContaining({ path: ["workflow", 0, "state"] }));
    expect(
      schemaIssues(EngineeringLabSchema, {
        ...lab,
        workflow: [
          {
            ...workflowStage,
            description: [{ type: "raw-html", content: "<p>Unsafe</p>" }],
          },
        ],
      }).some((issue) => issue.path[0] === "workflow"),
    ).toBe(true);
    expect(schemaIssues(EngineeringLabSchema, { ...lab, workflow: [] })).toContainEqual(
      expect.objectContaining({ path: ["workflow"] }),
    );
    expect(schemaIssues(EngineeringLabSchema, { ...lab, permissionBoundaries: [] })).toContainEqual(
      expect.objectContaining({ path: ["permissionBoundaries"] }),
    );
  });
});

describe("integrated content validation and integrity rules", () => {
  it("accepts a complete content bundle in every supported mode", () => {
    for (const mode of VALIDATION_MODES) {
      const result = expectValidationSuccess(
        validateContentModules(createCompleteProductionModules(), mode),
      );
      expect(result.issues).toEqual([]);
    }
  });

  it("rejects EventHive case-insensitively across nested fields and accepts near-matches", () => {
    const complete = createCompleteProductionModules();
    const mutations: readonly {
      readonly modules: readonly ContentModuleInput[];
      readonly source: string;
      readonly path: readonly (string | number)[];
    }[] = [
      {
        modules: replaceModuleValue(complete, "site", {
          ...createSiteConfig(),
          title: "Synthetic EVENTHIVE portfolio",
        }),
        source: "src/content/site.ts",
        path: ["title"],
      },
      {
        modules: replaceModuleValue(
          complete,
          "project",
          {
            ...createFeaturedProject("project-one"),
            summary: "A synthetic case study for event-hive.",
          },
          PROJECT_ONE_SOURCE,
        ),
        source: PROJECT_ONE_SOURCE,
        path: ["summary"],
      },
      {
        modules: replaceModuleValue(
          complete,
          "story",
          {
            ...createPublishedStory("story-two"),
            body: [{ type: "paragraph", text: "Synthetic Event\u200Bhive reflection." }],
          },
          STORY_TWO_SOURCE,
        ),
        source: STORY_TWO_SOURCE,
        path: ["body", 0, "text"],
      },
      {
        modules: replaceModuleValue(complete, "media", [
          {
            ...createMediaAsset(),
            alt: { decorative: false, alt: "Synthetic EventHive interface screenshot" },
          },
        ]),
        source: "src/content/media.ts",
        path: [0, "alt", "alt"],
      },
    ];

    for (const mutation of mutations) {
      const issues = expectValidationFailure(validateContentModules(mutation.modules, "preview"));
      const matchingIssues = issues.filter((issue) => issue.code === "eventhive-content");
      expect(matchingIssues).toHaveLength(1);
      expect(matchingIssues[0]).toMatchObject({
        code: "eventhive-content",
        severity: "error",
        source: mutation.source,
        path: mutation.path,
      });
    }

    let unrelatedModules = replaceModuleValue(
      complete,
      "project",
      {
        ...createFeaturedProject("project-one"),
        summary: "PreventHive and prevent hive are unrelated synthetic phrases.",
      },
      PROJECT_ONE_SOURCE,
    );
    unrelatedModules = replaceModuleValue(
      unrelatedModules,
      "story",
      {
        ...createPublishedStory("story-one"),
        summary: "Notes about the event horizon, eventual hive plans, and hives.",
      },
      STORY_ONE_SOURCE,
    );
    const result = expectValidationSuccess(
      validateContentModules(unrelatedModules, "production-release"),
    );
    expect(result.issues).toEqual([]);
  });

  it("enforces unique URL-safe slugs in project and story collections", () => {
    expect(
      validateSlugCollection(
        [{ slug: "synthetic-project" }, { slug: "project-2" }, { slug: "a".repeat(96) }],
        { collection: "projects" },
      ),
    ).toEqual([]);

    const invalidSlugs = [
      "",
      "   ",
      " leading",
      "trailing ",
      "Uppercase",
      "under_score",
      "../traversal",
      "nested/slug",
      "a".repeat(97),
    ];
    const invalidIssues = validateSlugCollection(
      invalidSlugs.map((slug) => ({ slug })),
      { collection: "stories", rootPath: ["content", "stories"] },
    );
    expect(invalidIssues.map(({ code, path }) => ({ code, path }))).toEqual(
      invalidSlugs.map((_, index) => ({
        code: "slug-invalid",
        path: ["content", "stories", index, "slug"],
      })),
    );

    expect(
      validateSlugCollection([{ slug: "same" }, { slug: "Same" }], {
        collection: "projects",
      }).map(({ code, path }) => ({ code, path })),
    ).toEqual([{ code: "slug-invalid", path: ["projects", 1, "slug"] }]);

    const duplicateProjects = validateSlugCollection(
      [{ slug: "synthetic-duplicate" }, { slug: "other" }, { slug: "synthetic-duplicate" }],
      { collection: "projects" },
    );
    expect(duplicateProjects.map(({ code, path }) => ({ code, path }))).toEqual([
      { code: "slug-duplicate", path: ["projects", 2, "slug"] },
    ]);
    expect(duplicateProjects[0]?.message).toContain("first occurrence is at index 0");
    expect(
      validateSlugCollection([{ slug: "story" }, { slug: "story" }], {
        collection: "stories",
      }).map(({ code, path }) => ({ code, path })),
    ).toEqual([{ code: "slug-duplicate", path: ["stories", 1, "slug"] }]);

    expect(SlugSchema.safeParse("a".repeat(96)).success).toBe(true);
    expect(SlugSchema.safeParse("a".repeat(97)).success).toBe(false);

    const complete = createCompleteProductionModules();
    const duplicateProjectIssues = expectValidationFailure(
      validateContentModules(
        replaceModuleValue(
          complete,
          "project",
          createFeaturedProject("project-one"),
          PROJECT_THREE_SOURCE,
        ),
        "preview",
      ),
    );
    expect(duplicateProjectIssues).toContainEqual(
      expect.objectContaining({
        code: "slug-duplicate",
        severity: "error",
        source: PROJECT_THREE_SOURCE,
        path: ["slug"],
      }),
    );
    const duplicateStoryIssues = expectValidationFailure(
      validateContentModules(
        replaceModuleValue(complete, "story", createPublishedStory("story-one"), STORY_TWO_SOURCE),
        "preview",
      ),
    );
    expect(duplicateStoryIssues).toContainEqual(
      expect.objectContaining({
        code: "slug-duplicate",
        severity: "error",
        source: STORY_TWO_SOURCE,
        path: ["slug"],
      }),
    );

    for (const mode of VALIDATION_MODES) {
      const invalidSlugIssues = expectValidationFailure(
        validateContentModules(
          replaceModuleValue(
            complete,
            "project",
            { ...createFeaturedProject("project-one"), slug: "../unsafe" },
            PROJECT_ONE_SOURCE,
          ),
          mode,
        ),
      );
      expect(
        hasValidationIssue(invalidSlugIssues, {
          code: "content-schema-invalid",
          source: PROJECT_ONE_SOURCE,
          path: ["slug"],
        }),
      ).toBe(true);
    }
  });

  it("enforces metric evidence and npm labeling rules through featured projects", () => {
    const complete = createCompleteProductionModules();
    const withMetrics = (metrics: readonly unknown[]) =>
      replaceModuleValue(
        complete,
        "project",
        { ...createFeaturedProject("project-one"), metrics },
        PROJECT_ONE_SOURCE,
      );

    const validMetric = createUserReportedNpmMetric();
    const validResult = expectValidationSuccess(
      validateContentModules(withMetrics([validMetric]), "production-release"),
    );
    expect(validResult.issues).toEqual([]);

    const verifiedNpmMetric = {
      ...validMetric,
      label: "verified weekly npm installs",
      value: "5,000 weekly installs",
      provenance: "verified",
    };
    const verifiedResult = expectValidationSuccess(
      validateContentModules(withMetrics([verifiedNpmMetric]), "production-release"),
    );
    expect(verifiedResult.issues).toEqual([]);

    const invalidRules = {
      ...validMetric,
      label: "321 peak weekly npm installs",
      value: "321 weekly users",
    };
    const ruleIssues = expectValidationFailure(
      validateContentModules(withMetrics([invalidRules]), "preview"),
    );
    expect(ruleIssues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "metric-npm-label",
          severity: "error",
          source: PROJECT_ONE_SOURCE,
          path: ["metrics", 0, "label"],
        }),
        expect.objectContaining({
          code: "metric-npm-unit-contradiction",
          severity: "error",
          source: PROJECT_ONE_SOURCE,
          path: ["metrics", 0, "value"],
        }),
      ]),
    );
    const downloadIssues = expectValidationFailure(
      validateContentModules(
        withMetrics([{ ...validMetric, value: "321 weekly downloads" }]),
        "production-release",
      ),
    );
    expect(downloadIssues).toContainEqual(
      expect.objectContaining({
        code: "metric-npm-unit-contradiction",
        source: PROJECT_ONE_SOURCE,
        path: ["metrics", 0, "value"],
      }),
    );

    const wrongProvenanceIssues = expectValidationFailure(
      validateContentModules(withMetrics([{ ...validMetric, provenance: "verified" }]), "preview"),
    );
    expect(wrongProvenanceIssues).toContainEqual(
      expect.objectContaining({
        code: "metric-npm-provenance",
        source: PROJECT_ONE_SOURCE,
        path: ["metrics", 0, "provenance"],
      }),
    );
    const wrongSourceIssues = expectValidationFailure(
      validateContentModules(
        withMetrics([
          {
            ...validMetric,
            source: { ...validMetric.source, kind: "owner-report" },
          },
        ]),
        "preview",
      ),
    );
    expect(wrongSourceIssues).toContainEqual(
      expect.objectContaining({
        code: "metric-npm-label",
        source: PROJECT_ONE_SOURCE,
        path: ["metrics", 0, "source", "kind"],
      }),
    );

    const numericMetricIssues = expectValidationFailure(
      validateContentModules(withMetrics([{ ...validMetric, value: 321 }]), "preview"),
    );
    expect(numericMetricIssues).toContainEqual(
      expect.objectContaining({
        code: "content-schema-invalid",
        source: PROJECT_ONE_SOURCE,
        path: ["metrics", 0, "value"],
      }),
    );
    const unsupportedMetricIssues = expectValidationFailure(
      validateContentModules(withMetrics([{ value: 321 }]), "production-release"),
    );
    expect(
      unsupportedMetricIssues.some(
        (issue) =>
          issue.code === "content-schema-invalid" &&
          issue.source === PROJECT_ONE_SOURCE &&
          issue.path[0] === "metrics",
      ),
    ).toBe(true);
  });

  it("enforces contact approval flags and privacy-safe omission", () => {
    const complete = createCompleteProductionModules();
    const email = "synthetic.person@example.com";
    const approvedContact = {
      email,
      phone: { value: "+15551234567", publicApproved: true },
      location: { value: "Synthetic City", publicApproved: true },
      whatsapp: { value: "+15557654321", publicApproved: true },
    };

    expect(validateContactApproval(approvedContact)).toEqual([]);
    expect(validateContactApproval({ email })).toEqual([]);
    const approvedResult = expectValidationSuccess(
      validateContentModules(
        replaceModuleValue(complete, "contact", approvedContact),
        "production-release",
      ),
    );
    expect(approvedResult.issues).toEqual([]);

    const unapprovedChannels = [
      ["phone", { value: "+15551234567", publicApproved: false }],
      ["location", { value: "Synthetic City", publicApproved: false }],
      ["whatsapp", { value: "+15557654321", publicApproved: false }],
    ] as const;
    for (const [channel, value] of unapprovedChannels) {
      const contact = { email, [channel]: value };
      expect(validateContactApproval(contact, ["content", "contact"])).toEqual([
        expect.objectContaining({
          code: "contact-approval",
          severity: "error",
          path: ["content", "contact", channel, "publicApproved"],
        }),
      ]);
      for (const mode of VALIDATION_MODES) {
        const issues = expectValidationFailure(
          validateContentModules(replaceModuleValue(complete, "contact", contact), mode),
        );
        expect(
          hasValidationIssue(issues, {
            code: "content-schema-invalid",
            source: "src/content/contact.ts",
            path: [channel, "publicApproved"],
          }),
        ).toBe(true);
      }
    }

    expect(validateContactApproval({ email, location: { value: "Synthetic City" } })).toEqual([
      expect.objectContaining({
        code: "contact-approval",
        path: ["location", "publicApproved"],
      }),
    ]);
  });

  it("handles labelled placeholders by mode and keeps placeholder stories non-routable", () => {
    const complete = createCompleteProductionModules();
    const placeholderModules = (() => {
      let modules = replaceModuleValue(complete, "profile", {
        ...createProfile(),
        photo: createImagePlaceholder(),
        resume: createDocumentPlaceholder(),
      });
      modules = replaceModuleValue(
        modules,
        "project",
        {
          ...createFeaturedProject("project-one"),
          purpose: createProsePlaceholder(),
          media: {
            representative: { kind: "image", assetId: "project-shot" },
            gallery: [createImagePlaceholder()],
          },
        },
        PROJECT_ONE_SOURCE,
      );
      modules = replaceModuleValue(
        modules,
        "education",
        createEducation().map((entry) => ({
          ...entry,
          chronology: createChronologyPlaceholder(),
        })),
      );
      modules = replaceModuleValue(modules, "about", {
        ...createAbout(),
        unresolvedAnecdotes: [
          {
            kind: "placeholder",
            label: "Synthetic unresolved anecdote metadata",
            reason: "awaiting-owner-content",
          },
        ],
      });
      modules = replaceModuleValue(modules, "experience", [createExperiencePlaceholderEntry()]);
      modules = replaceModuleValue(modules, "video", createVideoResumePlaceholderEntry());
      modules = replaceModuleValue(
        modules,
        "story",
        createStoryPlaceholderEntry(),
        STORY_TWO_SOURCE,
      );
      return modules;
    })();

    for (const mode of ["local-development", "preview"] as const) {
      const result = expectValidationSuccess(validateContentModules(placeholderModules, mode));
      expect(result.issues).toEqual([]);
      expect(result.bundle.profile?.photo).toMatchObject({
        kind: "placeholder",
        intendedKind: "image",
      });
      expect(result.bundle.video?.state).toBe("placeholder");
    }

    const productionIssues = expectValidationFailure(
      validateContentModules(placeholderModules, "production-release"),
    );
    expect(
      productionIssues.every(
        (issue) =>
          issue.code === "placeholder" || issue.code === "production-published-story-count",
      ),
    ).toBe(true);
    const blockingPlaceholders = productionIssues.filter((issue) => issue.code === "placeholder");
    expect(blockingPlaceholders).toHaveLength(7);
    expect(blockingPlaceholders.every((issue) => issue.severity === "error")).toBe(true);
    for (const expectedTarget of [
      { severity: "error", source: "src/content/profile.ts", path: ["photo"] },
      { severity: "error", source: "src/content/profile.ts", path: ["resume"] },
      { severity: "error", source: PROJECT_ONE_SOURCE, path: ["purpose"] },
      { severity: "error", source: PROJECT_ONE_SOURCE, path: ["media", "gallery", 0] },
      { severity: "error", source: "src/content/experience.ts", path: [0] },
      { severity: "error", source: STORY_TWO_SOURCE, path: [] },
      { severity: "error", source: "src/content/video.ts", path: [] },
    ]) {
      expect(blockingPlaceholders).toContainEqual(expect.objectContaining(expectedTarget));
    }
    expect(
      blockingPlaceholders.some(
        (issue) =>
          issue.source === "src/content/education.ts" || issue.source === "src/content/about.ts",
      ),
    ).toBe(false);
    expect(productionIssues).toContainEqual(
      expect.objectContaining({
        code: "production-published-story-count",
        source: "(content bundle)",
        path: ["stories"],
      }),
    );
    expect(hasValidationIssue(productionIssues, { code: "production-video-unpublished" })).toBe(
      false,
    );
    expect(() =>
      requireValidatedContentForGeneration(placeholderModules, "production-release"),
    ).toThrow(ContentValidationError);

    const publishedStory = createPublishedStory("story-one");
    const placeholderStory = createStoryPlaceholderEntry();
    expect(StorySchema.safeParse(placeholderStory).success).toBe(true);
    expect(selectPublishedStories([publishedStory, placeholderStory])).toEqual([publishedStory]);
    expect(derivePublishedStoryRouteParams([publishedStory, placeholderStory])).toEqual([
      { slug: "story-one" },
    ]);
  });

  it("rejects malformed or unlabelled placeholder states in every mode", () => {
    const complete = createCompleteProductionModules();
    const malformedCases: readonly {
      readonly kind: ContentModuleInput["kind"];
      readonly source?: string;
      readonly value: unknown;
    }[] = [
      {
        kind: "profile",
        value: {
          ...createProfile(),
          photo: {
            kind: "placeholder",
            intendedKind: "image",
            label: "Synthetic missing image",
            reason: "unknown-reason",
          },
        },
      },
      {
        kind: "project",
        source: PROJECT_ONE_SOURCE,
        value: {
          ...createFeaturedProject("project-one"),
          purpose: {
            kind: "placeholder",
            intendedKind: "prose",
            label: "   ",
            reason: "awaiting-owner-content",
          },
        },
      },
      {
        kind: "about",
        value: {
          ...createAbout(),
          unresolvedAnecdotes: [
            {
              kind: "placeholder",
              label: "Synthetic unlabelled metadata",
              reason: "awaiting-owner-content",
              intendedKind: "prose",
            },
          ],
        },
      },
    ];

    for (const testCase of malformedCases) {
      const modules = replaceModuleValue(complete, testCase.kind, testCase.value, testCase.source);
      for (const mode of VALIDATION_MODES) {
        const issues = expectValidationFailure(validateContentModules(modules, mode));
        expect(
          issues.some(
            (issue) =>
              issue.code === "content-schema-invalid" &&
              (testCase.source === undefined || issue.source === testCase.source),
          ),
        ).toBe(true);
      }
    }
  });

  it("applies schema and integrity baselines in every supported mode", () => {
    const complete = createCompleteProductionModules();

    for (const mode of VALIDATION_MODES) {
      const schemaIssuesInMode = expectValidationFailure(
        validateContentModules(
          replaceModuleValue(complete, "site", { ...createSiteConfig(), title: "\t " }),
          mode,
        ),
      );
      expect(schemaIssuesInMode).toContainEqual(
        expect.objectContaining({
          code: "content-schema-invalid",
          severity: "error",
          source: "src/content/site.ts",
          path: ["title"],
        }),
      );
    }

    const invalidNpmMetric = {
      ...createUserReportedNpmMetric(),
      label: "321 peak weekly npm installs",
      value: "321 weekly users",
    };
    let integrityModules = replaceModuleValue(
      complete,
      "project",
      {
        ...createFeaturedProject("project-one"),
        summary: "Synthetic EventHive case study",
        metrics: [invalidNpmMetric],
      },
      PROJECT_ONE_SOURCE,
    );
    integrityModules = replaceModuleValue(
      integrityModules,
      "project",
      createFeaturedProject("project-one"),
      PROJECT_THREE_SOURCE,
    );

    for (const mode of VALIDATION_MODES) {
      const integrityIssuesInMode = expectValidationFailure(
        validateContentModules(integrityModules, mode),
      );
      expect(integrityIssuesInMode).toHaveLength(4);
      expect(
        hasValidationIssue(integrityIssuesInMode, {
          code: "eventhive-content",
          severity: "error",
          source: PROJECT_ONE_SOURCE,
          path: ["summary"],
        }),
      ).toBe(true);
      expect(
        hasValidationIssue(integrityIssuesInMode, {
          code: "slug-duplicate",
          severity: "error",
          source: PROJECT_THREE_SOURCE,
          path: ["slug"],
        }),
      ).toBe(true);
      expect(
        hasValidationIssue(integrityIssuesInMode, {
          code: "metric-npm-label",
          severity: "error",
          source: PROJECT_ONE_SOURCE,
          path: ["metrics", 0, "label"],
        }),
      ).toBe(true);
      expect(
        hasValidationIssue(integrityIssuesInMode, {
          code: "metric-npm-unit-contradiction",
          severity: "error",
          source: PROJECT_ONE_SOURCE,
          path: ["metrics", 0, "value"],
        }),
      ).toBe(true);
    }
  });
});

describe("validation mode parsing and fail-closed behavior", () => {
  it("parses only exact supported modes and rejects unknown, missing, or padded values", () => {
    for (const mode of VALIDATION_MODES) {
      expect(parseContentValidationMode(mode)).toBe(mode);
    }

    for (const invalidMode of [
      undefined,
      null,
      "",
      "staging",
      "Preview",
      " preview",
      "preview ",
      "production_release",
      1,
    ]) {
      expect(() => parseContentValidationMode(invalidMode)).toThrow(
        /Unsupported content validation mode/,
      );
    }
  });

  it("fails closed instead of falling back when an unknown or missing mode is supplied", () => {
    const complete = createCompleteProductionModules();
    const invalidModes: readonly unknown[] = [
      undefined,
      null,
      "",
      "staging",
      "Preview",
      " preview",
      "production-release ",
    ];

    for (const invalidMode of invalidModes) {
      expect(() => validateContentModules(complete, invalidMode as ValidationMode)).toThrow(
        /Unsupported content validation mode/,
      );
      expect(() =>
        requireValidatedContentForGeneration(complete, invalidMode as ValidationMode),
      ).toThrow(/Unsupported content validation mode/);
    }
  });

  it("does not return a validated bundle for schema or integrity failures", () => {
    const complete = createCompleteProductionModules();
    const schemaFailure = expectValidationFailure(
      validateContentModules(
        replaceModuleValue(complete, "site", { ...createSiteConfig(), title: "" }),
        "local-development",
      ),
    );
    expect(schemaFailure.length).toBeGreaterThan(0);
    expect(() =>
      requireValidatedContentForGeneration(
        replaceModuleValue(complete, "site", { ...createSiteConfig(), title: "" }),
        "local-development",
      ),
    ).toThrow(ContentValidationError);

    const integrityFailureModules = replaceModuleValue(
      complete,
      "project",
      {
        ...createFeaturedProject("project-one"),
        summary: "Synthetic EventHive case study.",
      },
      PROJECT_ONE_SOURCE,
    );
    const integrityFailure = expectValidationFailure(
      validateContentModules(integrityFailureModules, "preview"),
    );
    expect(integrityFailure).toContainEqual(
      expect.objectContaining({
        code: "eventhive-content",
        severity: "error",
        source: PROJECT_ONE_SOURCE,
        path: ["summary"],
      }),
    );
    expect(() => requireValidatedContentForGeneration(integrityFailureModules, "preview")).toThrow(
      ContentValidationError,
    );
  });
});
