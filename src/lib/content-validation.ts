import {
  AboutSchema,
  ContactSchema,
  EducationSchema,
  EngineeringLabSchema,
  ExperienceSchema,
  MediaAssetSchema,
  ProfileSchema,
  ProjectSchema,
  SiteConfigSchema,
  SkillsSchema,
  StorySchema,
  ValidationModeSchema,
  VideoResumeSchema,
} from "@/content/schema";
import type {
  About,
  Contact,
  Education,
  EngineeringLab,
  Experience,
  MediaAsset,
  Profile,
  Project,
  SiteConfig,
  Skills,
  Story,
  ValidationMode,
  VideoResume,
} from "@/content/schema";
import { selectFeaturedProjects, selectPublishedStories } from "@/lib/content";
import {
  validateContactApproval,
  validateEventHiveExclusion,
  validateFeaturedProject,
  validatePlaceholders,
  validateSlugCollection,
} from "@/lib/validation";
import type { IntegrityCode, IntegrityIssue } from "@/lib/validation";

export type TopLevelContentKind =
  | "site"
  | "media"
  | "profile"
  | "contact"
  | "about"
  | "skills"
  | "education"
  | "experience"
  | "lab"
  | "video";

export type ContentModuleKind = TopLevelContentKind | "project" | "story";

export interface ContentModuleInput {
  readonly kind: ContentModuleKind;
  readonly source: string;
  readonly value: unknown;
}

export interface TopLevelContentModule {
  readonly kind: TopLevelContentKind;
  readonly source: string;
}

export const TOP_LEVEL_CONTENT_MODULES: readonly TopLevelContentModule[] = [
  { kind: "site", source: "src/content/site.ts" },
  { kind: "media", source: "src/content/media.ts" },
  { kind: "profile", source: "src/content/profile.ts" },
  { kind: "contact", source: "src/content/contact.ts" },
  { kind: "about", source: "src/content/about.ts" },
  { kind: "skills", source: "src/content/skills.ts" },
  { kind: "education", source: "src/content/education.ts" },
  { kind: "experience", source: "src/content/experience.ts" },
  { kind: "lab", source: "src/content/lab.ts" },
  { kind: "video", source: "src/content/video.ts" },
];

export type ContentValidationCode =
  | IntegrityCode
  | "content-schema-invalid"
  | "content-module-invalid"
  | "content-module-duplicate"
  | "content-module-duplicate-source"
  | "content-module-source-mismatch"
  | "content-module-invalid-source"
  | "content-module-unknown"
  | "content-module-unsupported-file"
  | "content-module-symlink"
  | "content-module-unreadable"
  | "content-module-import-failed"
  | "content-module-default-export-missing"
  | "content-directory-missing"
  | "production-required-module-missing"
  | "production-featured-project-count"
  | "production-published-story-count"
  | "production-video-unpublished";

export interface ContentValidationIssue {
  readonly code: ContentValidationCode;
  readonly severity: "error" | "warning";
  readonly source: string;
  readonly path: readonly (string | number)[];
  readonly message: string;
}

const validatedBundleBrand: unique symbol = Symbol("validated-content");

interface ContentBundleValues {
  readonly site?: SiteConfig;
  readonly profile?: Profile;
  readonly contact?: Contact;
  readonly about?: About;
  readonly skills?: Skills;
  readonly education?: Education;
  readonly experience?: Experience;
  readonly lab?: EngineeringLab;
  readonly video?: VideoResume;
  readonly media?: readonly MediaAsset[];
  readonly projects: readonly Project[];
  readonly stories: readonly Story[];
}

export interface ValidatedContentBundle extends ContentBundleValues {
  readonly [validatedBundleBrand]: true;
}

export interface ContentValidationSuccess {
  readonly ok: true;
  readonly bundle: ValidatedContentBundle;
  readonly issues: readonly ContentValidationIssue[];
}

export interface ContentValidationFailure {
  readonly ok: false;
  readonly issues: readonly ContentValidationIssue[];
}

