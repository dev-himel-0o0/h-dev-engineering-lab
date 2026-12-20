import { z } from "zod";

/**
 * T010 content schemas for Himel Engineering Lab.
 *
 * These schemas are the structural contract for typed local content. They are
 * intentionally strict: every object rejects unknown keys, every discriminated
 * union names its variant, and no schema coerces, defaults, or transforms data.
 *
 * Prose is represented only by the five approved structured block types. There
 * is deliberately no `html` or `mdx` block. Text values are rendered as React
 * text and escaped by React at render time; these schemas are not an HTML
 * sanitizer and do not regex-filter technical text such as `Result<T, E>` or
 * `LCP <= 2.5`.
 */

/* -------------------------------------------------------------------------- */
/* Validation modes                                                           */
/* -------------------------------------------------------------------------- */

export const ValidationModeSchema = z.enum(["local-development", "preview", "production-release"]);

export type ValidationMode = z.infer<typeof ValidationModeSchema>;

/* -------------------------------------------------------------------------- */
/* Shared primitives                                                          */
/* -------------------------------------------------------------------------- */

export const NonEmptyTextSchema = z
  .string()
  .min(1)
  .refine((value) => value.trim().length > 0, {
    message: "Text must contain at least one non-whitespace character.",
  });

export type NonEmptyText = z.infer<typeof NonEmptyTextSchema>;

export const SlugSchema = z
  .string()
  .min(1)
  .max(96)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: "Slugs must be lowercase kebab-case and URL-safe.",
  });

export type Slug = z.infer<typeof SlugSchema>;

const HTTPS_URL_PREFIX = "https://";

function hasDisallowedUrlCharacter(value: string): boolean {
  for (const character of value) {
    const codePoint = character.codePointAt(0);

    if (
      codePoint === undefined ||
      codePoint <= 0x1f ||
      (codePoint >= 0x7f && codePoint <= 0x9f) ||
      /\s/.test(character)
    ) {
      return true;
    }
  }

  return false;
}

function isValidHttpsUrl(value: string): boolean {
  if (
    !value.startsWith(HTTPS_URL_PREFIX) ||
    hasDisallowedUrlCharacter(value) ||
    value.includes("\\")
  ) {
    return false;
  }

  const authorityStart = value.charAt(HTTPS_URL_PREFIX.length);
  if (authorityStart === "" || authorityStart === "/") {
    return false;
  }

  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

export const HttpsUrlSchema = z.string().refine(isValidHttpsUrl, {
  message: "URLs must be valid HTTPS URLs with an explicit https:// prefix.",
});

export type HttpsUrl = z.infer<typeof HttpsUrlSchema>;

export const EmailSchema = z.email();

export type Email = z.infer<typeof EmailSchema>;

export const IsoDateSchema = z.iso.date();

export type IsoDate = z.infer<typeof IsoDateSchema>;

export const PhoneNumberSchema = z.string().regex(/^\+?[0-9]{7,15}$/, {
  message: "Phone numbers must contain 7 to 15 digits with an optional leading plus sign.",
});

export type PhoneNumber = z.infer<typeof PhoneNumberSchema>;

export const LocalAssetPathSchema = z
  .string()
  .min(1)
  .regex(/^\/(?:[A-Za-z0-9._~-]+\/)*[A-Za-z0-9._~-]+\.[A-Za-z0-9]+$/, {
    message: "Asset paths must be root-relative local file paths.",
  })
  .refine((path) => !path.split("/").some((segment) => segment === "." || segment === ".."), {
    message: "Asset paths must not contain relative path segments.",
  });

export type LocalAssetPath = z.infer<typeof LocalAssetPathSchema>;

/* -------------------------------------------------------------------------- */
/* Placeholders                                                               */
/* -------------------------------------------------------------------------- */

export const PlaceholderReasonSchema = z.enum([
  "awaiting-owner-content",
  "awaiting-owner-asset",
  "awaiting-owner-approval",
  "awaiting-owner-confirmation",
  "not-yet-recorded",
]);

export type PlaceholderReason = z.infer<typeof PlaceholderReasonSchema>;

export const PlaceholderSchema = z.strictObject({
  kind: z.literal("placeholder"),
  label: NonEmptyTextSchema,
  reason: PlaceholderReasonSchema,
});

export type Placeholder = z.infer<typeof PlaceholderSchema>;

/* -------------------------------------------------------------------------- */
/* Media assets                                                               */
/* -------------------------------------------------------------------------- */

export const MediaKindSchema = z.enum(["image", "video", "caption", "document"]);

export type MediaKind = z.infer<typeof MediaKindSchema>;

export const MediaAssetIdSchema = SlugSchema;

export type MediaAssetId = z.infer<typeof MediaAssetIdSchema>;

export const MediaAssetSourceKindSchema = z.enum([
  "owner-supplied",
  "github-avatar",
  "project-repository",
  "project-live-site",
]);

export type MediaAssetSourceKind = z.infer<typeof MediaAssetSourceKindSchema>;

export const MediaAssetSourceSchema = z
  .strictObject({
    kind: MediaAssetSourceKindSchema,
    url: HttpsUrlSchema.optional(),
  })
  .refine((source) => source.kind === "owner-supplied" || source.url !== undefined, {
    message: "External media sources must include a source URL.",
    path: ["url"],
  });

export type MediaAssetSource = z.infer<typeof MediaAssetSourceSchema>;

export const InformativeImageAltSchema = z.strictObject({
  decorative: z.literal(false),
  alt: NonEmptyTextSchema,
});

export type InformativeImageAlt = z.infer<typeof InformativeImageAltSchema>;

export const DecorativeImageAltSchema = z.strictObject({
  decorative: z.literal(true),
  alt: z.literal(""),
});

export type DecorativeImageAlt = z.infer<typeof DecorativeImageAltSchema>;

/**
 * Informative images require a non-empty, non-whitespace alternative text.
 * Whether the text is meaningful is a human review responsibility.
 * Decorative images must be explicitly identified and use `alt: ""`.
 */
export const ImageAltSchema = z.discriminatedUnion("decorative", [
  InformativeImageAltSchema,
  DecorativeImageAltSchema,
]);

export type ImageAlt = z.infer<typeof ImageAltSchema>;

export const ImageMimeTypeSchema = z.enum(["image/avif", "image/webp", "image/png", "image/jpeg"]);

export type ImageMimeType = z.infer<typeof ImageMimeTypeSchema>;

export const ImageAssetPathSchema = LocalAssetPathSchema.regex(/^\/media\/images\//, {
  message: "Image assets must live under /media/images/.",
}).refine((path) => /\.(?:avif|webp|png|jpe?g)$/i.test(path), {
  message: "Image assets must use an AVIF, WebP, PNG, or JPEG file.",
});

