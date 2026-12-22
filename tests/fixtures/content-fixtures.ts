import type {
  About,
  Contact,
  Education,
  EngineeringLab,
  Experience,
  MediaAsset,
  Profile,
  ProjectFeatured,
  ProseSlot,
  SiteConfig,
  Skills,
  StoryPublished,
  VideoResumePublished,
} from "@/content/schema";
import type { ContentModuleInput } from "@/lib/content-validation";

export function createProseSlot(text: string): ProseSlot {
  return {
    kind: "prose",
    blocks: [{ type: "paragraph", text }],
  };
}

export function createSiteConfig(): SiteConfig {
  return {
    canonicalUrl: "https://example.com",
    title: "Synthetic portfolio",
    description: "Synthetic content used only for validation tests.",
    locale: "en",
    socialLinks: [
      {
        platform: "github",
        label: "GitHub",
        url: "https://github.com/example",
      },
    ],
    navigation: [{ label: "Home", href: "/", scope: "primary" }],
    copyright: "Synthetic copyright",
  };
}

export function createMediaAsset(id: string = "sample-image"): MediaAsset {
  return {
    id,
    kind: "image",
    path: "/media/images/sample-image.avif",
    mimeType: "image/avif",
    width: 1200,
    height: 800,
    alt: {
      decorative: false,
      alt: "Synthetic informative image description",
    },
    source: { kind: "owner-supplied" },
  };
}

export function createProfile(): Profile {
  return {
    name: "Synthetic Person",
    designation: "Full-Stack Software Engineer",
    introduction: "Synthetic introduction for validation tests.",
    photo: { kind: "image", assetId: "portrait" },
    resume: { kind: "document", assetId: "resume" },
  };
}

export function createContact(): Contact {
  return {
    email: "synthetic.person@example.com",
  };
}

export function createAbout(): About {
  return {
    journey: createProseSlot("Synthetic university-origin journey."),
    preferences: createProseSlot("Synthetic practical problem-solving preference."),
    hobbies: ["Synthetic hobby"],
    ambition: createProseSlot("Synthetic long-term ambition."),
  };
}

export function createSkills(): Skills {
  return [
    {
      name: "Languages",
      skills: [
        {
          name: "TypeScript",
          usage: "regularly-used",
          evidence: [{ kind: "project", projectSlug: "project-one" }],
        },
      ],
    },
  ];
}

export function createEducation(): Education {
  return [
    {
      id: "synthetic-degree",
      degree: "BSc in Synthetic Studies",
      institution: "Synthetic University",
      chronology: {
        kind: "period",
        start: { precision: "year", year: 2020 },
        end: { precision: "year", year: 2024 },
      },
    },
  ];
}

export function createExperience(): Experience {
  return [
    {
      state: "published",
      id: "synthetic-role",
      organization: "Synthetic Organization",
      role: "Software Engineer",
      relationship: "employer",
      chronology: {
        kind: "period",
        start: { precision: "year", year: 2024 },
      },
      summary: "Synthetic experience summary.",
      contributions: ["Synthetic public-safe contribution."],
      confidentialityReviewed: true,
    },
  ];
}

export function createEngineeringLab(): EngineeringLab {
  return {
    introduction: [{ type: "paragraph", text: "Synthetic Engineering Lab introduction." }],
    workflow: [
      {
        id: "synthetic-stage",
        sequence: 1,
        title: "Synthetic stage",
        description: [{ type: "paragraph", text: "Synthetic stage description." }],
        state: "implemented",
      },
    ],
    roles: [
      {
        id: "synthetic-role",
        name: "Synthetic role",
        responsibility: [{ type: "paragraph", text: "Synthetic role responsibility." }],
        boundaries: ["Synthetic role boundary."],
        state: "implemented",
      },
    ],
    permissionBoundaries: ["Synthetic permission boundary."],
    verificationGates: [
      {
        id: "synthetic-gate",
        name: "Synthetic gate",
        description: [{ type: "paragraph", text: "Synthetic gate description." }],
        state: "implemented",
      },
    ],
    independentReview: [{ type: "paragraph", text: "Synthetic independent review." }],
    humanApprovedRelease: [{ type: "paragraph", text: "Synthetic human-approved release." }],
  };
}