export type ContentValidationResult = ContentValidationSuccess | ContentValidationFailure;

export class ContentValidationError extends Error {
  readonly issues: readonly ContentValidationIssue[];

  constructor(issues: readonly ContentValidationIssue[]) {
    super("Content validation failed; static-generation output was not produced.");
    this.name = "ContentValidationError";
    this.issues = issues;
  }
}

export function parseContentValidationMode(value: unknown): ValidationMode {
  const parsed = ValidationModeSchema.safeParse(value);

  if (!parsed.success) {
    throw new Error(
      `Unsupported content validation mode ${JSON.stringify(value)}. Expected one of: local-development, preview, production-release.`,
    );
  }

  return parsed.data;
}

interface ZodIssueShape {
  readonly message: string;
  readonly path: readonly PropertyKey[];
}

interface SafeParser<T> {
  safeParse(value: unknown):
    | {
        readonly success: true;
        readonly data: T;
      }
    | {
        readonly success: false;
        readonly error: {
          readonly issues: readonly ZodIssueShape[];
        };
      };
}

type ParsedContentModule =
  | { readonly kind: "site"; readonly source: string; readonly data: SiteConfig }
  | { readonly kind: "media"; readonly source: string; readonly data: readonly MediaAsset[] }
  | { readonly kind: "profile"; readonly source: string; readonly data: Profile }
  | { readonly kind: "contact"; readonly source: string; readonly data: Contact }
  | { readonly kind: "about"; readonly source: string; readonly data: About }
  | { readonly kind: "skills"; readonly source: string; readonly data: Skills }
  | { readonly kind: "education"; readonly source: string; readonly data: Education }
  | { readonly kind: "experience"; readonly source: string; readonly data: Experience }
  | { readonly kind: "lab"; readonly source: string; readonly data: EngineeringLab }
  | { readonly kind: "video"; readonly source: string; readonly data: VideoResume }
  | { readonly kind: "project"; readonly source: string; readonly data: Project }
  | { readonly kind: "story"; readonly source: string; readonly data: Story };

interface ParsedModuleResult {
  readonly parsed?: ParsedContentModule;
  readonly issues: readonly ContentValidationIssue[];
}

const topLevelSourceByKind = new Map<string, string>(
  TOP_LEVEL_CONTENT_MODULES.map((module) => [module.kind, module.source] as const),
);

function isTopLevelContentKind(kind: string): kind is TopLevelContentKind {
  return topLevelSourceByKind.has(kind);
}

const contentModuleKinds: readonly ContentModuleKind[] = [
  ...TOP_LEVEL_CONTENT_MODULES.map((module) => module.kind),
  "project",
  "story",
];

const contentModuleKindSet: ReadonlySet<string> = new Set(contentModuleKinds);

const INVALID_MODULE_SOURCE = "(content module)";

function isContentModuleKind(value: string): value is ContentModuleKind {
  return contentModuleKindSet.has(value);
}

function describeRuntimeValue(value: unknown): string {
  if (value === null) {
    return "null";
  }
  if (Array.isArray(value)) {
    return "an array";
  }
  if (typeof value === "string") {
    return JSON.stringify(value);
  }
  return typeof value;
}

function isRepositoryRelativeCollectionSource(
  source: string,
  collection: "projects" | "stories",
): boolean {
  if (
    source.length === 0 ||
    source.includes("\\") ||
    source.includes("\0") ||
    source.startsWith("/") ||
    /^[A-Za-z]:/.test(source)
  ) {
    return false;
  }

  const prefix = `src/content/${collection}/`;
  if (!source.startsWith(prefix)) {
    return false;
  }

  const relativePath = source.slice(prefix.length);
  if (relativePath === ".ts" || !relativePath.endsWith(".ts")) {
    return false;
  }

  return relativePath
    .split("/")
    .every((segment) => segment.length > 0 && segment !== "." && segment !== "..");
}

