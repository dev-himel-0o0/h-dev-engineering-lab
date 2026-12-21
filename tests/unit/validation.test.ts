import { describe, expect, it } from "vitest";
import type { ProseSlot } from "@/content/schema";
import type { IntegrityIssue } from "@/lib/validation";
import {
  NPM_USER_REPORTED_PEAK_WEEKLY_INSTALLS_LABEL,
  findPlaceholders,
  validateContactApproval,
  validateEventHiveExclusion,
  validateFeaturedProject,
  validateMetricEvidence,
  validatePlaceholders,
  validateSlugCollection,
} from "@/lib/validation";

function issueSummary(issues: readonly IntegrityIssue[]) {
  return issues.map(({ code, severity, path }) => ({ code, severity, path }));
}

function expectSingleIssue(
  issues: readonly IntegrityIssue[],
  expected: Pick<IntegrityIssue, "code" | "severity" | "path">,
): IntegrityIssue {
  expect(issues).toHaveLength(1);
  const issue = issues[0];
  if (issue === undefined) {
    throw new Error("Expected exactly one integrity issue.");
  }
  expect(issue).toMatchObject(expected);
  return issue;
}

function createProseSlot(text: string): ProseSlot {
  return { kind: "prose", blocks: [{ type: "paragraph", text }] };
}

function createValidUserReportedNpmMetric() {
  return {
    label: NPM_USER_REPORTED_PEAK_WEEKLY_INSTALLS_LABEL,
    value: "624 peak weekly installs",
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
    notes: "Synthetic fixture.",
  };
}