export type ImageAssetPath = z.infer<typeof ImageAssetPathSchema>;

const IMAGE_EXTENSIONS_BY_MIME_TYPE: Readonly<Record<ImageMimeType, readonly string[]>> = {
  "image/avif": [".avif"],
  "image/webp": [".webp"],
  "image/png": [".png"],
  "image/jpeg": [".jpg", ".jpeg"],
};

export const ImageAssetSchema = z
  .strictObject({
    id: MediaAssetIdSchema,
    kind: z.literal("image"),
    path: ImageAssetPathSchema,
    mimeType: ImageMimeTypeSchema,
    width: z.int().positive(),
    height: z.int().positive(),
    alt: ImageAltSchema,
    source: MediaAssetSourceSchema,
  })
  .refine(
    (asset) => hasMatchingExtension(asset.path, IMAGE_EXTENSIONS_BY_MIME_TYPE[asset.mimeType]),
    {
      message: "Image MIME type must match the file extension.",
      path: ["mimeType"],
    },
  );

export type ImageAsset = z.infer<typeof ImageAssetSchema>;

export const VideoMimeTypeSchema = z.enum(["video/mp4", "video/webm"]);

export type VideoMimeType = z.infer<typeof VideoMimeTypeSchema>;

export const VideoAssetPathSchema = LocalAssetPathSchema.regex(/^\/media\/video\//, {
  message: "Video assets must live under /media/video/.",
}).refine((path) => /\.(?:mp4|webm)$/i.test(path), {
  message: "Video assets must use an MP4 or WebM file.",
});

export type VideoAssetPath = z.infer<typeof VideoAssetPathSchema>;

const VIDEO_EXTENSIONS_BY_MIME_TYPE: Readonly<Record<VideoMimeType, readonly string[]>> = {
  "video/mp4": [".mp4"],
  "video/webm": [".webm"],
};

export const VideoAssetSchema = z
  .strictObject({
    id: MediaAssetIdSchema,
    kind: z.literal("video"),
    path: VideoAssetPathSchema,
    mimeType: VideoMimeTypeSchema,
    width: z.int().positive(),
    height: z.int().positive(),
    durationSeconds: z.int().positive(),
    source: MediaAssetSourceSchema,
  })
  .refine(
    (asset) => hasMatchingExtension(asset.path, VIDEO_EXTENSIONS_BY_MIME_TYPE[asset.mimeType]),
    {
      message: "Video MIME type must match the file extension.",
      path: ["mimeType"],
    },
  );

export type VideoAsset = z.infer<typeof VideoAssetSchema>;

export const CaptionMimeTypeSchema = z.literal("text/vtt");

export type CaptionMimeType = z.infer<typeof CaptionMimeTypeSchema>;

export const CaptionAssetPathSchema = LocalAssetPathSchema.regex(/^\/media\/captions\//, {
  message: "Caption assets must live under /media/captions/.",
}).refine((path) => /\.vtt$/i.test(path), {
  message: "Caption assets must use a WebVTT file.",
});

export type CaptionAssetPath = z.infer<typeof CaptionAssetPathSchema>;