function validateModuleSourceIdentity(
  contentModule: ContentModuleInput,
): ContentValidationIssue | undefined {
  if (contentModule.kind === "project") {
    if (isRepositoryRelativeCollectionSource(contentModule.source, "projects")) {
      return undefined;
    }

    return {
      code: "content-module-invalid-source",
      severity: "error",
      source: contentModule.source,
      path: [],
      message: `Project content module source must be a repository-relative .ts path under src/content/projects/ without absolute paths, backslashes, or path traversal segments; received ${JSON.stringify(contentModule.source)}.`,
    };
  }

  if (contentModule.kind === "story") {
    if (isRepositoryRelativeCollectionSource(contentModule.source, "stories")) {
      return undefined;
    }

    return {
      code: "content-module-invalid-source",
      severity: "error",
      source: contentModule.source,
      path: [],
      message: `Story content module source must be a repository-relative .ts path under src/content/stories/ without absolute paths, backslashes, or path traversal segments; received ${JSON.stringify(contentModule.source)}.`,
    };
  }

  const expectedSource = topLevelSourceByKind.get(contentModule.kind);
  if (expectedSource === contentModule.source) {
    return undefined;
  }

  return {
    code: "content-module-source-mismatch",
    severity: "error",
    source: contentModule.source,
    path: [],
    message: `Content module kind ${JSON.stringify(contentModule.kind)} must use source ${JSON.stringify(expectedSource)}; received ${JSON.stringify(contentModule.source)}.`,
  };
}

function toContentPath(issuePath: readonly PropertyKey[]): readonly (string | number)[] {
  const path: (string | number)[] = [];

  for (const segment of issuePath) {
    if (typeof segment === "string" || typeof segment === "number") {
      path.push(segment);
    }
  }

  return path;
}

function parseWithSchema<T>(
  module: ContentModuleInput,
  schema: SafeParser<T>,
  label: string,
): { readonly data?: T; readonly issues: readonly ContentValidationIssue[] } {
  const result = schema.safeParse(module.value);

  if (result.success) {
    return { data: result.data, issues: [] };
  }

  return {
    issues: result.error.issues.map((issue) => ({
      code: "content-schema-invalid",
      severity: "error",
      source: module.source,
      path: toContentPath(issue.path),
      message: `Invalid ${label} content: ${issue.message}`,
    })),
  };
}

type ModuleMetadataValidation =
  | { readonly ok: true; readonly module: ContentModuleInput }
  | { readonly ok: false; readonly issues: readonly ContentValidationIssue[] };

function validateModuleMetadata(candidate: unknown, index: number): ModuleMetadataValidation {
  if (typeof candidate !== "object" || candidate === null || Array.isArray(candidate)) {
    return {
      ok: false,
      issues: [
        {
          code: "content-module-invalid",
          severity: "error",
          source: INVALID_MODULE_SOURCE,
          path: [],
          message: `Content module at index ${index} must be an object with kind and source metadata; received ${describeRuntimeValue(candidate)}.`,
        },
      ],
    };
  }

  const record = candidate as {
    readonly kind?: unknown;
    readonly source?: unknown;
    readonly value?: unknown;
  };
  const issues: ContentValidationIssue[] = [];
  const sourceLabel =
    typeof record.source === "string" && record.source.length > 0
      ? record.source
      : INVALID_MODULE_SOURCE;

  if (typeof record.kind !== "string" || record.kind.length === 0) {
    issues.push({
      code: "content-module-invalid",
      severity: "error",
      source: sourceLabel,
      path: [],
      message: `Content module at index ${index} is missing a valid kind; received ${describeRuntimeValue(record.kind)}. Expected one of: ${contentModuleKinds.join(", ")}.`,
    });
  } else if (!isContentModuleKind(record.kind)) {
    issues.push({
      code: "content-module-unknown",
      severity: "error",
      source: sourceLabel,
      path: [],
      message: `Unknown content module kind ${JSON.stringify(record.kind)} at index ${index}. Expected one of: ${contentModuleKinds.join(", ")}.`,
    });
  }

  if (typeof record.source !== "string" || record.source.length === 0) {
    issues.push({
      code: "content-module-invalid",
      severity: "error",
      source: INVALID_MODULE_SOURCE,
      path: [],
      message: `Content module at index ${index} is missing a valid source; expected a non-empty string, received ${describeRuntimeValue(record.source)}.`,
    });
  }

  if (issues.length > 0) {
    return { ok: false, issues };
  }

  return {
    ok: true,
    module: {
      kind: record.kind as ContentModuleKind,
      source: record.source as string,
      value: record.value,
    },
  };
}