function createValidSyntheticContact() {
  return {
    email: "synthetic.person@example.com",
    phone: { value: "+15551234567", publicApproved: true },
    location: { value: "Synthetic City", publicApproved: true },
    whatsapp: { value: "+15557654321", publicApproved: true },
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

function createVideoPlaceholder() {
  return {
    kind: "placeholder",
    intendedKind: "video",
    label: "Synthetic missing video",
    reason: "awaiting-owner-asset",
  };
}

function createCaptionPlaceholder() {
  return {
    kind: "placeholder",
    intendedKind: "caption",
    label: "Synthetic missing caption",
    reason: "awaiting-owner-content",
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

function createPlaceholderMetadata() {
  return {
    kind: "placeholder",
    label: "Synthetic unresolved anecdote metadata",
    reason: "awaiting-owner-content",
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

function createStoryPlaceholderEntry() {
  return {
    state: "placeholder",
    slug: "synthetic-story",
    title: "Synthetic Story",
    summary: "Synthetic story summary.",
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
      label: "Synthetic video resume placeholder",
      reason: "awaiting-owner-approval",
    },
  };
}

function createFeaturedProject() {
  return {
    placement: "featured",
    slug: "synthetic-featured-project",
    name: "Synthetic Featured Project",
    summary: "Synthetic summary for featured project validation.",
    status: "maintained",
    ownerApproved: true,
    intendedUsers: "Synthetic developers",
    purpose: createProseSlot("Synthetic purpose."),
    technologies: ["TypeScript"],
    problem: createProseSlot("Synthetic problem."),
    role: "Synthetic engineer",
    contribution: createProseSlot("Synthetic contribution."),
    approach: createProseSlot("Synthetic approach."),
    decisionsAndTradeoffs: createProseSlot("Synthetic decisions and tradeoffs."),
    media: {
      representative: { kind: "image", assetId: "synthetic-representative" },
    },
    links: {
      live: "https://example.com/synthetic-project",
      repository: "https://github.com/example/synthetic-project",
    },
    challenges: createProseSlot("Synthetic challenges."),
    limitations: createProseSlot("Synthetic limitations."),
    futurePlans: createProseSlot("Synthetic future plans."),
    metrics: [],
  };
}

describe("validateEventHiveExclusion", () => {
  const positiveSamples = [
    "EventHive",
    "eventhive",
    "EVENTHIVE",
    "MyEventHive",
    "myEventHive",
    "myeventhive",
    "event-hive",
    "event_hive",
    "event hive",
    "my-eventhive-clone",
    "https://example.com/projects/EventHive",
    "event\u200Bhive",
    "event\u200Chive",
    "event\u200Dhive",
    "event\uFEFFhive",
  ] as const;

  const negativeSamples = [
    "prevent hive",
    "PreventHive",
    "PREVENT HIVE",
    "prevent-hive",
    "prevent\nhive",
    "event horizon",
    "hives",
    "eventual hive",
  ] as const;

  it.each(positiveSamples)("rejects %s in nested string values", (value) => {
    const issues = validateEventHiveExclusion({ nested: [{ text: value }] }, ["bundle"]);
    expect(issueSummary(issues)).toEqual([
      {
        code: "eventhive-content",
        severity: "error",
        path: ["bundle", "nested", 0, "text"],
      },
    ]);
  });

  it.each(negativeSamples)("allows %s", (value) => {
    expect(validateEventHiveExclusion({ text: value })).toEqual([]);
  });

  it("preserves nested paths, emits one issue per matching string, and ignores keys", () => {
    const content = {
      EventHive: "safe key value",
      projects: [
        { name: "MyEventHive", summary: "safe" },
        { name: "safe", summary: "event hive" },
      ],
      notes: ["prevent hive", "EventHive and event-hive again"],
    };

    expect(issueSummary(validateEventHiveExclusion(content, ["content"]))).toEqual([
      {
        code: "eventhive-content",
        severity: "error",
        path: ["content", "projects", 0, "name"],
      },
      {
        code: "eventhive-content",
        severity: "error",
        path: ["content", "projects", 1, "summary"],
      },
      {
        code: "eventhive-content",
        severity: "error",
        path: ["content", "notes", 1],
      },
    ]);
  });

  it("handles cyclic objects and arrays without looping", () => {
    const cyclic: { name: string; list: unknown[]; child?: unknown } = {
      name: "EventHive",
      list: [],
    };
    cyclic.child = cyclic;
    cyclic.list.push(cyclic, { text: "safe" });

    expect(issueSummary(validateEventHiveExclusion(cyclic))).toEqual([
      { code: "eventhive-content", severity: "error", path: ["name"] },
    ]);
  });

  it("scans a root string value at rootPath", () => {
    expect(issueSummary(validateEventHiveExclusion("eventhive", ["root"]))).toEqual([
      { code: "eventhive-content", severity: "error", path: ["root"] },
    ]);
  });
});

describe("validateMetricEvidence", () => {
  it("accepts valid user-reported npm evidence with a partial period and no end date", () => {
    const metric = createValidUserReportedNpmMetric();
    expect(validateMetricEvidence(metric)).toEqual([]);

    const monthPrecision = {
      ...metric,
      period: {
        label: "Synthetic month",
        chronology: {
          kind: "period",
          start: { precision: "month", year: 2026, month: 3 },
        },
      },
    };
    expect(validateMetricEvidence(monthPrecision, ["projects", 0, "metrics", 0])).toEqual([]);
  });

  it("reports schema failures as metric-invalid with preserved paths", () => {
    const metric = createValidUserReportedNpmMetric();
    const invalidFields = validateMetricEvidence(
      { ...metric, label: "", publicationApproved: false },
      ["projects", 0, "metrics", 1],
    );

    expect(invalidFields.length).toBeGreaterThan(0);
    expect(
      invalidFields.every((issue) => issue.code === "metric-invalid" && issue.severity === "error"),
    ).toBe(true);
    expect(issueSummary(invalidFields)).toEqual(
      expect.arrayContaining([
        {
          code: "metric-invalid",
          severity: "error",
          path: ["projects", 0, "metrics", 1, "label"],
        },
        {
          code: "metric-invalid",
          severity: "error",
          path: ["projects", 0, "metrics", 1, "publicationApproved"],
        },
      ]),
    );

    const missingPeriod: Record<string, unknown> = { ...createValidUserReportedNpmMetric() };
    delete missingPeriod.period;
    expect(issueSummary(validateMetricEvidence(missingPeriod, ["metrics", 0]))).toContainEqual({
      code: "metric-invalid",
      severity: "error",
      path: ["metrics", 0, "period"],
    });

    const invalidChronology = validateMetricEvidence({
      ...metric,
      period: {
        label: "Synthetic reversed period",
        chronology: {
          kind: "period",
          start: { precision: "day", date: "2026-05-02" },
          end: { precision: "day", date: "2026-05-01" },
        },
      },
    });
    expect(issueSummary(invalidChronology)).toContainEqual({
      code: "metric-invalid",
      severity: "error",
      path: ["period", "chronology", "end"],
    });
  });

  it.each([
    "624 weekly npm installs",
    "peak weekly npm installs",
    "User-reported peak weekly npm installs",
    "624 users",
  ])("requires the exact npm user-reported label, rejecting %s", (label) => {
    const metric = { ...createValidUserReportedNpmMetric(), label };
    const issue = expectSingleIssue(validateMetricEvidence(metric, ["projects", 0, "metrics", 1]), {
      code: "metric-npm-label",
      severity: "error",
      path: ["projects", 0, "metrics", 1, "label"],
    });
    expect(issue.message).toContain(NPM_USER_REPORTED_PEAK_WEEKLY_INSTALLS_LABEL);
  });

  it("rejects an exact npm label with incompatible provenance or source", () => {
    const base = createValidUserReportedNpmMetric();

    expect(
      issueSummary(validateMetricEvidence({ ...base, provenance: "verified" }, ["metrics", 0])),
    ).toEqual([
      {
        code: "metric-npm-provenance",
        severity: "error",
        path: ["metrics", 0, "provenance"],
      },
    ]);

    expect(
      issueSummary(
        validateMetricEvidence({ ...base, source: { ...base.source, kind: "owner-report" } }, [
          "metrics",
          1,
        ]),
      ),
    ).toEqual([
      {
        code: "metric-npm-label",
        severity: "error",
        path: ["metrics", 1, "source", "kind"],
      },
    ]);

    expect(
      issueSummary(
        validateMetricEvidence(
          {
            ...base,
            source: { ...base.source, kind: "marketplace" },
            provenance: "verified",
          },
          ["metrics", 2],
        ),
      ),
    ).toEqual([
      {
        code: "metric-npm-label",
        severity: "error",
        path: ["metrics", 2, "source", "kind"],
      },
      {
        code: "metric-npm-provenance",
        severity: "error",
        path: ["metrics", 2, "provenance"],
      },
    ]);
  });

  it("allows verified npm metrics with other accurate labels", () => {
    const base = createValidUserReportedNpmMetric();
    const verifiedMetric = {
      ...base,
      label: "verified weekly npm installs",
      provenance: "verified",
      value: "5,000 weekly installs",
    };
    expect(validateMetricEvidence(verifiedMetric)).toEqual([]);
  });

  it.each(["624 users", "624 user", "1,102 downloads", "1,102 download"])(
    "rejects contradictory units in the metric value: %s",
    (value) => {
      const metric = { ...createValidUserReportedNpmMetric(), value };
      expect(issueSummary(validateMetricEvidence(metric, ["metrics", 0]))).toEqual([
        {
          code: "metric-npm-unit-contradiction",
          severity: "error",
          path: ["metrics", 0, "value"],
        },
      ]);
    },
  );

  it("accepts installs wording and does not scan labels, notes, or source labels", () => {
    const base = createValidUserReportedNpmMetric();
    const metric = {
      ...base,
      value: "624 peak weekly installs",
      notes: "Do not present this as users or downloads.",
      source: { ...base.source, label: "Synthetic npm users and downloads source" },
    };
    expect(validateMetricEvidence(metric)).toEqual([]);
  });

  it("reports both npm label and unit contradictions when both fail", () => {
    const metric = {
      ...createValidUserReportedNpmMetric(),
      label: "624 weekly installs",
      value: "624 users",
    };
    expect(issueSummary(validateMetricEvidence(metric))).toEqual([
      { code: "metric-npm-label", severity: "error", path: ["label"] },
      { code: "metric-npm-unit-contradiction", severity: "error", path: ["value"] },
    ]);
  });

  it("does not apply npm label policy to other user-reported sources", () => {
    const base = createValidUserReportedNpmMetric();
    const marketplaceMetric = {
      ...base,
      label: "90,000+ Marketplace installs",
      value: "90,000+ Marketplace installs",
      source: { ...base.source, kind: "marketplace", label: "Synthetic marketplace listing" },
    };
    expect(validateMetricEvidence(marketplaceMetric)).toEqual([]);
  });
});

describe("validateContactApproval", () => {
  it("accepts synthetic approved channels and email-only contact", () => {
    expect(validateContactApproval(createValidSyntheticContact())).toEqual([]);
    expect(validateContactApproval({ email: "synthetic.person@example.com" })).toEqual([]);
  });

  it("maps non-approval schema failures to contact-invalid", () => {
    const invalidEmail = {
      ...createValidSyntheticContact(),
      email: "not-an-email",
    };
    expectSingleIssue(validateContactApproval(invalidEmail, ["content", "contact"]), {
      code: "contact-invalid",
      severity: "error",
      path: ["content", "contact", "email"],
    });

    const invalidPhone = {
      ...createValidSyntheticContact(),
      phone: { value: "not-a-phone", publicApproved: true },
    };
    expectSingleIssue(validateContactApproval(invalidPhone), {
      code: "contact-invalid",
      severity: "error",
      path: ["phone", "value"],
    });

    const missingEmail = validateContactApproval({}, ["contact"]);
    expect(issueSummary(missingEmail)).toContainEqual({
      code: "contact-invalid",
      severity: "error",
      path: ["contact", "email"],
    });
  });

  it("maps every unapproved optional contact channel to contact-approval", () => {
    const email = "synthetic.person@example.com";
    const cases = [
      {
        contact: { email, phone: { value: "+15551234567", publicApproved: false } },
        expectedPath: ["phone", "publicApproved"],
      },
      {
        contact: { email, location: { value: "Synthetic City", publicApproved: false } },
        expectedPath: ["location", "publicApproved"],
      },
      {
        contact: { email, whatsapp: { value: "+15557654321", publicApproved: false } },
        expectedPath: ["whatsapp", "publicApproved"],
      },
    ];

    for (const { contact, expectedPath } of cases) {
      expectSingleIssue(validateContactApproval(contact, ["content", "contact"]), {
        code: "contact-approval",
        severity: "error",
        path: ["content", "contact", ...expectedPath],
      });
    }
  });

  it("maps a missing publicApproved flag to contact-approval", () => {
    const contact = {
      email: "synthetic.person@example.com",
      phone: { value: "+15551234567" },
    };
    expectSingleIssue(validateContactApproval(contact), {
      code: "contact-approval",
      severity: "error",
      path: ["phone", "publicApproved"],
    });
  });
});

describe("findPlaceholders", () => {
  it("finds slots, entries, and exact About metadata with full fields and paths", () => {
    const content = {
      profile: {
        photo: createImagePlaceholder(),
        resume: createDocumentPlaceholder(),
      },
      video: createVideoPlaceholder(),
      captions: createCaptionPlaceholder(),
      prose: createProsePlaceholder(),
      chronology: createChronologyPlaceholder(),
      experience: [createExperiencePlaceholderEntry()],
      stories: [createStoryPlaceholderEntry()],
      videoResume: createVideoResumePlaceholderEntry(),
      about: { unresolvedAnecdotes: [createPlaceholderMetadata()] },
    };

    expect(findPlaceholders(content)).toEqual([
      {
        path: ["profile", "photo"],
        label: "Synthetic missing image",
        reason: "awaiting-owner-asset",
        shape: "slot",
        intendedKind: "image",
      },
      {
        path: ["profile", "resume"],
        label: "Synthetic missing document",
        reason: "awaiting-owner-content",
        shape: "slot",
        intendedKind: "document",
      },
      {
        path: ["video"],
        label: "Synthetic missing video",
        reason: "awaiting-owner-asset",
        shape: "slot",
        intendedKind: "video",
      },
      {
        path: ["captions"],
        label: "Synthetic missing caption",
        reason: "awaiting-owner-content",
        shape: "slot",
        intendedKind: "caption",
      },
      {
        path: ["prose"],
        label: "Synthetic missing prose",
        reason: "awaiting-owner-content",
        shape: "slot",
        intendedKind: "prose",
      },
      {
        path: ["chronology"],
        label: "Synthetic unconfirmed chronology",
        reason: "awaiting-owner-confirmation",
        shape: "slot",
        intendedKind: "chronology",
      },
      {
        path: ["experience", 0],
        label: "Synthetic experience placeholder",
        reason: "awaiting-owner-content",
        shape: "entry",
      },
      {
        path: ["stories", 0],
        label: "Synthetic story placeholder",
        reason: "awaiting-owner-content",
        shape: "entry",
      },
      {
        path: ["videoResume"],
        label: "Synthetic video resume placeholder",
        reason: "awaiting-owner-approval",
        shape: "entry",
        intendedKind: "video",
      },
      {
        path: ["about", "unresolvedAnecdotes", 0],
        label: "Synthetic unresolved anecdote metadata",
        reason: "awaiting-owner-content",
        shape: "metadata",
      },
    ]);
  });

  it("stops recursion after identifying a placeholder entry", () => {
    expect(findPlaceholders({ experience: [createExperiencePlaceholderEntry()] })).toEqual([
      {
        path: ["experience", 0],
        label: "Synthetic experience placeholder",
        reason: "awaiting-owner-content",
        shape: "entry",
      },
    ]);
  });

  it("supports complete-bundle and independent About root paths for metadata", () => {
    const metadata = createPlaceholderMetadata();
    const expected = [
      {
        path: ["about", "unresolvedAnecdotes", 0],
        label: "Synthetic unresolved anecdote metadata",
        reason: "awaiting-owner-content",
        shape: "metadata",
      },
    ];

    expect(findPlaceholders({ about: { unresolvedAnecdotes: [metadata] } })).toEqual(expected);
    expect(findPlaceholders({ unresolvedAnecdotes: [metadata] }, ["about"])).toEqual(expected);
  });

  it("classifies standalone placeholders outside the exact About metadata path as unclassified", () => {
    const metadata = createPlaceholderMetadata();
    const baseOccurrence = {
      label: "Synthetic unresolved anecdote metadata",
      reason: "awaiting-owner-content",
      shape: "unclassified",
    };

    expect(findPlaceholders(metadata)).toEqual([{ ...baseOccurrence, path: [] }]);
    expect(findPlaceholders({ standalone: metadata })).toEqual([
      { ...baseOccurrence, path: ["standalone"] },
    ]);
    expect(findPlaceholders({ unresolvedAnecdotes: [metadata] })).toEqual([
      { ...baseOccurrence, path: ["unresolvedAnecdotes", 0] },
    ]);

    const bundle = { about: { unresolvedAnecdotes: [metadata] } };
    expect(findPlaceholders(bundle, ["about"])).toEqual([
      { ...baseOccurrence, path: ["about", "about", "unresolvedAnecdotes", 0] },
    ]);
    expect(findPlaceholders(bundle, ["bundle"])).toEqual([
      { ...baseOccurrence, path: ["bundle", "about", "unresolvedAnecdotes", 0] },
    ]);
  });

  it("does not classify placeholder-like objects that fail exact T010 schemas", () => {
    expect(
      findPlaceholders({
        malformedKind: {
          kind: "placeholder",
          intendedKind: "unknown",
          label: "Synthetic malformed kind",
          reason: "awaiting-owner-content",
        },
        malformedReason: {
          kind: "placeholder",
          label: "Synthetic malformed reason",
          reason: "invalid-reason",
        },
      }),
    ).toEqual([]);
  });

  it("is cycle-safe while finding placeholders", () => {
    const cyclic: { nested: unknown[]; self?: unknown } = { nested: [] };
    cyclic.self = cyclic;
    cyclic.nested.push(cyclic, createImagePlaceholder());

    expect(findPlaceholders(cyclic)).toEqual([
      {
        path: ["nested", 1],
        label: "Synthetic missing image",
        reason: "awaiting-owner-asset",
        shape: "slot",
        intendedKind: "image",
      },
    ]);
  });
});

describe("validatePlaceholders", () => {
  const content = {
    profile: {
      photo: createImagePlaceholder(),
      resume: createDocumentPlaceholder(),
    },
    video: createVideoPlaceholder(),
    captions: createCaptionPlaceholder(),
    prose: createProsePlaceholder(),
    chronology: createChronologyPlaceholder(),
    experience: [createExperiencePlaceholderEntry()],
    stories: [createStoryPlaceholderEntry()],
    videoResume: createVideoResumePlaceholderEntry(),
    media: { gallery: [createImagePlaceholder()] },
    unclassified: createPlaceholderMetadata(),
    about: { unresolvedAnecdotes: [createPlaceholderMetadata()] },
  };

  it.each(["local-development", "preview"] as const)(
    "returns no blocking placeholder issues in %s mode",
    (mode) => {
      expect(validatePlaceholders(content, mode)).toEqual([]);
    },
  );

  it("reports only blocking placeholders in production-release mode with full paths", () => {
    const issues = validatePlaceholders(content, "production-release");
    expect(issueSummary(issues)).toEqual([
      { code: "placeholder", severity: "error", path: ["profile", "photo"] },
      { code: "placeholder", severity: "error", path: ["profile", "resume"] },
      { code: "placeholder", severity: "error", path: ["video"] },
      { code: "placeholder", severity: "error", path: ["captions"] },
      { code: "placeholder", severity: "error", path: ["prose"] },
      { code: "placeholder", severity: "error", path: ["experience", 0] },
      { code: "placeholder", severity: "error", path: ["stories", 0] },
      { code: "placeholder", severity: "error", path: ["videoResume"] },
      { code: "placeholder", severity: "error", path: ["media", "gallery", 0] },
      { code: "placeholder", severity: "error", path: ["unclassified"] },
    ]);
    expect(issues.every((issue) => issue.message.includes("placeholder"))).toBe(true);
  });

  it("allows chronology placeholders and exact About metadata in production-release mode", () => {
    const permitted = {
      chronology: createChronologyPlaceholder(),
      about: { unresolvedAnecdotes: [createPlaceholderMetadata()] },
    };
    expect(validatePlaceholders(permitted, "production-release")).toEqual([]);
    expect(
      validatePlaceholders(
        { unresolvedAnecdotes: [createPlaceholderMetadata()] },
        "production-release",
        ["about"],
      ),
    ).toEqual([]);
  });

  it("fails closed when About metadata uses an unexpected root path", () => {
    const bundle = { about: { unresolvedAnecdotes: [createPlaceholderMetadata()] } };
    expectSingleIssue(validatePlaceholders(bundle, "production-release", ["bundle"]), {
      code: "placeholder",
      severity: "error",
      path: ["bundle", "about", "unresolvedAnecdotes", 0],
    });
  });

  it("keeps an omitted optional gallery valid and flags an included gallery placeholder", () => {
    const projectWithoutGallery = {
      media: {
        representative: { kind: "image", assetId: "synthetic-representative" },
      },
    };
    expect(findPlaceholders(projectWithoutGallery)).toEqual([]);
    expect(validatePlaceholders(projectWithoutGallery, "production-release")).toEqual([]);

    const projectWithGalleryPlaceholder = {
      media: {
        representative: { kind: "image", assetId: "synthetic-representative" },
        gallery: [createImagePlaceholder()],
      },
    };
    expectSingleIssue(validatePlaceholders(projectWithGalleryPlaceholder, "production-release"), {
      code: "placeholder",
      severity: "error",
      path: ["media", "gallery", 0],
    });
  });
});

describe("validateSlugCollection", () => {
  it("accepts valid project and story slugs", () => {
    expect(
      validateSlugCollection([{ slug: "synthetic-project" }, { slug: "project-2" }], {
        collection: "projects",
      }),
    ).toEqual([]);
    expect(
      validateSlugCollection([{ slug: "synthetic-story" }, { slug: "story-2" }], {
        collection: "stories",
        rootPath: ["content", "stories"],
      }),
    ).toEqual([]);
  });

  it("validates every candidate with SlugSchema without trimming or normalizing", () => {
    const issues = validateSlugCollection(
      [
        { slug: "valid-slug" },
        { slug: "Uppercase" },
        { slug: " leading-space" },
        { slug: "trailing-space " },
        { slug: "underscore_slug" },
        { slug: "" },
        { slug: "a".repeat(97) },
      ],
      { collection: "projects", rootPath: ["content", "projects"] },
    );

    expect(issueSummary(issues)).toEqual([
      {
        code: "slug-invalid",
        severity: "error",
        path: ["content", "projects", 1, "slug"],
      },
      {
        code: "slug-invalid",
        severity: "error",
        path: ["content", "projects", 2, "slug"],
      },
      {
        code: "slug-invalid",
        severity: "error",
        path: ["content", "projects", 3, "slug"],
      },
      {
        code: "slug-invalid",
        severity: "error",
        path: ["content", "projects", 4, "slug"],
      },
      {
        code: "slug-invalid",
        severity: "error",
        path: ["content", "projects", 5, "slug"],
      },
      {
        code: "slug-invalid",
        severity: "error",
        path: ["content", "projects", 6, "slug"],
      },
    ]);

    expect(
      issueSummary(validateSlugCollection([{ slug: "Bad" }], { collection: "stories" })),
    ).toEqual([
      {
        code: "slug-invalid",
        severity: "error",
        path: ["stories", 0, "slug"],
      },
    ]);
  });

  it("reports deterministic duplicates at later occurrences with the first index", () => {
    const issues = validateSlugCollection(
      [
        { slug: "synthetic-project" },
        { slug: "another-project" },
        { slug: "synthetic-project" },
        { slug: "another-project" },
        { slug: "synthetic-project" },
      ],
      { collection: "projects", rootPath: ["content", "projects"] },
    );

    expect(issueSummary(issues)).toEqual([
      {
        code: "slug-duplicate",
        severity: "error",
        path: ["content", "projects", 2, "slug"],
      },
      {
        code: "slug-duplicate",
        severity: "error",
        path: ["content", "projects", 3, "slug"],
      },
      {
        code: "slug-duplicate",
        severity: "error",
        path: ["content", "projects", 4, "slug"],
      },
    ]);
    expect(issues[0]?.message).toContain("first occurrence is at index 0");
    expect(issues[1]?.message).toContain("first occurrence is at index 1");
    expect(issues[2]?.message).toContain("first occurrence is at index 0");
  });

  it("uses the collection as the default path and separates invalid slugs from duplicates", () => {
    expect(
      issueSummary(
        validateSlugCollection([{ slug: "duplicate" }, { slug: "duplicate" }], {
          collection: "stories",
        }),
      ),
    ).toEqual([
      {
        code: "slug-duplicate",
        severity: "error",
        path: ["stories", 1, "slug"],
      },
    ]);

    const issues = validateSlugCollection(
      [
        { slug: "Bad Slug" },
        { slug: "Bad Slug" },
        { slug: "Uppercase" },
        { slug: "good" },
        { slug: "good " },
        { slug: "good" },
      ],
      { collection: "projects" },
    );

    expect(issueSummary(issues)).toEqual([
      { code: "slug-invalid", severity: "error", path: ["projects", 0, "slug"] },
      { code: "slug-invalid", severity: "error", path: ["projects", 1, "slug"] },
      { code: "slug-invalid", severity: "error", path: ["projects", 2, "slug"] },
      { code: "slug-invalid", severity: "error", path: ["projects", 4, "slug"] },
      { code: "slug-duplicate", severity: "error", path: ["projects", 5, "slug"] },
    ]);
    expect(issues[4]?.message).toContain("first occurrence is at index 3");
  });
});

describe("validateFeaturedProject", () => {
  it("accepts a complete featured project with empty metrics", () => {
    expect(validateFeaturedProject(createFeaturedProject())).toEqual([]);
  });

  it("reports missing required fields as featured-project-invalid with paths", () => {
    const requiredFields = [
      "slug",
      "name",
      "summary",
      "status",
      "ownerApproved",
      "intendedUsers",
      "purpose",
      "technologies",
      "problem",
      "role",
      "contribution",
      "approach",
      "decisionsAndTradeoffs",
      "media",
      "links",
      "challenges",
      "limitations",
      "futurePlans",
      "metrics",
    ] as const;

    for (const field of requiredFields) {
      const missingField: Record<string, unknown> = { ...createFeaturedProject() };
      delete missingField[field];
      const issues = validateFeaturedProject(missingField, ["projects", 0]);
      expect(issueSummary(issues)).toContainEqual({
        code: "featured-project-invalid",
        severity: "error",
        path: ["projects", 0, field],
      });
      expect(
        issues.every(
          (issue) => issue.code === "featured-project-invalid" && issue.severity === "error",
        ),
      ).toBe(true);
    }
  });

  it("rejects invalid technologies, links, and owner approval", () => {
    const base = createFeaturedProject();
    const issues = validateFeaturedProject({
      ...base,
      technologies: ["TypeScript", "  "],
      links: { live: "http://example.com/not-https", repository: "not-a-url" },
      ownerApproved: false,
    });
    const summaries = issueSummary(issues);

    expect(summaries).toContainEqual({
      code: "featured-project-invalid",
      severity: "error",
      path: ["technologies", 1],
    });
    expect(summaries).toContainEqual({
      code: "featured-project-invalid",
      severity: "error",
      path: ["links", "live"],
    });
    expect(summaries).toContainEqual({
      code: "featured-project-invalid",
      severity: "error",
      path: ["links", "repository"],
    });
    expect(summaries).toContainEqual({
      code: "featured-project-invalid",
      severity: "error",
      path: ["ownerApproved"],
    });
    expect(issues.every((issue) => issue.code === "featured-project-invalid")).toBe(true);

    const emptyTechnologies = validateFeaturedProject({ ...base, technologies: [] });
    expect(issueSummary(emptyTechnologies)).toContainEqual({
      code: "featured-project-invalid",
      severity: "error",
      path: ["technologies"],
    });
  });

  it("rejects archive placements as ineligible", () => {
    const archiveProject = {
      placement: "archive",
      slug: "synthetic-archive-project",
      name: "Synthetic Archive Project",
      summary: "Synthetic archive summary.",
      status: "archived",
      technologies: ["TypeScript"],
      links: {},
    };

    expectSingleIssue(validateFeaturedProject(archiveProject, ["projects", 2]), {
      code: "featured-project-ineligible",
      severity: "error",
      path: ["projects", 2, "placement"],
    });
  });

  it("emits a non-blocking warning when live and repository links are both absent", () => {
    const base = createFeaturedProject();
    const issue = expectSingleIssue(
      validateFeaturedProject({ ...base, links: {} }, ["projects", 0]),
      {
        code: "featured-project-links",
        severity: "warning",
        path: ["projects", 0, "links"],
      },
    );
    expect(issue.message).toContain("live");
    expect(issue.message).toContain("repository");

    expect(
      issueSummary(
        validateFeaturedProject({
          ...base,
          links: { package: "https://www.npmjs.com/package/synthetic-package" },
        }),
      ),
    ).toEqual([{ code: "featured-project-links", severity: "warning", path: ["links"] }]);
  });

  it("does not warn when either a live or repository link is present", () => {
    const base = createFeaturedProject();
    expect(
      validateFeaturedProject({
        ...base,
        links: { live: "https://example.com/synthetic-project" },
      }),
    ).toEqual([]);
    expect(
      validateFeaturedProject({
        ...base,
        links: { repository: "https://github.com/example/synthetic-project" },
      }),
    ).toEqual([]);
  });

  it("validates metrics with preserved nested paths and metric issue codes", () => {
    const base = createFeaturedProject();
    const wrongLabelMetric = {
      ...createValidUserReportedNpmMetric(),
      label: "624 weekly npm installs",
    };
    const contradictoryUnitMetric = {
      ...createValidUserReportedNpmMetric(),
      value: "624 users",
    };
    const verifiedNpmMetric = {
      ...createValidUserReportedNpmMetric(),
      label: "verified weekly npm installs",
      provenance: "verified",
      value: "5,000 installs",
    };

    const issues = validateFeaturedProject(
      { ...base, metrics: [wrongLabelMetric, contradictoryUnitMetric, verifiedNpmMetric] },
      ["projects", 0],
    );

    expect(issueSummary(issues)).toEqual([
      {
        code: "metric-npm-label",
        severity: "error",
        path: ["projects", 0, "metrics", 0, "label"],
      },
      {
        code: "metric-npm-unit-contradiction",
        severity: "error",
        path: ["projects", 0, "metrics", 1, "value"],
      },
    ]);
  });

  it("propagates schema-invalid metric paths through featured project validation", () => {
    const base = createFeaturedProject();
    const invalidMetric = {
      ...createValidUserReportedNpmMetric(),
      publicationApproved: false,
    };
    const issues = validateFeaturedProject({ ...base, metrics: [invalidMetric] }, ["projects", 1]);

    expect(issueSummary(issues)).toContainEqual({
      code: "featured-project-invalid",
      severity: "error",
      path: ["projects", 1, "metrics", 0, "publicationApproved"],
    });
  });

  it("does not perform EventHive scanning or placeholder classification", () => {
    const project = {
      ...createFeaturedProject(),
      name: "MyEventHive",
      summary: "EventHive clone summary",
      purpose: {
        kind: "placeholder",
        intendedKind: "prose",
        label: "Synthetic missing purpose",
        reason: "awaiting-owner-content",
      },
      media: {
        representative: createImagePlaceholder(),
        gallery: [createImagePlaceholder()],
      },
    };

    expect(validateFeaturedProject(project)).toEqual([]);
  });
});