export const CaptionAssetSchema = z.strictObject({
  id: MediaAssetIdSchema,
  kind: z.literal("caption"),
  path: CaptionAssetPathSchema,
  mimeType: CaptionMimeTypeSchema,
  language: z.literal("en"),
  source: MediaAssetSourceSchema,
});

export type CaptionAsset = z.infer<typeof CaptionAssetSchema>;

export const DocumentMimeTypeSchema = z.literal("application/pdf");

export type DocumentMimeType = z.infer<typeof DocumentMimeTypeSchema>;

export const DocumentAssetPathSchema = LocalAssetPathSchema.regex(/^\/media\/resume\//, {
  message: "Documents must live under /media/resume/.",
}).refine((path) => /\.pdf$/i.test(path), {
  message: "Documents must use a PDF file.",
});

export type DocumentAssetPath = z.infer<typeof DocumentAssetPathSchema>;

export const DocumentAssetSchema = z.strictObject({
  id: MediaAssetIdSchema,
  kind: z.literal("document"),
  path: DocumentAssetPathSchema,
  mimeType: DocumentMimeTypeSchema,
  title: NonEmptyTextSchema,
  source: MediaAssetSourceSchema,
});

export type DocumentAsset = z.infer<typeof DocumentAssetSchema>;

export const MediaAssetSchema = z.discriminatedUnion("kind", [
  ImageAssetSchema,
  VideoAssetSchema,
  CaptionAssetSchema,
  DocumentAssetSchema,
]);

export type MediaAsset = z.infer<typeof MediaAssetSchema>;

/* -------------------------------------------------------------------------- */
/* Typed asset references and type-specific slots                             */
/* -------------------------------------------------------------------------- */

export const ImageAssetReferenceSchema = z.strictObject({
  kind: z.literal("image"),
  assetId: MediaAssetIdSchema,
});

export type ImageAssetReference = z.infer<typeof ImageAssetReferenceSchema>;

export const VideoAssetReferenceSchema = z.strictObject({
  kind: z.literal("video"),
  assetId: MediaAssetIdSchema,
});

export type VideoAssetReference = z.infer<typeof VideoAssetReferenceSchema>;

export const CaptionAssetReferenceSchema = z.strictObject({
  kind: z.literal("caption"),
  assetId: MediaAssetIdSchema,
});

export type CaptionAssetReference = z.infer<typeof CaptionAssetReferenceSchema>;

export const DocumentAssetReferenceSchema = z.strictObject({
  kind: z.literal("document"),
  assetId: MediaAssetIdSchema,
});

export type DocumentAssetReference = z.infer<typeof DocumentAssetReferenceSchema>;

export const MediaAssetReferenceSchema = z.discriminatedUnion("kind", [
  ImageAssetReferenceSchema,
  VideoAssetReferenceSchema,
  CaptionAssetReferenceSchema,
  DocumentAssetReferenceSchema,
]);

export type MediaAssetReference = z.infer<typeof MediaAssetReferenceSchema>;

/**
 * Placeholder-capable media slots retain the expected kind so a missing image,
 * video, caption track, or document cannot silently become another media type.
 */
export const ImagePlaceholderSchema = z.strictObject({
  kind: z.literal("placeholder"),
  intendedKind: z.literal("image"),
  label: NonEmptyTextSchema,
  reason: PlaceholderReasonSchema,
});

export type ImagePlaceholder = z.infer<typeof ImagePlaceholderSchema>;

export const VideoPlaceholderSchema = z.strictObject({
  kind: z.literal("placeholder"),
  intendedKind: z.literal("video"),
  label: NonEmptyTextSchema,
  reason: PlaceholderReasonSchema,
});

export type VideoPlaceholder = z.infer<typeof VideoPlaceholderSchema>;

export const CaptionPlaceholderSchema = z.strictObject({
  kind: z.literal("placeholder"),
  intendedKind: z.literal("caption"),
  label: NonEmptyTextSchema,
  reason: PlaceholderReasonSchema,
});

export type CaptionPlaceholder = z.infer<typeof CaptionPlaceholderSchema>;

export const DocumentPlaceholderSchema = z.strictObject({
  kind: z.literal("placeholder"),
  intendedKind: z.literal("document"),
  label: NonEmptyTextSchema,
  reason: PlaceholderReasonSchema,
});

export type DocumentPlaceholder = z.infer<typeof DocumentPlaceholderSchema>;

export const ImageSlotSchema = z.discriminatedUnion("kind", [
  ImageAssetReferenceSchema,
  ImagePlaceholderSchema,
]);

export type ImageSlot = z.infer<typeof ImageSlotSchema>;

export const VideoSlotSchema = z.discriminatedUnion("kind", [
  VideoAssetReferenceSchema,
  VideoPlaceholderSchema,
]);

export type VideoSlot = z.infer<typeof VideoSlotSchema>;

