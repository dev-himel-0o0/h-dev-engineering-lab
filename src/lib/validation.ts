import {
  CaptionPlaceholderSchema,
  ChronologySlotSchema,
  ContactSchema,
  DocumentPlaceholderSchema,
  ExperiencePlaceholderSchema,
  ImagePlaceholderSchema,
  MetricEvidenceSchema,
  PlaceholderSchema,
  ProjectFeaturedSchema,
  ProseSlotSchema,
  SlugSchema,
  StoryPlaceholderSchema,
  VideoPlaceholderSchema,
  VideoResumePlaceholderSchema,
} from "@/content/schema";
import type { PlaceholderReason, ValidationMode } from "@/content/schema";

export type IntegrityPath = readonly (string | number)[];

export type IntegritySeverity = "error" | "warning";

export type IntegrityCode =
  | "eventhive-content"
  | "metric-invalid"
  | "metric-npm-label"
  | "metric-npm-provenance"
  | "metric-npm-unit-contradiction"
  | "contact-invalid"
  | "contact-approval"
  | "placeholder"
  | "slug-invalid"
  | "slug-duplicate"
  | "featured-project-ineligible"
  | "featured-project-invalid"
  | "featured-project-links";

export interface IntegrityIssue {
  readonly code: IntegrityCode;
  readonly severity: IntegritySeverity;
  readonly path: IntegrityPath;
  readonly message: string;
}

export type PlaceholderIntendedKind =
  "image" | "video" | "caption" | "document" | "prose" | "chronology";

export interface PlaceholderOccurrence {
  readonly path: IntegrityPath;
  readonly label: string;
  readonly reason: PlaceholderReason;
  readonly shape: "slot" | "entry" | "metadata" | "unclassified";
  readonly intendedKind?: PlaceholderIntendedKind;
}

export interface SlugCandidate {
  readonly slug: string;
}

export interface SlugCollectionOptions {
  readonly collection: "projects" | "stories";
  readonly rootPath?: IntegrityPath;
}

export const NPM_USER_REPORTED_PEAK_WEEKLY_INSTALLS_LABEL =
  "user-reported peak weekly npm installs";

const EVENT_HIVE_PATTERN = /(?<!pr)event[\s._\u200B-\u200D\uFEFF-]*hive/i;
const NPM_CONTRADICTORY_UNIT_PATTERN = /\b(?:users?|downloads?)\b/i;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function pathWithZodIssue(
  basePath: IntegrityPath,
  issuePath: readonly PropertyKey[],
): IntegrityPath {
  const fullPath: (string | number)[] = [...basePath];

  for (const segment of issuePath) {
    if (typeof segment === "string" || typeof segment === "number") {
      fullPath.push(segment);
    }
  }

  return fullPath;
}

function isAboutUnresolvedAnecdotePath(path: IntegrityPath): boolean {
  return (
    path.length === 3 &&
    path[0] === "about" &&
    path[1] === "unresolvedAnecdotes" &&
    typeof path[2] === "number" &&
    Number.isInteger(path[2]) &&
    path[2] >= 0
  );
}

function classifyPlaceholder(
  value: unknown,
  path: IntegrityPath,
): PlaceholderOccurrence | undefined {
  const experiencePlaceholder = ExperiencePlaceholderSchema.safeParse(value);
  if (experiencePlaceholder.success) {
    return {
      path: [...path],
      label: experiencePlaceholder.data.placeholder.label,
      reason: experiencePlaceholder.data.placeholder.reason,
      shape: "entry",
    };
  }

  const storyPlaceholder = StoryPlaceholderSchema.safeParse(value);
  if (storyPlaceholder.success) {
    return {
      path: [...path],
      label: storyPlaceholder.data.placeholder.label,
      reason: storyPlaceholder.data.placeholder.reason,
      shape: "entry",
    };
  }

  const videoResumePlaceholder = VideoResumePlaceholderSchema.safeParse(value);
  if (videoResumePlaceholder.success) {
    return {
      path: [...path],
      label: videoResumePlaceholder.data.placeholder.label,
      reason: videoResumePlaceholder.data.placeholder.reason,
      shape: "entry",
      intendedKind: videoResumePlaceholder.data.intendedKind,
    };
  }

  const imagePlaceholder = ImagePlaceholderSchema.safeParse(value);
  if (imagePlaceholder.success) {
    return {
      path: [...path],
      label: imagePlaceholder.data.label,
      reason: imagePlaceholder.data.reason,
      shape: "slot",
      intendedKind: imagePlaceholder.data.intendedKind,
    };
  }

  const videoPlaceholder = VideoPlaceholderSchema.safeParse(value);
  if (videoPlaceholder.success) {
    return {
      path: [...path],
      label: videoPlaceholder.data.label,
      reason: videoPlaceholder.data.reason,
      shape: "slot",
      intendedKind: videoPlaceholder.data.intendedKind,
    };
  }

  const captionPlaceholder = CaptionPlaceholderSchema.safeParse(value);
  if (captionPlaceholder.success) {
    return {
      path: [...path],
      label: captionPlaceholder.data.label,
      reason: captionPlaceholder.data.reason,
      shape: "slot",
      intendedKind: captionPlaceholder.data.intendedKind,
    };
  }

  const documentPlaceholder = DocumentPlaceholderSchema.safeParse(value);
  if (documentPlaceholder.success) {
    return {
      path: [...path],
      label: documentPlaceholder.data.label,
      reason: documentPlaceholder.data.reason,
      shape: "slot",
      intendedKind: documentPlaceholder.data.intendedKind,
    };
  }

  const proseSlot = ProseSlotSchema.safeParse(value);
  if (proseSlot.success && proseSlot.data.kind === "placeholder") {
    return {
      path: [...path],
      label: proseSlot.data.label,
      reason: proseSlot.data.reason,
      shape: "slot",
      intendedKind: proseSlot.data.intendedKind,
    };
  }

  const chronologySlot = ChronologySlotSchema.safeParse(value);
  if (chronologySlot.success && chronologySlot.data.kind === "placeholder") {
    return {
      path: [...path],
      label: chronologySlot.data.label,
      reason: chronologySlot.data.reason,
      shape: "slot",
      intendedKind: chronologySlot.data.intendedKind,
    };
  }

  const metadataPlaceholder = PlaceholderSchema.safeParse(value);
  if (metadataPlaceholder.success) {
    return {
      path: [...path],
      label: metadataPlaceholder.data.label,
      reason: metadataPlaceholder.data.reason,
      shape: isAboutUnresolvedAnecdotePath(path) ? "metadata" : "unclassified",
    };
  }

  return undefined;
}