function validateModule(module: ContentModuleInput): ParsedModuleResult {
  switch (module.kind) {
    case "site": {
      const parsed = parseWithSchema(module, SiteConfigSchema, "site configuration");
      return parsed.data === undefined
        ? { issues: parsed.issues }
        : { parsed: { ...module, kind: "site", data: parsed.data }, issues: parsed.issues };
    }
    case "profile": {
      const parsed = parseWithSchema(module, ProfileSchema, "profile");
      return parsed.data === undefined
        ? { issues: parsed.issues }
        : { parsed: { ...module, kind: "profile", data: parsed.data }, issues: parsed.issues };
    }
    case "contact": {
      const parsed = parseWithSchema(module, ContactSchema, "contact");
      return parsed.data === undefined
        ? { issues: parsed.issues }
        : { parsed: { ...module, kind: "contact", data: parsed.data }, issues: parsed.issues };
    }
    case "about": {
      const parsed = parseWithSchema(module, AboutSchema, "about");
      return parsed.data === undefined
        ? { issues: parsed.issues }
        : { parsed: { ...module, kind: "about", data: parsed.data }, issues: parsed.issues };
    }
    case "skills": {
      const parsed = parseWithSchema(module, SkillsSchema, "skills");
      return parsed.data === undefined
        ? { issues: parsed.issues }
        : { parsed: { ...module, kind: "skills", data: parsed.data }, issues: parsed.issues };
    }
    case "education": {
      const parsed = parseWithSchema(module, EducationSchema, "education");
      return parsed.data === undefined
        ? { issues: parsed.issues }
        : { parsed: { ...module, kind: "education", data: parsed.data }, issues: parsed.issues };
    }
    case "experience": {
      const parsed = parseWithSchema(module, ExperienceSchema, "experience");
      return parsed.data === undefined
        ? { issues: parsed.issues }
        : { parsed: { ...module, kind: "experience", data: parsed.data }, issues: parsed.issues };
    }
    case "lab": {
      const parsed = parseWithSchema(module, EngineeringLabSchema, "Engineering Lab");
      return parsed.data === undefined
        ? { issues: parsed.issues }
        : { parsed: { ...module, kind: "lab", data: parsed.data }, issues: parsed.issues };
    }
    case "video": {
      const parsed = parseWithSchema(module, VideoResumeSchema, "video résumé");
      return parsed.data === undefined
        ? { issues: parsed.issues }
        : { parsed: { ...module, kind: "video", data: parsed.data }, issues: parsed.issues };
    }
    case "project": {
      const parsed = parseWithSchema(module, ProjectSchema, "project");
      return parsed.data === undefined
        ? { issues: parsed.issues }
        : { parsed: { ...module, kind: "project", data: parsed.data }, issues: parsed.issues };
    }
    case "story": {
      const parsed = parseWithSchema(module, StorySchema, "story");
      return parsed.data === undefined
        ? { issues: parsed.issues }
        : { parsed: { ...module, kind: "story", data: parsed.data }, issues: parsed.issues };
    }
    case "media": {
      if (!Array.isArray(module.value)) {
        return {
          issues: [
            {
              code: "content-module-invalid",
              severity: "error",
              source: module.source,
              path: [],
              message: "Media content modules must default-export an array of media entries.",
            },
          ],
        };
      }

      const mediaEntries: readonly unknown[] = module.value;
      const assets: MediaAsset[] = [];
      const issues: ContentValidationIssue[] = [];

      for (let index = 0; index < mediaEntries.length; index += 1) {
        const value = mediaEntries[index];

        if (!(index in mediaEntries) || value === undefined) {
          issues.push({
            code: "content-module-invalid",
            severity: "error",
            source: module.source,
            path: [index],
            message: `Media content module is missing an entry at index ${index}.`,
          });
          continue;
        }

        const parsed = parseWithSchema(
          { kind: "media", source: module.source, value },
          MediaAssetSchema,
          `media entry ${index}`,
        );
        issues.push(
          ...parsed.issues.map((issue) => ({
            ...issue,
            path: [index, ...issue.path],
          })),
        );

        if (parsed.data !== undefined) {
          assets.push(parsed.data);
        }
      }

      if (issues.length > 0) {
        return { issues };
      }

      return {
        parsed: { ...module, kind: "media", data: assets },
        issues: [],
      };
    }
    default: {
      const kind: unknown = module.kind;
      return {
        issues: [
          {
            code: "content-module-unknown",
            severity: "error",
            source: module.source,
            path: [],
            message: `Unknown content module kind ${describeRuntimeValue(kind)}.`,
          },
        ],
      };
    }
  }
}