export const CaptionSlotSchema = z.discriminatedUnion("kind", [
  CaptionAssetReferenceSchema,
  CaptionPlaceholderSchema,
]);

export type CaptionSlot = z.infer<typeof CaptionSlotSchema>;

export const DocumentSlotSchema = z.discriminatedUnion("kind", [
  DocumentAssetReferenceSchema,
  DocumentPlaceholderSchema,
]);

export type DocumentSlot = z.infer<typeof DocumentSlotSchema>;

/* -------------------------------------------------------------------------- */
/* Partial dates and chronology                                               */
/* -------------------------------------------------------------------------- */

const MIN_PARTIAL_DATE_YEAR = 1900;
const MAX_PARTIAL_DATE_YEAR = 2100;

export const YearSchema = z.int().min(MIN_PARTIAL_DATE_YEAR).max(MAX_PARTIAL_DATE_YEAR);

export type Year = z.infer<typeof YearSchema>;

export const MonthSchema = z.int().min(1).max(12);

export type Month = z.infer<typeof MonthSchema>;

const DayPrecisionDateSchema = IsoDateSchema.refine(
  (date) => {
    const year = Number(date.slice(0, 4));
    return year >= MIN_PARTIAL_DATE_YEAR && year <= MAX_PARTIAL_DATE_YEAR;
  },
  { message: "Day-precision dates must use a year between 1900 and 2100." },
);

/**
 * Partial dates preserve the precision the owner has actually confirmed:
 * year only, year and month, or a complete ISO calendar date. The schema never
 * fills in a missing month or day.
 */
export const PartialDateSchema = z.discriminatedUnion("precision", [
  z.strictObject({
    precision: z.literal("year"),
    year: YearSchema,
  }),
  z.strictObject({
    precision: z.literal("month"),
    year: YearSchema,
    month: MonthSchema,
  }),
  z.strictObject({
    precision: z.literal("day"),
    date: DayPrecisionDateSchema,
  }),
]);

export type PartialDate = z.infer<typeof PartialDateSchema>;

type PartialDateParts = readonly [year: number, month?: number, day?: number];

function getPartialDateParts(date: PartialDate): PartialDateParts {
  switch (date.precision) {
    case "year":
      return [date.year];
    case "month":
      return [date.year, date.month];
    case "day":
      return [
        Number(date.date.slice(0, 4)),
        Number(date.date.slice(5, 7)),
        Number(date.date.slice(8, 10)),
      ];
  }
}

/**
 * Compare only the components both dates actually know. If the known prefixes
 * are equal, the periods overlap or one is more precise, so no ordering is
 * invented. This rejects a clearly earlier end without deriving missing dates
 * or a duration.
 */
function comparePartialDates(left: PartialDate, right: PartialDate): number {
  const leftParts = getPartialDateParts(left);
  const rightParts = getPartialDateParts(right);
  const sharedPrecision = Math.min(leftParts.length, rightParts.length);

  for (let index = 0; index < sharedPrecision; index += 1) {
    const leftPart = leftParts[index];
    const rightPart = rightParts[index];

    if (leftPart !== undefined && rightPart !== undefined && leftPart !== rightPart) {
      return leftPart < rightPart ? -1 : 1;
    }
  }

  return 0;
}

export const ChronologySchema = z
  .strictObject({
    kind: z.literal("period"),
    start: PartialDateSchema,
    end: PartialDateSchema.optional(),
  })
  .refine(
    (period) => period.end === undefined || comparePartialDates(period.start, period.end) <= 0,
    {
      message: "A chronology end cannot precede its start at the known precision.",
      path: ["end"],
    },
  );

export type Chronology = z.infer<typeof ChronologySchema>;

export const ChronologyPlaceholderSchema = z.strictObject({
  kind: z.literal("placeholder"),
  intendedKind: z.literal("chronology"),
  label: NonEmptyTextSchema,
  reason: PlaceholderReasonSchema,
});

export type ChronologyPlaceholder = z.infer<typeof ChronologyPlaceholderSchema>;

export const ChronologySlotSchema = z.discriminatedUnion("kind", [
  ChronologySchema,
  ChronologyPlaceholderSchema,
]);

export type ChronologySlot = z.infer<typeof ChronologySlotSchema>;

/* -------------------------------------------------------------------------- */
/* Metric evidence                                                            */
/* -------------------------------------------------------------------------- */

export const MeasurementPeriodSchema = z.strictObject({
  label: NonEmptyTextSchema,
  chronology: ChronologySchema,
});

export type MeasurementPeriod = z.infer<typeof MeasurementPeriodSchema>;

export const MetricProvenanceSchema = z.enum(["user-reported", "verified"]);

export type MetricProvenance = z.infer<typeof MetricProvenanceSchema>;

export const MetricSourceKindSchema = z.enum([
  "owner-report",
  "npm",
  "marketplace",
  "analytics",
  "repository-documentation",
  "other",
]);

export type MetricSourceKind = z.infer<typeof MetricSourceKindSchema>;