export function createPublishedVideoResume(durationSeconds: number = 90): VideoResumePublished {
  return {
    state: "published",
    ownerApproved: true,
    video: { kind: "video", assetId: "video-resume" },
    poster: { kind: "image", assetId: "video-poster" },
    captions: { kind: "caption", assetId: "video-captions" },
    durationSeconds,
    designation: "Full-Stack Software Engineer",
    journeySummary: "Synthetic journey summary.",
    keyLearning: "Synthetic key learning.",
    futureGoals: "Synthetic future goals.",
  };
}

export function createFeaturedProject(slug: string): ProjectFeatured {
  return {
    placement: "featured",
    slug,
    name: `Synthetic project ${slug}`,
    summary: "Synthetic project summary.",
    status: "active",
    ownerApproved: true,
    intendedUsers: "Synthetic intended users.",
    purpose: createProseSlot("Synthetic project purpose."),
    technologies: ["TypeScript"],
    problem: createProseSlot("Synthetic project problem."),
    role: "Synthetic project role.",
    contribution: createProseSlot("Synthetic project contribution."),
    approach: createProseSlot("Synthetic project approach."),
    decisionsAndTradeoffs: createProseSlot("Synthetic project decisions and tradeoffs."),
    media: {
      representative: { kind: "image", assetId: "project-shot" },
    },
    links: {
      repository: `https://github.com/example/${slug}`,
    },
    challenges: createProseSlot("Synthetic project challenge."),
    limitations: createProseSlot("Synthetic project limitation."),
    futurePlans: createProseSlot("Synthetic project future plan."),
    metrics: [],
  };
}

export function createPublishedStory(slug: string): StoryPublished {
  return {
    state: "published",
    slug,
    title: `Synthetic story ${slug}`,
    summary: "Synthetic story summary.",
    ownerApproved: true,
    realExperienceConfirmed: true,
    body: [{ type: "paragraph", text: "Synthetic story body." }],
  };
}

export function createCompleteProductionModules(): readonly ContentModuleInput[] {
  return [
    {
      kind: "site",
      source: "src/content/site.ts",
      value: createSiteConfig(),
    },
    {
      kind: "media",
      source: "src/content/media.ts",
      value: [createMediaAsset()],
    },
    {
      kind: "profile",
      source: "src/content/profile.ts",
      value: createProfile(),
    },
    {
      kind: "contact",
      source: "src/content/contact.ts",
      value: createContact(),
    },
    {
      kind: "about",
      source: "src/content/about.ts",
      value: createAbout(),
    },
    {
      kind: "skills",
      source: "src/content/skills.ts",
      value: createSkills(),
    },
    {
      kind: "education",
      source: "src/content/education.ts",
      value: createEducation(),
    },
    {
      kind: "experience",
      source: "src/content/experience.ts",
      value: createExperience(),
    },
    {
      kind: "lab",
      source: "src/content/lab.ts",
      value: createEngineeringLab(),
    },
    {
      kind: "video",
      source: "src/content/video.ts",
      value: createPublishedVideoResume(),
    },
    {
      kind: "project",
      source: "src/content/projects/project-one.ts",
      value: createFeaturedProject("project-one"),
    },
    {
      kind: "project",
      source: "src/content/projects/project-two.ts",
      value: createFeaturedProject("project-two"),
    },
    {
      kind: "project",
      source: "src/content/projects/project-three.ts",
      value: createFeaturedProject("project-three"),
    },
    {
      kind: "story",
      source: "src/content/stories/story-one.ts",
      value: createPublishedStory("story-one"),
    },
    {
      kind: "story",
      source: "src/content/stories/story-two.ts",
      value: createPublishedStory("story-two"),
    },
  ];
}

export function replaceModuleValue(
  modules: readonly ContentModuleInput[],
  kind: ContentModuleInput["kind"],
  value: unknown,
  source?: string,
): readonly ContentModuleInput[] {
  return modules.map((module) =>
    module.kind === kind && (source === undefined || module.source === source)
      ? { ...module, value }
      : module,
  );
}