interface ModuleSchemaValidation {
  readonly issues: readonly ContentValidationIssue[];
  readonly parsedModules: readonly ParsedContentModule[];
}

function validateModuleSchemas(modules: readonly ContentModuleInput[]): ModuleSchemaValidation {
  const issues: ContentValidationIssue[] = [];
  const parsedModules: ParsedContentModule[] = [];
  const seenSingletons = new Map<ContentModuleKind, string>();
  const seenSources = new Map<string, ContentModuleKind>();

  for (let index = 0; index < modules.length; index += 1) {
    const metadata = validateModuleMetadata(modules[index], index);
    if (!metadata.ok) {
      issues.push(...metadata.issues);
      continue;
    }

    const contentModule = metadata.module;
    const firstKindForSource = seenSources.get(contentModule.source);
    if (firstKindForSource !== undefined) {
      issues.push({
        code: "content-module-duplicate-source",
        severity: "error",
        source: contentModule.source,
        path: [],
        message: `Duplicate content module source ${JSON.stringify(contentModule.source)} (first used by a ${firstKindForSource} module). Every content module must have a unique source path.`,
      });
    } else {
      seenSources.set(contentModule.source, contentModule.kind);
    }

    const sourceIdentityIssue = validateModuleSourceIdentity(contentModule);
    if (sourceIdentityIssue !== undefined) {
      issues.push(sourceIdentityIssue);
    }

    if (contentModule.kind !== "project" && contentModule.kind !== "story") {
      const firstSource = seenSingletons.get(contentModule.kind);
      if (firstSource !== undefined) {
        issues.push({
          code: "content-module-duplicate",
          severity: "error",
          source: contentModule.source,
          path: [],
          message: `Duplicate ${contentModule.kind} content module; the first module was loaded from ${firstSource}.`,
        });
      } else {
        seenSingletons.set(contentModule.kind, contentModule.source);
      }
    }

    const result = validateModule(contentModule);
    issues.push(...result.issues);
    if (result.parsed !== undefined) {
      parsedModules.push(result.parsed);
    }
  }

  return { issues, parsedModules };
}

export function validateContentModuleSchemas(
  modules: readonly ContentModuleInput[],
): readonly ContentValidationIssue[] {
  return validateModuleSchemas(modules).issues;
}

interface IssueProvenance {
  readonly topLevelSources: ReadonlyMap<TopLevelContentKind, string>;
  readonly projectSources: readonly string[];
  readonly storySources: readonly string[];
}