export const MetricSourceSchema = z.strictObject({
  kind: MetricSourceKindSchema,
  label: NonEmptyTextSchema,
  url: HttpsUrlSchema.optional(),
});

export type MetricSource = z.infer<typeof MetricSourceSchema>;

/**
 * Every published metric carries an exact label, exact value, source,
 * measurement period, provenance, and explicit publication approval. A metric
 * without this evidence is not representable and must be omitted.
 */
export const MetricEvidenceSchema = z.strictObject({
  label: NonEmptyTextSchema,
  value: NonEmptyTextSchema,
  source: MetricSourceSchema,
  period: MeasurementPeriodSchema,
  provenance: MetricProvenanceSchema,
  publicationApproved: z.literal(true),
  notes: NonEmptyTextSchema.optional(),
});

export type MetricEvidence = z.infer<typeof MetricEvidenceSchema>;

/* -------------------------------------------------------------------------- */
/* Structured prose                                                           */
/* -------------------------------------------------------------------------- */

export const ProseParagraphSchema = z.strictObject({
  type: z.literal("paragraph"),
  text: NonEmptyTextSchema,
});

export type ProseParagraph = z.infer<typeof ProseParagraphSchema>;

export const ProseHeadingSchema = z.strictObject({
  type: z.literal("heading"),
  id: SlugSchema,
  level: z.enum(["h2", "h3"]),
  text: NonEmptyTextSchema,
});

export type ProseHeading = z.infer<typeof ProseHeadingSchema>;

export const ProseListSchema = z.strictObject({
  type: z.literal("list"),
  ordered: z.boolean(),
  items: z.array(NonEmptyTextSchema).min(1),
});

export type ProseList = z.infer<typeof ProseListSchema>;

export const ProseQuoteSchema = z.strictObject({
  type: z.literal("quote"),
  text: NonEmptyTextSchema,
  attribution: NonEmptyTextSchema.optional(),
});

export type ProseQuote = z.infer<typeof ProseQuoteSchema>;

export const ProseFigureSchema = z.strictObject({
  type: z.literal("figure"),
  image: ImageSlotSchema,
  caption: NonEmptyTextSchema.optional(),
});

export type ProseFigure = z.infer<typeof ProseFigureSchema>;

/**
 * The five approved prose block types. Raw HTML and MDX are not represented as
 * block variants and therefore cannot pass this union.
 */
export const ProseBlockSchema = z.discriminatedUnion("type", [
  ProseParagraphSchema,
  ProseHeadingSchema,
  ProseListSchema,
  ProseQuoteSchema,
  ProseFigureSchema,
]);

export type ProseBlock = z.infer<typeof ProseBlockSchema>;

export const ProseBlocksSchema = z.array(ProseBlockSchema).min(1);

export type ProseBlocks = z.infer<typeof ProseBlocksSchema>;

export const ProseSlotSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("prose"),
    blocks: ProseBlocksSchema,
  }),
  z.strictObject({
    kind: z.literal("placeholder"),
    intendedKind: z.literal("prose"),
    label: NonEmptyTextSchema,
    reason: PlaceholderReasonSchema,
  }),
]);

export type ProseSlot = z.infer<typeof ProseSlotSchema>;

/* -------------------------------------------------------------------------- */
/* Site configuration                                                         */
/* -------------------------------------------------------------------------- */

export const SocialPlatformSchema = z.enum(["github", "linkedin", "other"]);

export type SocialPlatform = z.infer<typeof SocialPlatformSchema>;

export const SocialLinkSchema = z.strictObject({
  platform: SocialPlatformSchema,
  label: NonEmptyTextSchema,
  url: HttpsUrlSchema,
});

export type SocialLink = z.infer<typeof SocialLinkSchema>;

export const SectionIdSchema = z.enum([
  "about",
  "experience",
  "skills",
  "projects",
  "engineering-lab",
  "stories",
  "video-resume",
  "contact",
]);

export type SectionId = z.infer<typeof SectionIdSchema>;

export const NavigationHrefSchema = z.enum([
  "/",
  "#about",
  "#experience",
  "#skills",
  "#projects",
  "#engineering-lab",
  "#stories",
  "#video-resume",
  "#contact",
]);

export type NavigationHref = z.infer<typeof NavigationHrefSchema>;

export const NavigationScopeSchema = z.enum(["primary", "in-page"]);

export type NavigationScope = z.infer<typeof NavigationScopeSchema>;

export const NavigationItemSchema = z.strictObject({
  label: NonEmptyTextSchema,
  href: NavigationHrefSchema,
  scope: NavigationScopeSchema,
});

export type NavigationItem = z.infer<typeof NavigationItemSchema>;

export const SiteConfigSchema = z.strictObject({
  canonicalUrl: HttpsUrlSchema,
  title: NonEmptyTextSchema,
  description: NonEmptyTextSchema,
  locale: z.literal("en"),
  socialLinks: z.array(SocialLinkSchema).min(1),
  navigation: z.array(NavigationItemSchema).min(1),
  copyright: NonEmptyTextSchema,
});