function isBlockingPlaceholderOccurrence(occurrence: PlaceholderOccurrence): boolean {
  switch (occurrence.shape) {
    case "metadata":
      return !isAboutUnresolvedAnecdotePath(occurrence.path);
    case "slot":
      return occurrence.intendedKind !== "chronology";
    case "entry":
    case "unclassified":
      return true;
  }
}

function describePlaceholderOccurrence(occurrence: PlaceholderOccurrence): string {
  const intendedKind = occurrence.intendedKind ? ` (${occurrence.intendedKind})` : "";
  return `Blocking ${occurrence.shape} placeholder${intendedKind} "${occurrence.label}" with reason "${occurrence.reason}" must be resolved before production release.`;
}

export function validateEventHiveExclusion(
  content: unknown,
  rootPath: IntegrityPath = [],
): readonly IntegrityIssue[] {
  const issues: IntegrityIssue[] = [];
  const activeAncestors = new WeakSet<object>();

  const visit = (value: unknown, path: IntegrityPath): void => {
    if (typeof value === "string") {
      if (EVENT_HIVE_PATTERN.test(value)) {
        issues.push({
          code: "eventhive-content",
          severity: "error",
          path: [...path],
          message: "Excluded EventHive content must not appear in portfolio content.",
        });
      }
      return;
    }

    if (Array.isArray(value)) {
      if (activeAncestors.has(value)) {
        return;
      }

      activeAncestors.add(value);
      for (let index = 0; index < value.length; index += 1) {
        visit(value[index], [...path, index]);
      }
      activeAncestors.delete(value);
      return;
    }

    if (!isPlainObject(value) || activeAncestors.has(value)) {
      return;
    }

    activeAncestors.add(value);
    for (const key of Object.keys(value)) {
      visit(value[key], [...path, key]);
    }
    activeAncestors.delete(value);
  };

  visit(content, [...rootPath]);
  return issues;
}

export function validateMetricEvidence(
  metric: unknown,
  path: IntegrityPath = [],
): readonly IntegrityIssue[] {
  const result = MetricEvidenceSchema.safeParse(metric);
  if (!result.success) {
    return result.error.issues.map((issue) => ({
      code: "metric-invalid",
      severity: "error",
      path: pathWithZodIssue(path, issue.path),
      message: `Invalid metric evidence: ${issue.message}`,
    }));
  }

  const issues: IntegrityIssue[] = [];
  const { label, value, source, provenance } = result.data;
  const isUserReportedNpmMetric = source.kind === "npm" && provenance === "user-reported";

  if (isUserReportedNpmMetric) {
    if (label !== NPM_USER_REPORTED_PEAK_WEEKLY_INSTALLS_LABEL) {
      issues.push({
        code: "metric-npm-label",
        severity: "error",
        path: [...path, "label"],
        message: `User-reported npm metrics must use the exact label "${NPM_USER_REPORTED_PEAK_WEEKLY_INSTALLS_LABEL}".`,
      });
    }

    if (NPM_CONTRADICTORY_UNIT_PATTERN.test(value)) {
      issues.push({
        code: "metric-npm-unit-contradiction",
        severity: "error",
        path: [...path, "value"],
        message:
          "User-reported npm install metrics must not present installs as users or downloads.",
      });
    }
  } else if (label === NPM_USER_REPORTED_PEAK_WEEKLY_INSTALLS_LABEL) {
    if (source.kind !== "npm") {
      issues.push({
        code: "metric-npm-label",
        severity: "error",
        path: [...path, "source", "kind"],
        message: `The "${NPM_USER_REPORTED_PEAK_WEEKLY_INSTALLS_LABEL}" label requires an npm source.`,
      });
    }

    if (provenance !== "user-reported") {
      issues.push({
        code: "metric-npm-provenance",
        severity: "error",
        path: [...path, "provenance"],
        message: `The "${NPM_USER_REPORTED_PEAK_WEEKLY_INSTALLS_LABEL}" label requires user-reported provenance.`,
      });
    }
  }

  return issues;
}