function mapIntegrityIssue(
  issue: IntegrityIssue,
  provenance: IssueProvenance,
): ContentValidationIssue {
  const first = issue.path[0];
  const second = issue.path[1];

  if (first === "projects" && typeof second === "number") {
    const source = provenance.projectSources[second];
    if (source !== undefined) {
      return {
        code: issue.code,
        severity: issue.severity,
        source,
        path: issue.path.slice(2),
        message: issue.message,
      };
    }
  }

  if (first === "stories" && typeof second === "number") {
    const source = provenance.storySources[second];
    if (source !== undefined) {
      return {
        code: issue.code,
        severity: issue.severity,
        source,
        path: issue.path.slice(2),
        message: issue.message,
      };
    }
  }

  if (typeof first === "string" && isTopLevelContentKind(first)) {
    const source = provenance.topLevelSources.get(first);
    if (source !== undefined) {
      return {
        code: issue.code,
        severity: issue.severity,
        source,
        path: issue.path.slice(1),
        message: issue.message,
      };
    }
  }

  return {
    code: issue.code,
    severity: issue.severity,
    source: "(content bundle)",
    path: issue.path,
    message: issue.message,
  };
}

function productionCompletenessIssues(
  bundle: ContentBundleValues,
  provenance: IssueProvenance,
  reportedIssues: readonly ContentValidationIssue[],
): readonly ContentValidationIssue[] {
  const issues: ContentValidationIssue[] = [];

  for (const required of TOP_LEVEL_CONTENT_MODULES) {
    if (!provenance.topLevelSources.has(required.kind)) {
      issues.push({
        code: "production-required-module-missing",
        severity: "error",
        source: required.source,
        path: [],
        message: `Production release requires the ${required.kind} content module at ${required.source}.`,
      });
    }
  }

  if (selectFeaturedProjects(bundle.projects).length < 3) {
    issues.push({
      code: "production-featured-project-count",
      severity: "error",
      source: "(content bundle)",
      path: ["projects"],
      message: "Production release requires at least three eligible featured projects.",
    });
  }

  if (selectPublishedStories(bundle.stories).length < 2) {
    issues.push({
      code: "production-published-story-count",
      severity: "error",
      source: "(content bundle)",
      path: ["stories"],
      message: "Production release requires at least two eligible published stories.",
    });
  }

  const videoSource = provenance.topLevelSources.get("video");
  if (
    videoSource !== undefined &&
    bundle.video !== undefined &&
    bundle.video.state !== "published"
  ) {
    const placeholderAlreadyReported = reportedIssues.some(
      (issue) =>
        issue.code === "placeholder" && issue.source === videoSource && issue.severity === "error",
    );

    if (!placeholderAlreadyReported) {
      issues.push({
        code: "production-video-unpublished",
        severity: "error",
        source: videoSource,
        path: ["state"],
        message: "Production release requires a published, schema-valid video résumé.",
      });
    }
  }

  return issues;
}

function hasErrors(issues: readonly ContentValidationIssue[]): boolean {
  return issues.some((issue) => issue.severity === "error");
}