export type SiteConfig = z.infer<typeof SiteConfigSchema>;

/* -------------------------------------------------------------------------- */
/* Profile                                                                    */
/* -------------------------------------------------------------------------- */

export const ProfileSchema = z.strictObject({
  name: NonEmptyTextSchema,
  designation: z.literal("Full-Stack Software Engineer"),
  introduction: NonEmptyTextSchema,
  photo: ImageSlotSchema,
  resume: DocumentSlotSchema,
});

export type Profile = z.infer<typeof ProfileSchema>;

/* -------------------------------------------------------------------------- */
/* Contact                                                                    */
/* -------------------------------------------------------------------------- */

export const ApprovedPhoneSchema = z.strictObject({
  value: PhoneNumberSchema,
  publicApproved: z.literal(true),
});

export type ApprovedPhone = z.infer<typeof ApprovedPhoneSchema>;

export const ApprovedLocationSchema = z.strictObject({
  value: NonEmptyTextSchema,
  publicApproved: z.literal(true),
});

export type ApprovedLocation = z.infer<typeof ApprovedLocationSchema>;

export const ApprovedWhatsAppSchema = z.strictObject({
  value: PhoneNumberSchema,
  publicApproved: z.literal(true),
});

export type ApprovedWhatsApp = z.infer<typeof ApprovedWhatsAppSchema>;

/**
 * Optional contact channels are omitted until approved. When present, the
 * approval flag is part of the same object and must be true.
 */
export const ContactSchema = z.strictObject({
  email: EmailSchema,
  phone: ApprovedPhoneSchema.optional(),
  location: ApprovedLocationSchema.optional(),
  whatsapp: ApprovedWhatsAppSchema.optional(),
});

export type Contact = z.infer<typeof ContactSchema>;

/* -------------------------------------------------------------------------- */
/* About                                                                      */
/* -------------------------------------------------------------------------- */

export const AboutSchema = z.strictObject({
  journey: ProseSlotSchema,
  preferences: ProseSlotSchema,
  hobbies: z.array(NonEmptyTextSchema).min(1),
  ambition: ProseSlotSchema,
  unresolvedAnecdotes: z.array(PlaceholderSchema).optional(),
});

export type About = z.infer<typeof AboutSchema>;

/* -------------------------------------------------------------------------- */
/* Skills                                                                     */
/* -------------------------------------------------------------------------- */

export const SkillCategoryNameSchema = z.enum([
  "Languages",
  "Frontend",
  "Backend",
  "Data and Infrastructure",
  "Testing and Delivery",
  "AI Engineering",
]);

export type SkillCategoryName = z.infer<typeof SkillCategoryNameSchema>;

export const SkillUsageContextSchema = z.enum(["regularly-used", "built-with", "explored"]);

export type SkillUsageContext = z.infer<typeof SkillUsageContextSchema>;

export const ProjectSkillEvidenceSchema = z.strictObject({
  kind: z.literal("project"),
  projectSlug: SlugSchema,
});

export type ProjectSkillEvidence = z.infer<typeof ProjectSkillEvidenceSchema>;

export const RepositorySkillEvidenceSchema = z.strictObject({
  kind: z.literal("repository"),
  url: HttpsUrlSchema,
});

export type RepositorySkillEvidence = z.infer<typeof RepositorySkillEvidenceSchema>;

export const ExperienceSkillEvidenceSchema = z.strictObject({
  kind: z.literal("experience"),
  experienceId: SlugSchema,
});

export type ExperienceSkillEvidence = z.infer<typeof ExperienceSkillEvidenceSchema>;

export const SkillEvidenceSchema = z.discriminatedUnion("kind", [
  ProjectSkillEvidenceSchema,
  RepositorySkillEvidenceSchema,
  ExperienceSkillEvidenceSchema,
]);

export type SkillEvidence = z.infer<typeof SkillEvidenceSchema>;

export const SkillSchema = z.strictObject({
  name: NonEmptyTextSchema,
  usage: SkillUsageContextSchema,
  evidence: z.array(SkillEvidenceSchema).min(1),
});

export type Skill = z.infer<typeof SkillSchema>;

export const SkillCategorySchema = z.strictObject({
  name: SkillCategoryNameSchema,
  skills: z.array(SkillSchema).min(1),
});

export type SkillCategory = z.infer<typeof SkillCategorySchema>;

export const SkillsSchema = z.array(SkillCategorySchema).min(1);

export type Skills = z.infer<typeof SkillsSchema>;

/* -------------------------------------------------------------------------- */
/* Education                                                                  */
/* -------------------------------------------------------------------------- */

export const EducationEntrySchema = z.strictObject({
  id: SlugSchema,
  degree: NonEmptyTextSchema,
  institution: NonEmptyTextSchema,
  chronology: ChronologySlotSchema,
  notes: z.array(NonEmptyTextSchema).optional(),
});