export function validateContactApproval(
  contact: unknown,
  path: IntegrityPath = [],
): readonly IntegrityIssue[] {
  const result = ContactSchema.safeParse(contact);
  if (result.success) {
    return [];
  }

  return result.error.issues.map((issue) => {
    const isApprovalFailure = issue.path.some(
      (segment) => typeof segment === "string" && segment === "publicApproved",
    );
    const code: IntegrityCode = isApprovalFailure ? "contact-approval" : "contact-invalid";

    return {
      code,
      severity: "error",
      path: pathWithZodIssue(path, issue.path),
      message: isApprovalFailure
        ? "Optional contact channels require explicit public approval."
        : `Invalid contact content: ${issue.message}`,
    };
  });
}

export function findPlaceholders(
  content: unknown,
  rootPath: IntegrityPath = [],
): readonly PlaceholderOccurrence[] {
  const occurrences: PlaceholderOccurrence[] = [];
  const activeAncestors = new WeakSet<object>();

  const visit = (value: unknown, path: IntegrityPath): void => {
    if (Array.isArray(value)) {
      if (activeAncestors.has(value)) {
        return;
      }

      activeAncestors.add(value);
      for (let index = 0; index < value.length; index += 1) {
        visit(value[index], [...path, index]);
      }
      activeAncestors.delete(value);
      return;
    }

    if (!isPlainObject(value) || activeAncestors.has(value)) {
      return;
    }

    activeAncestors.add(value);
    const occurrence = classifyPlaceholder(value, path);
    if (occurrence !== undefined) {
      occurrences.push(occurrence);
      activeAncestors.delete(value);
      return;
    }

    for (const key of Object.keys(value)) {
      visit(value[key], [...path, key]);
    }
    activeAncestors.delete(value);
  };

  visit(content, [...rootPath]);
  return occurrences;
}

export function validatePlaceholders(
  content: unknown,
  mode: ValidationMode,
  rootPath: IntegrityPath = [],
): readonly IntegrityIssue[] {
  if (mode === "local-development" || mode === "preview") {
    return [];
  }

  return findPlaceholders(content, rootPath)
    .filter(isBlockingPlaceholderOccurrence)
    .map((occurrence) => ({
      code: "placeholder",
      severity: "error",
      path: [...occurrence.path],
      message: describePlaceholderOccurrence(occurrence),
    }));
}

export function validateSlugCollection(
  entries: readonly SlugCandidate[],
  options: SlugCollectionOptions,
): readonly IntegrityIssue[] {
  const issues: IntegrityIssue[] = [];
  const basePath = options.rootPath ?? [options.collection];
  const firstIndexBySlug = new Map<string, number>();

  entries.forEach((entry, index) => {
    const parsed = SlugSchema.safeParse(entry.slug);
    const slugPath = [...basePath, index, "slug"];

    if (!parsed.success) {
      issues.push({
        code: "slug-invalid",
        severity: "error",
        path: slugPath,
        message: `Invalid slug in the ${options.collection} collection: ${parsed.error.issues[0]?.message ?? "Slug is invalid."}`,
      });
      return;
    }

    const firstIndex = firstIndexBySlug.get(entry.slug);
    if (firstIndex !== undefined) {
      issues.push({
        code: "slug-duplicate",
        severity: "error",
        path: slugPath,
        message: `Duplicate slug "${entry.slug}" in the ${options.collection} collection; first occurrence is at index ${firstIndex}.`,
      });
      return;
    }

    firstIndexBySlug.set(entry.slug, index);
  });

  return issues;
}

export function validateFeaturedProject(
  project: unknown,
  path: IntegrityPath = [],
): readonly IntegrityIssue[] {
  const result = ProjectFeaturedSchema.safeParse(project);

  if (!result.success) {
    if (isPlainObject(project) && project.placement === "archive") {
      return [
        {
          code: "featured-project-ineligible",
          severity: "error",
          path: [...path, "placement"],
          message: "Archive projects are ineligible for featured-project case studies.",
        },
      ];
    }

    return result.error.issues.map((issue) => ({
      code: "featured-project-invalid",
      severity: "error",
      path: pathWithZodIssue(path, issue.path),
      message: `Invalid featured project: ${issue.message}`,
    }));
  }

  const issues: IntegrityIssue[] = [];

  result.data.metrics.forEach((metric, index) => {
    issues.push(...validateMetricEvidence(metric, [...path, "metrics", index]));
  });

  if (result.data.links.live === undefined && result.data.links.repository === undefined) {
    issues.push({
      code: "featured-project-links",
      severity: "warning",
      path: [...path, "links"],
      message:
        "Featured project has neither a live link nor a repository link; add one where available.",
    });
  }

  return issues;
}