export function validateContentModules(
  modules: readonly ContentModuleInput[],
  mode: ValidationMode,
): ContentValidationResult {
  const validatedMode = parseContentValidationMode(mode);
  const schemaValidation = validateModuleSchemas(modules);
  const issues: ContentValidationIssue[] = [...schemaValidation.issues];
  const parsedModules = schemaValidation.parsedModules;

  if (hasErrors(issues)) {
    return { ok: false, issues };
  }

  const topLevelSources = new Map<TopLevelContentKind, string>();
  const projectSources: string[] = [];
  const storySources: string[] = [];
  let site: SiteConfig | undefined;
  let media: readonly MediaAsset[] | undefined;
  let profile: Profile | undefined;
  let contact: Contact | undefined;
  let about: About | undefined;
  let skills: Skills | undefined;
  let education: Education | undefined;
  let experience: Experience | undefined;
  let lab: EngineeringLab | undefined;
  let video: VideoResume | undefined;
  const projects: Project[] = [];
  const stories: Story[] = [];

  for (const parsed of parsedModules) {
    switch (parsed.kind) {
      case "site":
        site = parsed.data;
        topLevelSources.set(parsed.kind, parsed.source);
        break;
      case "media":
        media = parsed.data;
        topLevelSources.set(parsed.kind, parsed.source);
        break;
      case "profile":
        profile = parsed.data;
        topLevelSources.set(parsed.kind, parsed.source);
        break;
      case "contact":
        contact = parsed.data;
        topLevelSources.set(parsed.kind, parsed.source);
        break;
      case "about":
        about = parsed.data;
        topLevelSources.set(parsed.kind, parsed.source);
        break;
      case "skills":
        skills = parsed.data;
        topLevelSources.set(parsed.kind, parsed.source);
        break;
      case "education":
        education = parsed.data;
        topLevelSources.set(parsed.kind, parsed.source);
        break;
      case "experience":
        experience = parsed.data;
        topLevelSources.set(parsed.kind, parsed.source);
        break;
      case "lab":
        lab = parsed.data;
        topLevelSources.set(parsed.kind, parsed.source);
        break;
      case "video":
        video = parsed.data;
        topLevelSources.set(parsed.kind, parsed.source);
        break;
      case "project":
        projects.push(parsed.data);
        projectSources.push(parsed.source);
        break;
      case "story":
        stories.push(parsed.data);
        storySources.push(parsed.source);
        break;
    }
  }

  const bundleValues: ContentBundleValues = {
    ...(site === undefined ? {} : { site }),
    ...(media === undefined ? {} : { media }),
    ...(profile === undefined ? {} : { profile }),
    ...(contact === undefined ? {} : { contact }),
    ...(about === undefined ? {} : { about }),
    ...(skills === undefined ? {} : { skills }),
    ...(education === undefined ? {} : { education }),
    ...(experience === undefined ? {} : { experience }),
    ...(lab === undefined ? {} : { lab }),
    ...(video === undefined ? {} : { video }),
    projects,
    stories,
  };
  const provenance: IssueProvenance = {
    topLevelSources,
    projectSources,
    storySources,
  };
  const integrityIssues: IntegrityIssue[] = [
    ...validateEventHiveExclusion(bundleValues, []),
    ...validateSlugCollection(projects, { collection: "projects", rootPath: ["projects"] }),
    ...validateSlugCollection(stories, { collection: "stories", rootPath: ["stories"] }),
  ];

  projects.forEach((project, index) => {
    if (selectFeaturedProjects([project]).length === 1) {
      integrityIssues.push(...validateFeaturedProject(project, ["projects", index]));
    }
  });

  if (contact !== undefined) {
    integrityIssues.push(...validateContactApproval(contact, ["contact"]));
  }

  integrityIssues.push(...validatePlaceholders(bundleValues, validatedMode, []));

  const mappedIntegrityIssues = integrityIssues.map((issue) =>
    mapIntegrityIssue(issue, provenance),
  );
  issues.push(...mappedIntegrityIssues);

  if (validatedMode === "production-release") {
    issues.push(...productionCompletenessIssues(bundleValues, provenance, mappedIntegrityIssues));
  }

  if (hasErrors(issues)) {
    return { ok: false, issues };
  }

  const bundle: ValidatedContentBundle = {
    [validatedBundleBrand]: true,
    ...bundleValues,
  };

  return { ok: true, bundle, issues };
}

export function validateInMemoryContent(
  candidate: readonly ContentModuleInput[],
  mode: ValidationMode,
): ContentValidationResult {
  return validateContentModules(candidate, mode);
}

export function requireValidatedContentForGeneration(
  candidate: readonly ContentModuleInput[],
  mode: ValidationMode,
): ValidatedContentBundle {
  const result = validateInMemoryContent(candidate, mode);

  if (!result.ok) {
    throw new ContentValidationError(result.issues);
  }

  return result.bundle;
}