export type EducationEntry = z.infer<typeof EducationEntrySchema>;

export const EducationSchema = z.array(EducationEntrySchema).min(1);

export type Education = z.infer<typeof EducationSchema>;

/* -------------------------------------------------------------------------- */
/* Experience                                                                 */
/* -------------------------------------------------------------------------- */

export const ExperienceRelationshipSchema = z.enum([
  "employer",
  "internship",
  "project-engagement",
]);

export type ExperienceRelationship = z.infer<typeof ExperienceRelationshipSchema>;

export const ExperiencePublishedSchema = z.strictObject({
  state: z.literal("published"),
  id: SlugSchema,
  organization: NonEmptyTextSchema,
  role: NonEmptyTextSchema,
  relationship: ExperienceRelationshipSchema,
  associatedOrganization: NonEmptyTextSchema.optional(),
  chronology: ChronologySlotSchema,
  summary: NonEmptyTextSchema,
  contributions: z.array(NonEmptyTextSchema).min(1),
  confidentialityReviewed: z.literal(true),
});

export type ExperiencePublished = z.infer<typeof ExperiencePublishedSchema>;

export const ExperiencePlaceholderSchema = z.strictObject({
  state: z.literal("placeholder"),
  id: SlugSchema,
  organization: NonEmptyTextSchema,
  role: NonEmptyTextSchema,
  relationship: ExperienceRelationshipSchema,
  associatedOrganization: NonEmptyTextSchema.optional(),
  placeholder: PlaceholderSchema,
});

export type ExperiencePlaceholder = z.infer<typeof ExperiencePlaceholderSchema>;

export const ExperienceEntrySchema = z.discriminatedUnion("state", [
  ExperiencePublishedSchema,
  ExperiencePlaceholderSchema,
]);

export type ExperienceEntry = z.infer<typeof ExperienceEntrySchema>;

export const ExperienceSchema = z.array(ExperienceEntrySchema).min(1);

export type Experience = z.infer<typeof ExperienceSchema>;

/* -------------------------------------------------------------------------- */
/* Projects                                                                   */
/* -------------------------------------------------------------------------- */

export const ProjectStatusSchema = z.enum([
  "active",
  "maintained",
  "completed",
  "early-stage",
  "learning-project",
  "archived",
]);

export type ProjectStatus = z.infer<typeof ProjectStatusSchema>;

export const ProjectLinksSchema = z.strictObject({
  live: HttpsUrlSchema.optional(),
  repository: HttpsUrlSchema.optional(),
  package: HttpsUrlSchema.optional(),
  marketplace: HttpsUrlSchema.optional(),
});

export type ProjectLinks = z.infer<typeof ProjectLinksSchema>;

export const ProjectMediaSchema = z.strictObject({
  representative: ImageSlotSchema,
  gallery: z.array(ImageSlotSchema).min(1).optional(),
});

export type ProjectMedia = z.infer<typeof ProjectMediaSchema>;

export const ProjectFeaturedSchema = z.strictObject({
  placement: z.literal("featured"),
  slug: SlugSchema,
  name: NonEmptyTextSchema,
  summary: NonEmptyTextSchema,
  status: ProjectStatusSchema,
  ownerApproved: z.literal(true),
  intendedUsers: NonEmptyTextSchema,
  purpose: ProseSlotSchema,
  technologies: z.array(NonEmptyTextSchema).min(1),
  problem: ProseSlotSchema,
  role: NonEmptyTextSchema,
  contribution: ProseSlotSchema,
  approach: ProseSlotSchema,
  decisionsAndTradeoffs: ProseSlotSchema,
  media: ProjectMediaSchema,
  links: ProjectLinksSchema,
  challenges: ProseSlotSchema,
  limitations: ProseSlotSchema,
  futurePlans: ProseSlotSchema,
  metrics: z.array(MetricEvidenceSchema),
});

export type ProjectFeatured = z.infer<typeof ProjectFeaturedSchema>;

export const ProjectArchiveSchema = z.strictObject({
  placement: z.literal("archive"),
  slug: SlugSchema,
  name: NonEmptyTextSchema,
  summary: NonEmptyTextSchema,
  status: ProjectStatusSchema,
  technologies: z.array(NonEmptyTextSchema).min(1),
  links: ProjectLinksSchema,
});

export type ProjectArchive = z.infer<typeof ProjectArchiveSchema>;

export const ProjectSchema = z.discriminatedUnion("placement", [
  ProjectFeaturedSchema,
  ProjectArchiveSchema,
]);

export type Project = z.infer<typeof ProjectSchema>;

export const ProjectsSchema = z.array(ProjectSchema).min(1);

export type Projects = z.infer<typeof ProjectsSchema>;

/* -------------------------------------------------------------------------- */
/* Engineering Lab                                                            */
/* -------------------------------------------------------------------------- */

export const LabCapabilityStateSchema = z.enum(["implemented", "planned"]);

export type LabCapabilityState = z.infer<typeof LabCapabilityStateSchema>;

export const LabStageSchema = z.strictObject({
  id: SlugSchema,
  sequence: z.int().positive(),
  title: NonEmptyTextSchema,
  description: ProseBlocksSchema,
  state: LabCapabilityStateSchema,
});

export type LabStage = z.infer<typeof LabStageSchema>;

export const LabRoleSchema = z.strictObject({
  id: SlugSchema,
  name: NonEmptyTextSchema,
  responsibility: ProseBlocksSchema,
  boundaries: z.array(NonEmptyTextSchema).min(1),
  state: LabCapabilityStateSchema,
});

export type LabRole = z.infer<typeof LabRoleSchema>;

export const LabGateSchema = z.strictObject({
  id: SlugSchema,
  name: NonEmptyTextSchema,
  description: ProseBlocksSchema,
  state: LabCapabilityStateSchema,
});

export type LabGate = z.infer<typeof LabGateSchema>;

export const EngineeringLabSchema = z.strictObject({
  introduction: ProseBlocksSchema,
  workflow: z.array(LabStageSchema).min(1),
  roles: z.array(LabRoleSchema).min(1),
  permissionBoundaries: z.array(NonEmptyTextSchema).min(1),
  verificationGates: z.array(LabGateSchema).min(1),
  independentReview: ProseBlocksSchema,
  humanApprovedRelease: ProseBlocksSchema,
});

export type EngineeringLab = z.infer<typeof EngineeringLabSchema>;

/* -------------------------------------------------------------------------- */
/* Stories                                                                    */
/* -------------------------------------------------------------------------- */

export const StoryPlaceholderSchema = z.strictObject({
  state: z.literal("placeholder"),
  slug: SlugSchema,
  title: NonEmptyTextSchema,
  summary: NonEmptyTextSchema,
  placeholder: PlaceholderSchema,
});

export type StoryPlaceholder = z.infer<typeof StoryPlaceholderSchema>;

export const StoryPublishedSchema = z.strictObject({
  state: z.literal("published"),
  slug: SlugSchema,
  title: NonEmptyTextSchema,
  summary: NonEmptyTextSchema,
  ownerApproved: z.literal(true),
  realExperienceConfirmed: z.literal(true),
  body: ProseBlocksSchema,
});

export type StoryPublished = z.infer<typeof StoryPublishedSchema>;

export const StorySchema = z.discriminatedUnion("state", [
  StoryPlaceholderSchema,
  StoryPublishedSchema,
]);

export type Story = z.infer<typeof StorySchema>;

export const StoriesSchema = z.array(StorySchema).min(1);

export type Stories = z.infer<typeof StoriesSchema>;

/* -------------------------------------------------------------------------- */
/* Video résumé                                                               */
/* -------------------------------------------------------------------------- */

export const TranscriptSchema = z.strictObject({
  complete: z.literal(true),
  text: NonEmptyTextSchema,
});

export type Transcript = z.infer<typeof TranscriptSchema>;

export const VideoResumePlaceholderSchema = z.strictObject({
  state: z.literal("placeholder"),
  intendedKind: z.literal("video"),
  placeholder: PlaceholderSchema,
});

export type VideoResumePlaceholder = z.infer<typeof VideoResumePlaceholderSchema>;

/**
 * Published video, poster, and caption references are final-only typed
 * references, not placeholder-capable slots. A complete transcript is required
 * when captions are absent.
 */
export const VideoResumePublishedSchema = z
  .strictObject({
    state: z.literal("published"),
    ownerApproved: z.literal(true),
    video: VideoAssetReferenceSchema,
    poster: ImageAssetReferenceSchema,
    captions: CaptionAssetReferenceSchema.optional(),
    transcript: TranscriptSchema.optional(),
    durationSeconds: z.int().min(1).max(120),
    designation: NonEmptyTextSchema,
    journeySummary: NonEmptyTextSchema,
    keyLearning: NonEmptyTextSchema,
    futureGoals: NonEmptyTextSchema,
  })
  .refine(
    (videoResume) => videoResume.captions !== undefined || videoResume.transcript !== undefined,
    {
      message: "A published video résumé requires captions or a complete transcript.",
      path: ["captions"],
    },
  );

export type VideoResumePublished = z.infer<typeof VideoResumePublishedSchema>;

export const VideoResumeSchema = z.discriminatedUnion("state", [
  VideoResumePlaceholderSchema,
  VideoResumePublishedSchema,
]);

export type VideoResume = z.infer<typeof VideoResumeSchema>;

/* -------------------------------------------------------------------------- */
/* Shared helpers                                                             */
/* -------------------------------------------------------------------------- */

function hasMatchingExtension(path: string, extensions: readonly string[]): boolean {
  const normalizedPath = path.toLowerCase();
  return extensions.some((extension) => normalizedPath.endsWith(extension));
}
