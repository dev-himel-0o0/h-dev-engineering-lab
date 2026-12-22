import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { afterEach, describe, expect, it, vi } from "vitest";
import { validatePlaceholders } from "@/lib/validation";
import {
  ContentValidationError,
  parseContentValidationMode,
  requireValidatedContentForGeneration,
  validateContentModuleSchemas,
  validateContentModules,
  validateInMemoryContent,
} from "@/lib/content-validation";
import type {
  ContentModuleInput,
  ContentValidationIssue,
  ContentValidationResult,
} from "@/lib/content-validation";
import {
  discoverContentModules,
  loadContentWorkspace,
  validateWorkspaceContent,
} from "../../scripts/content-loader";
import { parseValidationCliArguments, runValidationCli } from "../../scripts/validate-content";
import {
  createAbout,
  createContact,
  createEducation,
  createFeaturedProject,
  createMediaAsset,
  createProfile,
  createPublishedStory,
  createPublishedVideoResume,
  createSiteConfig,
  createCompleteProductionModules,
  replaceModuleValue,
} from "../fixtures/content-fixtures";
import { runTestProcess } from "../fixtures/process-fixtures";
import { writeContentModulesToWorkspace } from "../fixtures/workspace-fixtures";

const execFileAsync = promisify(execFile);
let temporaryDirectories: string[] = [];

async function createWorkspace(): Promise<string> {
  const directory = await mkdtemp(path.join(tmpdir(), "t013-content-"));
  temporaryDirectories.push(directory);
  await mkdir(path.join(directory, "src", "content"), { recursive: true });
  return directory;
}

async function writeWorkspaceFile(
  root: string,
  relativePath: string,
  contents: string,
): Promise<void> {
  const destination = path.join(root, relativePath);
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, contents, "utf8");
}

function firstIssue(issues: readonly ContentValidationIssue[]): ContentValidationIssue {
  const issue = issues[0];
  if (issue === undefined) {
    throw new Error("Expected at least one content validation issue.");
  }
  return issue;
}

function expectFailed(
  result: ContentValidationResult,
): asserts result is Extract<ContentValidationResult, { ok: false }> {
  expect(result.ok).toBe(false);
  if (result.ok) {
    throw new Error("Expected content validation to fail.");
  }
}

function malformedModules(entries: readonly unknown[]): readonly ContentModuleInput[] {
  // Runtime-boundary tests intentionally pass malformed values without weakening public types.
  return entries as unknown as readonly ContentModuleInput[];
}

function captureContentValidationError(run: () => unknown): ContentValidationError {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(ContentValidationError);
    if (error instanceof ContentValidationError) {
      return error;
    }
    throw error;
  }

  throw new Error("Expected ContentValidationError.");
}

interface MalformedMetadataCase {
  readonly name: string;
  readonly entry: unknown;
  readonly code: ContentValidationIssue["code"];
  readonly source: string;
  readonly messagePart: string;
}

const malformedMetadataCases: readonly MalformedMetadataCase[] = [
  {
    name: "unknown kind",
    entry: { kind: "mystery", source: "src/content/mystery.ts", value: {} },
    code: "content-module-unknown",
    source: "src/content/mystery.ts",
    messagePart: "Unknown content module kind",
  },
  {
    name: "missing kind",
    entry: { source: "src/content/missing-kind.ts", value: {} },
    code: "content-module-invalid",
    source: "src/content/missing-kind.ts",
    messagePart: "missing a valid kind",
  },
  {
    name: "non-string kind",
    entry: { kind: 7, source: "src/content/numeric-kind.ts", value: {} },
    code: "content-module-invalid",
    source: "src/content/numeric-kind.ts",
    messagePart: "missing a valid kind",
  },
  {
    name: "null entry",
    entry: null,
    code: "content-module-invalid",
    source: "(content module)",
    messagePart: "must be an object",
  },
  {
    name: "non-object entry",
    entry: 42,
    code: "content-module-invalid",
    source: "(content module)",
    messagePart: "must be an object",
  },
  {
    name: "missing source",
    entry: { kind: "site", value: {} },
    code: "content-module-invalid",
    source: "(content module)",
    messagePart: "missing a valid source",
  },
  {
    name: "non-string source",
    entry: { kind: "site", source: 42, value: {} },
    code: "content-module-invalid",
    source: "(content module)",
    messagePart: "missing a valid source",
  },
  {
    name: "empty source",
    entry: { kind: "site", source: "", value: {} },
    code: "content-module-invalid",
    source: "(content module)",
    messagePart: "missing a valid source",
  },
];

afterEach(async () => {
  vi.restoreAllMocks();
  await Promise.all(
    temporaryDirectories.map((directory) => rm(directory, { recursive: true, force: true })),
  );
  temporaryDirectories = [];
});

describe("content module discovery", () => {
  it("discovers known and recursive modules in deterministic path order while ignoring .gitkeep and schema infrastructure", async () => {
    const root = await createWorkspace();
    await writeWorkspaceFile(root, "src/content/schema.ts", "export {};\n");
    await writeWorkspaceFile(root, "src/content/.gitkeep", "");
    await writeWorkspaceFile(root, "src/content/site.ts", "export default {};\n");
    await writeWorkspaceFile(root, "src/content/projects/.gitkeep", "");
    await writeWorkspaceFile(root, "src/content/projects/zeta.ts", "export default {};\n");
    await writeWorkspaceFile(root, "src/content/projects/alpha/nested.ts", "export default {};\n");
    await writeWorkspaceFile(root, "src/content/stories/beta.ts", "export default {};\n");
    await writeWorkspaceFile(root, "src/content/stories/alpha.ts", "export default {};\n");

    const discovery = await discoverContentModules(root);

    expect(discovery.issues).toEqual([]);
    expect(discovery.files.map((file) => [file.source, file.kind])).toEqual([
      ["src/content/projects/alpha/nested.ts", "project"],
      ["src/content/projects/zeta.ts", "project"],
      ["src/content/site.ts", "site"],
      ["src/content/stories/alpha.ts", "story"],
      ["src/content/stories/beta.ts", "story"],
    ]);
  });

  it("fails closed on unknown TypeScript modules and unsupported source-like extensions", async () => {
    const root = await createWorkspace();
    await writeWorkspaceFile(root, "src/content/unknown.ts", "export default {};\n");
    await writeWorkspaceFile(root, "src/content/projects/bad.tsx", "export default {};\n");
    await writeWorkspaceFile(root, "src/content/stories/helper.mjs", "export default {};\n");
    await writeWorkspaceFile(root, "src/content/README.md", "Non-content documentation.\n");

    const discovery = await discoverContentModules(root);

    expect(discovery.files).toEqual([]);
    expect(discovery.issues.map((issue) => [issue.source, issue.code])).toEqual([
      ["src/content/projects/bad.tsx", "content-module-unsupported-file"],
      ["src/content/stories/helper.mjs", "content-module-unsupported-file"],
      ["src/content/unknown.ts", "content-module-unknown"],
    ]);
  });

  it("reports an unavailable content directory", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "t013-empty-"));
    temporaryDirectories.push(root);

    const discovery = await discoverContentModules(root);

    expect(discovery.issues).toHaveLength(1);
    expect(firstIssue(discovery.issues)).toMatchObject({
      code: "content-directory-missing",
      source: "src/content",
    });
  });

  it("rejects a symlinked content file without following it", async () => {
    const root = await createWorkspace();
    const externalFile = path.join(root, "external-site.ts");
    await writeFile(externalFile, "export default {};\n", "utf8");
    await symlink(externalFile, path.join(root, "src", "content", "site.ts"));

    const discovery = await discoverContentModules(root);

    expect(discovery.files).toEqual([]);
    expect(discovery.issues).toHaveLength(1);
    expect(firstIssue(discovery.issues)).toMatchObject({
      code: "content-module-symlink",
      severity: "error",
      source: "src/content/site.ts",
      path: [],
    });
  });

  it("rejects a symlinked content directory without following it", async () => {
    const root = await createWorkspace();
    const externalDirectory = path.join(root, "external-content");
    await mkdir(externalDirectory, { recursive: true });
    await writeFile(path.join(externalDirectory, "project.ts"), "export default {};\n", "utf8");
    await symlink(externalDirectory, path.join(root, "src", "content", "projects"), "dir");

    const discovery = await discoverContentModules(root);

    expect(discovery.files).toEqual([]);
    expect(discovery.issues).toHaveLength(1);
    expect(firstIssue(discovery.issues)).toMatchObject({
      code: "content-module-symlink",
      severity: "error",
      source: "src/content/projects",
      path: [],
    });
  });

  it("rejects a symlinked content root without reading through it", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "t013-root-link-"));
    temporaryDirectories.push(root);
    const externalDirectory = path.join(root, "external-content");
    await mkdir(externalDirectory, { recursive: true });
    await writeFile(path.join(externalDirectory, "site.ts"), "export default {};\n", "utf8");
    await mkdir(path.join(root, "src"), { recursive: true });
    await symlink(externalDirectory, path.join(root, "src", "content"), "dir");

    const discovery = await discoverContentModules(root);

    expect(discovery.files).toEqual([]);
    expect(discovery.issues).toHaveLength(1);
    expect(firstIssue(discovery.issues)).toMatchObject({
      code: "content-module-symlink",
      severity: "error",
      source: "src/content",
      path: [],
    });
  });
});

describe("content module loading", () => {
  it("collects import failures and missing default exports instead of returning a partial success", async () => {
    const root = await createWorkspace();
    await writeWorkspaceFile(root, "src/content/site.ts", "export const notDefault = {};\n");
    await writeWorkspaceFile(root, "src/content/profiles/ignored.txt", "ignored\n");
    await writeWorkspaceFile(root, "src/content/stories/broken.ts", "export default {");
    await writeWorkspaceFile(root, "src/content/projects/valid.ts", "export default {};\n");

    const loaded = await loadContentWorkspace(root);

    expect(loaded.discoveredModuleCount).toBe(3);
    expect(loaded.modules.map((module) => module.source)).toEqual([
      "src/content/projects/valid.ts",
    ]);
    expect(loaded.issues.map((issue) => [issue.source, issue.code])).toEqual([
      ["src/content/site.ts", "content-module-default-export-missing"],
      ["src/content/stories/broken.ts", "content-module-import-failed"],
    ]);
  });

  it("combines discovery/import diagnostics with schema diagnostics without running bundle checks", async () => {
    const root = await createWorkspace();
    await writeWorkspaceFile(
      root,
      "src/content/site.ts",
      `export default ${JSON.stringify({ ...createSiteConfig(), title: "EventHive title" })};\n`,
    );
    await writeWorkspaceFile(
      root,
      "src/content/contact.ts",
      'export default { email: "not-an-email" };\n',
    );
    await writeWorkspaceFile(root, "src/content/projects/broken.ts", "export default {");

    const validation = await validateWorkspaceContent("production-release", root);

    expect(validation.mode).toBe("production-release");
    expect(validation.result.ok).toBe(false);
    if (validation.result.ok) {
      throw new Error("Expected workspace validation to fail.");
    }
    expect(validation.result).not.toHaveProperty("bundle");
    expect(validation.result.issues.map((issue) => [issue.source, issue.code])).toEqual([
      ["src/content/contact.ts", "content-schema-invalid"],
      ["src/content/projects/broken.ts", "content-module-import-failed"],
    ]);
    expect(
      validation.result.issues.some(
        (issue) => issue.code === "eventhive-content" || issue.code.startsWith("production-"),
      ),
    ).toBe(false);
  });

  it("loads authored modules through tsx with @/ aliases and extensionless TypeScript imports", async () => {
    const root = await createWorkspace();
    await writeWorkspaceFile(
      root,
      "src/content-support/base-site.ts",
      `export const baseSite = {
  canonicalUrl: "https://example.com",
  title: "Synthetic base title",
  description: "Synthetic site used for runtime resolution tests.",
  locale: "en",
  socialLinks: [{ platform: "github", label: "GitHub", url: "https://github.com/example" }],
  navigation: [{ label: "Home", href: "/", scope: "primary" }],
  copyright: "Synthetic copyright",
};
`,
    );
    await writeWorkspaceFile(
      root,
      "src/content/site.ts",
      `import { NonEmptyTextSchema } from "@/content/schema";
import { baseSite } from "../content-support/base-site";

const title = NonEmptyTextSchema.parse("Synthetic alias-resolved title");
export default { ...baseSite, title };
`,
    );

    const tsxBinary = path.join(process.cwd(), "node_modules", ".bin", "tsx");
    const probe = `
import { loadContentWorkspace } from "./scripts/content-loader.ts";
void (async () => {
  const result = await loadContentWorkspace(process.env.TEST_CONTENT_ROOT);
  process.stdout.write(JSON.stringify({
    issueCount: result.issues.length,
    moduleCount: result.modules.length,
    kind: result.modules[0]?.kind ?? null,
    title: result.modules[0]?.value?.title ?? null,
  }));
})();
`;
    const { stdout } = await execFileAsync(tsxBinary, ["--eval", probe], {
      cwd: process.cwd(),
      env: { ...process.env, TEST_CONTENT_ROOT: root },
    });

    expect(JSON.parse(stdout)).toEqual({
      issueCount: 0,
      moduleCount: 1,
      kind: "site",
      title: "Synthetic alias-resolved title",
    });
  });
});

describe("complete temporary content workspace", () => {
  it("loads and validates every authored module through the filesystem pipeline", async () => {
    const root = await createWorkspace();
    await writeContentModulesToWorkspace(root);

    const loaded = await loadContentWorkspace(root);
    expect(loaded.issues).toEqual([]);
    expect(loaded.discoveredModuleCount).toBe(15);
    expect(loaded.modules.map((module) => module.source)).toEqual(
      createCompleteProductionModules()
        .map((module) => module.source)
        .sort((left, right) => (left < right ? -1 : left > right ? 1 : 0)),
    );

    const validation = await validateWorkspaceContent("production-release", root);
    expect(validation.mode).toBe("production-release");
    expect(validation.discoveredModuleCount).toBe(15);
    expect(validation.result.ok).toBe(true);
    expect(validation.result.issues).toEqual([]);
    if (!validation.result.ok) {
      throw new Error("Expected complete temporary workspace to validate.");
    }
    expect(validation.result.bundle.projects.map((project) => project.slug)).toEqual([
      "project-one",
      "project-three",
      "project-two",
    ]);
    expect(validation.result.bundle.stories.map((story) => story.slug)).toEqual([
      "story-one",
      "story-two",
    ]);
  });
});

describe("schema validation and validated bundle construction", () => {
  it("accepts every module through its matching T010 schema and preserves collection order", () => {
    const modules = createCompleteProductionModules();

    const preview = validateContentModules(modules, "preview");
    const production = validateContentModules(modules, "production-release");

    expect(preview.ok).toBe(true);
    expect(preview.issues).toEqual([]);
    expect(production.ok).toBe(true);
    expect(production.issues).toEqual([]);
    if (!preview.ok || !production.ok) {
      throw new Error("Expected complete production fixtures to validate.");
    }
    expect(production.bundle.projects.map((project) => project.slug)).toEqual([
      "project-one",
      "project-two",
      "project-three",
    ]);
    expect(production.bundle.stories.map((story) => story.slug)).toEqual([
      "story-one",
      "story-two",
    ]);
    expect(production.bundle.media).toHaveLength(1);
    expect(production.bundle.site?.canonicalUrl).toBe("https://example.com");
  });

  it("validates each module kind against its own schema and never returns a partial bundle", () => {
    const base = createCompleteProductionModules();
    const invalidCases: readonly {
      readonly kind: ContentModuleInput["kind"];
      readonly value: unknown;
    }[] = [
      { kind: "site", value: {} },
      { kind: "media", value: [{}] },
      { kind: "profile", value: {} },
      { kind: "contact", value: {} },
      { kind: "about", value: {} },
      { kind: "skills", value: [] },
      { kind: "education", value: [] },
      { kind: "experience", value: [] },
      { kind: "lab", value: {} },
      { kind: "video", value: {} },
      { kind: "project", value: {} },
      { kind: "story", value: {} },
    ];

    for (const testCase of invalidCases) {
      const result = validateContentModules(
        replaceModuleValue(base, testCase.kind, testCase.value),
        "preview",
      );

      expectFailed(result);
      expect(result).not.toHaveProperty("bundle");
      expect(result.issues.some((issue) => issue.code === "content-schema-invalid")).toBe(true);
    }
  });

  it("validates media manifest entries individually with indexed nested paths", () => {
    const modules = replaceModuleValue(createCompleteProductionModules(), "media", [
      createMediaAsset("first-image"),
      { ...createMediaAsset("second-image"), width: 0 },
    ]);

    const result = validateContentModules(modules, "preview");

    expectFailed(result);
    expect(result.issues).toEqual([
      expect.objectContaining({
        code: "content-schema-invalid",
        source: "src/content/media.ts",
        path: [1, "width"],
      }),
    ]);
  });

  it("rejects sparse media arrays at leading, middle, and trailing positions", () => {
    const leading = new Array<unknown>(1);
    const middle = new Array<unknown>(3);
    middle[0] = createMediaAsset("first-image");
    middle[2] = createMediaAsset("third-image");
    const trailing = new Array<unknown>(2);
    trailing[0] = createMediaAsset("first-image");

    const cases: readonly {
      readonly name: string;
      readonly value: unknown;
      readonly missingIndex: number;
    }[] = [
      { name: "leading", value: leading, missingIndex: 0 },
      { name: "middle", value: middle, missingIndex: 1 },
      { name: "trailing", value: trailing, missingIndex: 1 },
    ];

    for (const testCase of cases) {
      const result = validateContentModules(
        replaceModuleValue(createCompleteProductionModules(), "media", testCase.value),
        "preview",
      );

      expectFailed(result);
      expect(result).not.toHaveProperty("bundle");
      expect(result.issues).toEqual([
        {
          code: "content-module-invalid",
          severity: "error",
          source: "src/content/media.ts",
          path: [testCase.missingIndex],
          message: `Media content module is missing an entry at index ${testCase.missingIndex}.`,
        },
      ]);
    }
  });

  it("still validates present entries alongside sparse media array holes", () => {
    const sparse = new Array<unknown>(3);
    sparse[0] = createMediaAsset("first-image");
    sparse[2] = { ...createMediaAsset("third-image"), width: 0 };

    const result = validateContentModules(
      replaceModuleValue(createCompleteProductionModules(), "media", sparse),
      "preview",
    );

    expectFailed(result);
    expect(result).not.toHaveProperty("bundle");
    expect(result.issues).toEqual([
      expect.objectContaining({
        code: "content-module-invalid",
        source: "src/content/media.ts",
        path: [1],
      }),
      expect.objectContaining({
        code: "content-schema-invalid",
        source: "src/content/media.ts",
        path: [2, "width"],
      }),
    ]);
  });

  it("reports a non-array media module as a module-shape error", () => {
    const result = validateContentModules(
      replaceModuleValue(createCompleteProductionModules(), "media", createMediaAsset()),
      "preview",
    );

    expectFailed(result);
    expect(firstIssue(result.issues)).toMatchObject({
      code: "content-module-invalid",
      source: "src/content/media.ts",
      path: [],
    });
  });

  it("rejects duplicate singleton modules", () => {
    const duplicateSite: ContentModuleInput = {
      kind: "site",
      source: "src/content/duplicate-site.ts",
      value: createSiteConfig(),
    };
    const modules = [...createCompleteProductionModules(), duplicateSite];

    const result = validateContentModules(modules, "preview");

    expectFailed(result);
    expect(result.issues.find((issue) => issue.code === "content-module-duplicate")).toMatchObject({
      source: "src/content/duplicate-site.ts",
      severity: "error",
    });
  });

  it("preserves nested schema paths for project errors", () => {
    const project = {
      ...createFeaturedProject("project-one"),
      media: { representative: { kind: "image", assetId: "Legacy Invalid Id" } },
    };

    const result = validateContentModules(
      replaceModuleValue(
        createCompleteProductionModules(),
        "project",
        project,
        "src/content/projects/project-one.ts",
      ),
      "preview",
    );

    expectFailed(result);
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "content-schema-invalid",
          source: "src/content/projects/project-one.ts",
          path: ["media", "representative", "assetId"],
        }),
      ]),
    );
  });
});

describe("source identity and correspondence", () => {
  it("rejects duplicate project sources even with different slugs and prevents production success", () => {
    const modules = createCompleteProductionModules().map((module) =>
      module.kind === "project" && module.source === "src/content/projects/project-two.ts"
        ? { ...module, source: "src/content/projects/project-one.ts" }
        : module,
    );

    const result = validateInMemoryContent(modules, "production-release");

    expectFailed(result);
    expect(result).not.toHaveProperty("bundle");
    expect(result.issues).toEqual([
      expect.objectContaining({
        code: "content-module-duplicate-source",
        severity: "error",
        source: "src/content/projects/project-one.ts",
        path: [],
        message: expect.stringContaining("unique"),
      }),
    ]);
    expect(result.issues.some((issue) => issue.code.startsWith("production-"))).toBe(false);
  });

  it("rejects duplicate story sources even with different slugs and prevents production success", () => {
    const modules = createCompleteProductionModules().map((module) =>
      module.kind === "story" && module.source === "src/content/stories/story-two.ts"
        ? { ...module, source: "src/content/stories/story-one.ts" }
        : module,
    );

    const result = validateInMemoryContent(modules, "production-release");

    expectFailed(result);
    expect(result).not.toHaveProperty("bundle");
    expect(result.issues).toEqual([
      expect.objectContaining({
        code: "content-module-duplicate-source",
        severity: "error",
        source: "src/content/stories/story-one.ts",
        path: [],
        message: expect.stringContaining("unique"),
      }),
    ]);
    expect(result.issues.some((issue) => issue.code.startsWith("production-"))).toBe(false);
  });

  it("rejects duplicate sources shared across different content kinds", () => {
    const crossKindModule: ContentModuleInput = {
      kind: "project",
      source: "src/content/stories/story-one.ts",
      value: createFeaturedProject("project-four"),
    };
    const result = validateInMemoryContent(
      [...createCompleteProductionModules(), crossKindModule],
      "production-release",
    );

    expectFailed(result);
    expect(result).not.toHaveProperty("bundle");
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "content-module-duplicate-source",
          source: "src/content/stories/story-one.ts",
        }),
        expect.objectContaining({
          code: "content-module-invalid-source",
          source: "src/content/stories/story-one.ts",
        }),
      ]),
    );
    expect(result.issues.some((issue) => issue.code.startsWith("production-"))).toBe(false);
  });

  it("requires exact approved top-level kind/source correspondence", () => {
    const topLevelKinds = [
      "site",
      "media",
      "profile",
      "contact",
      "about",
      "skills",
      "education",
      "experience",
      "lab",
      "video",
    ] as const;

    for (const kind of topLevelKinds) {
      const wrongSource = `src/content/not-${kind}.ts`;
      const modules = createCompleteProductionModules().map((module) =>
        module.kind === kind ? { ...module, source: wrongSource } : module,
      );

      const result = validateContentModules(modules, "production-release");

      expectFailed(result);
      expect(result).not.toHaveProperty("bundle");
      expect(result.issues).toEqual([
        expect.objectContaining({
          code: "content-module-source-mismatch",
          severity: "error",
          source: wrongSource,
          path: [],
          message: expect.stringContaining(`src/content/${kind}.ts`),
        }),
      ]);
    }
  });

  it("rejects project sources outside the projects collection", () => {
    const modules = createCompleteProductionModules().map((module) =>
      module.kind === "project" && module.source === "src/content/projects/project-one.ts"
        ? { ...module, source: "src/content/project-one.ts" }
        : module,
    );

    const result = validateContentModules(modules, "preview");

    expectFailed(result);
    expect(result).not.toHaveProperty("bundle");
    expect(result.issues).toEqual([
      expect.objectContaining({
        code: "content-module-invalid-source",
        source: "src/content/project-one.ts",
      }),
    ]);
  });

  it("rejects story sources outside the stories collection", () => {
    const modules = createCompleteProductionModules().map((module) =>
      module.kind === "story" && module.source === "src/content/stories/story-one.ts"
        ? { ...module, source: "src/content/projects/story-one.ts" }
        : module,
    );

    const result = validateContentModules(modules, "preview");

    expectFailed(result);
    expect(result).not.toHaveProperty("bundle");
    expect(result.issues).toEqual([
      expect.objectContaining({
        code: "content-module-invalid-source",
        source: "src/content/projects/story-one.ts",
      }),
    ]);
  });

  it("rejects traversal, backslash, and absolute source paths", () => {
    const invalidSources = [
      "src/content/projects/../stories/project-one.ts",
      "src/content/projects/./project-one.ts",
      "src/content/projects\\project-one.ts",
      "/src/content/projects/project-one.ts",
      "C:/src/content/projects/project-one.ts",
    ];

    for (const invalidSource of invalidSources) {
      const modules = createCompleteProductionModules().map((module) =>
        module.kind === "project" && module.source === "src/content/projects/project-one.ts"
          ? { ...module, source: invalidSource }
          : module,
      );

      const result = validateContentModules(modules, "preview");

      expectFailed(result);
      expect(result).not.toHaveProperty("bundle");
      expect(result.issues).toEqual([
        expect.objectContaining({
          code: "content-module-invalid-source",
          source: invalidSource,
        }),
      ]);
    }
  });

  it("accepts nested project and story source paths while preserving order", () => {
    const modules: readonly ContentModuleInput[] = [
      ...createCompleteProductionModules(),
      {
        kind: "project",
        source: "src/content/projects/nested/project-four.ts",
        value: createFeaturedProject("project-four"),
      },
      {
        kind: "story",
        source: "src/content/stories/nested/story-three.ts",
        value: createPublishedStory("story-three"),
      },
    ];

    const result = validateInMemoryContent(modules, "production-release");

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error("Expected properly sourced nested collection modules to validate.");
    }
    expect(result.bundle.projects.map((project) => project.slug)).toEqual([
      "project-one",
      "project-two",
      "project-three",
      "project-four",
    ]);
    expect(result.bundle.stories.map((story) => story.slug)).toEqual([
      "story-one",
      "story-two",
      "story-three",
    ]);
  });
});

describe("complete-bundle integrity checks", () => {
  it("detects EventHive globally and maps the nested path to the originating module", () => {
    const project = {
      ...createFeaturedProject("project-one"),
      summary: "A public exhibit case for Event-Hive.",
    };

    const result = validateContentModules(
      replaceModuleValue(
        createCompleteProductionModules(),
        "project",
        project,
        "src/content/projects/project-one.ts",
      ),
      "preview",
    );

    expectFailed(result);
    const issue = result.issues.find((candidate) => candidate.code === "eventhive-content");
    expect(issue).toMatchObject({
      code: "eventhive-content",
      severity: "error",
      source: "src/content/projects/project-one.ts",
      path: ["summary"],
      message: "Excluded EventHive content must not appear in portfolio content.",
    });
  });

  it("maps duplicate slugs to the later offending module", () => {
    const modules = replaceModuleValue(
      createCompleteProductionModules(),
      "project",
      createFeaturedProject("project-one"),
      "src/content/projects/project-three.ts",
    );

    const result = validateContentModules(modules, "preview");

    expectFailed(result);
    expect(result.issues.find((issue) => issue.code === "slug-duplicate")).toMatchObject({
      code: "slug-duplicate",
      severity: "error",
      source: "src/content/projects/project-three.ts",
      path: ["slug"],
    });
  });

  it("runs featured-project metric integrity checks and source mapping", () => {
    const invalidMetric = {
      label: "peak installs",
      value: "120 weekly users",
      source: { kind: "npm", label: "Synthetic npm page" },
      period: {
        label: "Synthetic week",
        chronology: { kind: "period", start: { precision: "year", year: 2026 } },
      },
      provenance: "user-reported",
      publicationApproved: true,
    };
    const project = {
      ...createFeaturedProject("project-one"),
      metrics: [invalidMetric],
    };
    const modules = replaceModuleValue(
      createCompleteProductionModules(),
      "project",
      project,
      "src/content/projects/project-one.ts",
    );

    const result = validateContentModules(modules, "preview");

    expectFailed(result);
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "metric-npm-label",
          source: "src/content/projects/project-one.ts",
          path: ["metrics", 0, "label"],
        }),
        expect.objectContaining({
          code: "metric-npm-unit-contradiction",
          source: "src/content/projects/project-one.ts",
          path: ["metrics", 0, "value"],
        }),
      ]),
    );
  });

  it("keeps featured-project link findings as warnings rather than failures", () => {
    const project = { ...createFeaturedProject("project-one"), links: {} };
    const modules = replaceModuleValue(
      createCompleteProductionModules(),
      "project",
      project,
      "src/content/projects/project-one.ts",
    );

    const result = validateContentModules(modules, "preview");

    expect(result.ok).toBe(true);
    expect(result.issues).toEqual([
      expect.objectContaining({
        code: "featured-project-links",
        severity: "warning",
        source: "src/content/projects/project-one.ts",
        path: ["links"],
      }),
    ]);
  });

  it("rejects unapproved contact fields at the contact module", () => {
    const contact = {
      ...createContact(),
      phone: { value: "+15551234567", publicApproved: false },
    };
    const modules = replaceModuleValue(createCompleteProductionModules(), "contact", contact);

    const result = validateContentModules(modules, "preview");

    expectFailed(result);
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "content-schema-invalid",
          source: "src/content/contact.ts",
          path: ["phone", "publicApproved"],
        }),
      ]),
    );
  });
});

describe("placeholder validation", () => {
  it("uses one bundle-level placeholder pass for complete content", () => {
    const profile = {
      ...createProfile(),
      photo: {
        kind: "placeholder",
        intendedKind: "image",
        label: "Synthetic missing portrait",
        reason: "awaiting-owner-asset",
      },
    };
    const modules = replaceModuleValue(createCompleteProductionModules(), "profile", profile);

    const preview = validateContentModules(modules, "preview");
    const production = validateContentModules(modules, "production-release");

    expect(preview.ok).toBe(true);
    expectFailed(production);
    const placeholderIssues = production.issues.filter((issue) => issue.code === "placeholder");
    expect(placeholderIssues).toHaveLength(1);
    expect(placeholderIssues[0]).toMatchObject({
      source: "src/content/profile.ts",
      path: ["photo"],
    });
  });

  it("retains permitted chronology placeholders and About unresolved-anecdote metadata in production", () => {
    const education = createEducation().map((entry) => ({
      ...entry,
      chronology: {
        kind: "placeholder",
        intendedKind: "chronology",
        label: "Synthetic chronology",
        reason: "awaiting-owner-confirmation",
      },
    }));
    const about = {
      ...createAbout(),
      unresolvedAnecdotes: [
        {
          kind: "placeholder",
          label: "Synthetic anecdote",
          reason: "awaiting-owner-content",
        },
      ],
    };
    const withEducation = replaceModuleValue(
      createCompleteProductionModules(),
      "education",
      education,
    );
    const modules = replaceModuleValue(withEducation, "about", about);

    const result = validateContentModules(modules, "production-release");

    expect(result.ok).toBe(true);
    expect(result.issues).toEqual([]);
  });

  it("supports the About root path when About is checked independently", () => {
    const about = {
      ...createAbout(),
      unresolvedAnecdotes: [
        {
          kind: "placeholder",
          label: "Synthetic anecdote",
          reason: "awaiting-owner-content",
        },
      ],
    };

    expect(validatePlaceholders({ about }, "production-release", [])).toEqual([]);
    expect(validatePlaceholders(about, "production-release", ["about"])).toEqual([]);
  });

  it("suppresses a redundant unpublished-video issue when T011 already reports the placeholder video", () => {
    const placeholderVideo = {
      state: "placeholder",
      intendedKind: "video",
      placeholder: {
        kind: "placeholder",
        label: "Synthetic video résumé",
        reason: "awaiting-owner-asset",
      },
    };
    const modules = replaceModuleValue(
      createCompleteProductionModules(),
      "video",
      placeholderVideo,
    );

    const result = validateContentModules(modules, "production-release");

    expectFailed(result);
    expect(result.issues.map((issue) => issue.code)).toEqual(["placeholder"]);
    expect(firstIssue(result.issues)).toMatchObject({
      source: "src/content/video.ts",
      severity: "error",
    });
  });
});

describe("production-release completeness", () => {
  it("requires every approved top-level content module", () => {
    const complete = createCompleteProductionModules();

    for (const source of [
      "src/content/site.ts",
      "src/content/media.ts",
      "src/content/profile.ts",
      "src/content/contact.ts",
      "src/content/about.ts",
      "src/content/skills.ts",
      "src/content/education.ts",
      "src/content/experience.ts",
      "src/content/lab.ts",
      "src/content/video.ts",
    ]) {
      const result = validateContentModules(
        complete.filter((module) => module.source !== source),
        "production-release",
      );

      expectFailed(result);
      expect(
        result.issues.find(
          (issue) => issue.code === "production-required-module-missing" && issue.source === source,
        ),
      ).toBeDefined();
    }
  });

  it("requires at least three eligible featured projects", () => {
    const modules = createCompleteProductionModules().filter(
      (module) => module.source !== "src/content/projects/project-three.ts",
    );

    const preview = validateContentModules(modules, "preview");
    const production = validateContentModules(modules, "production-release");

    expect(preview.ok).toBe(true);
    expectFailed(production);
    expect(production.issues).toEqual([
      expect.objectContaining({
        code: "production-featured-project-count",
        source: "(content bundle)",
        path: ["projects"],
      }),
    ]);
  });

  it("requires at least two eligible published stories and keeps placeholder plus count failures distinct", () => {
    const complete = createCompleteProductionModules();
    const placeholderStory = {
      state: "placeholder",
      slug: "story-two",
      title: "Synthetic story two",
      summary: "Synthetic story summary.",
      placeholder: {
        kind: "placeholder",
        label: "Synthetic story placeholder",
        reason: "awaiting-owner-content",
      },
    };
    const modules = replaceModuleValue(
      complete,
      "story",
      placeholderStory,
      "src/content/stories/story-two.ts",
    );

    const result = validateContentModules(modules, "production-release");

    expectFailed(result);
    expect(result.issues.map((issue) => issue.code).sort()).toEqual([
      "placeholder",
      "production-published-story-count",
    ]);
  });

  it("uses the existing T010 duration limit for published video résumés", () => {
    const modules = replaceModuleValue(
      createCompleteProductionModules(),
      "video",
      createPublishedVideoResume(121),
    );

    const preview = validateContentModules(modules, "preview");
    const production = validateContentModules(modules, "production-release");

    expectFailed(preview);
    expectFailed(production);
    expect(
      production.issues.find(
        (issue) =>
          issue.code === "content-schema-invalid" && issue.source === "src/content/video.ts",
      ),
    ).toMatchObject({ path: ["durationSeconds"] });
    expect(production.issues.some((issue) => issue.code === "production-video-unpublished")).toBe(
      false,
    );
  });

  it("fails closed in an empty content repository only for production-release", () => {
    expect(validateContentModules([], "local-development").ok).toBe(true);
    expect(validateContentModules([], "preview").ok).toBe(true);
    const production = validateContentModules([], "production-release");
    expectFailed(production);
    expect(
      production.issues.some((issue) => issue.code === "production-featured-project-count"),
    ).toBe(true);
    expect(
      production.issues.some((issue) => issue.code === "production-published-story-count"),
    ).toBe(true);
  });
});

describe("validation API and runtime brand", () => {
  it("rejects unknown modes without a default", () => {
    expect(() => parseContentValidationMode(undefined)).toThrow();
    expect(() => parseContentValidationMode("")).toThrow();
    expect(() => parseContentValidationMode("staging")).toThrow();
    expect(parseContentValidationMode("local-development")).toBe("local-development");
    expect(parseContentValidationMode("preview")).toBe("preview");
    expect(parseContentValidationMode("production-release")).toBe("production-release");
  });

  it("returns a runtime-branded bundle only on success", () => {
    const success = validateInMemoryContent(
      createCompleteProductionModules(),
      "production-release",
    );
    expect(success.ok).toBe(true);
    if (!success.ok) {
      throw new Error("Expected valid production content.");
    }
    const symbols = Object.getOwnPropertySymbols(success.bundle);
    expect(symbols.map((symbol) => symbol.description)).toEqual(["validated-content"]);

    const failure = validateInMemoryContent([], "production-release");
    expect(failure.ok).toBe(false);
    expect(failure).not.toHaveProperty("bundle");

    const placeholderVideo = {
      state: "placeholder",
      intendedKind: "video",
      placeholder: {
        kind: "placeholder",
        label: "Synthetic video résumé",
        reason: "awaiting-owner-asset",
      },
    };
    const integrityFailure = validateInMemoryContent(
      replaceModuleValue(createCompleteProductionModules(), "video", placeholderVideo),
      "production-release",
    );
    expectFailed(integrityFailure);
    expect(integrityFailure).not.toHaveProperty("bundle");
  });

  it("throws ContentValidationError from the generation gate and revalidates current values on every call", () => {
    const modules = [...createCompleteProductionModules()];

    expect(
      requireValidatedContentForGeneration(modules, "production-release").projects,
    ).toHaveLength(3);

    const invalidModules = replaceModuleValue(modules, "video", createPublishedVideoResume(121));
    expect(() =>
      requireValidatedContentForGeneration(invalidModules, "production-release"),
    ).toThrow(ContentValidationError);

    expect(
      requireValidatedContentForGeneration(modules, "production-release").projects,
    ).toHaveLength(3);
  });
});

describe("malformed runtime module metadata", () => {
  it("rejects malformed entries before source or schema processing in every mode", () => {
    for (const testCase of malformedMetadataCases) {
      for (const mode of ["local-development", "preview", "production-release"] as const) {
        const result = validateContentModules(
          malformedModules([...createCompleteProductionModules(), testCase.entry]),
          mode,
        );

        expectFailed(result);
        expect(result).not.toHaveProperty("bundle");
        expect(result.issues).toHaveLength(1);
        expect(firstIssue(result.issues)).toMatchObject({
          code: testCase.code,
          severity: "error",
          source: testCase.source,
          path: [],
        });
        expect(firstIssue(result.issues).message).toContain(testCase.messagePart);
        expect(result.issues.some((issue) => issue.code.startsWith("production-"))).toBe(false);
      }
    }
  });

  it("returns structured schema diagnostics for unknown runtime kinds", () => {
    const issues = validateContentModuleSchemas(
      malformedModules([{ kind: "mystery", source: "src/content/mystery.ts", value: {} }]),
    );

    expect(issues).toHaveLength(1);
    expect(firstIssue(issues)).toMatchObject({
      code: "content-module-unknown",
      severity: "error",
      source: "src/content/mystery.ts",
      path: [],
    });
  });

  it("preserves candidate ordering and uses deterministic labels for missing metadata", () => {
    const result = validateContentModules(
      malformedModules([
        { kind: "mystery", source: "src/content/first.ts", value: {} },
        null,
        { kind: "site", source: 42, value: {} },
        { kind: 9 },
      ]),
      "preview",
    );

    expectFailed(result);
    expect(result).not.toHaveProperty("bundle");
    expect(result.issues.map((issue) => [issue.code, issue.source])).toEqual([
      ["content-module-unknown", "src/content/first.ts"],
      ["content-module-invalid", "(content module)"],
      ["content-module-invalid", "(content module)"],
      ["content-module-invalid", "(content module)"],
      ["content-module-invalid", "(content module)"],
    ]);
    expect(result.issues[3]?.message).toContain("missing a valid kind");
    expect(result.issues[4]?.message).toContain("missing a valid source");
  });

  it("throws ContentValidationError rather than TypeError from the generation gate", () => {
    for (const testCase of malformedMetadataCases) {
      const error = captureContentValidationError(() =>
        requireValidatedContentForGeneration(
          malformedModules([testCase.entry]),
          "production-release",
        ),
      );

      expect(error.issues).toHaveLength(1);
      expect(firstIssue(error.issues)).toMatchObject({
        code: testCase.code,
        severity: "error",
        source: testCase.source,
        path: [],
      });
      expect(firstIssue(error.issues).message).toContain(testCase.messagePart);
    }
  });
});

describe("validation CLI arguments and exit behavior", () => {
  it("accepts only one valid --mode argument", () => {
    for (const mode of ["local-development", "preview", "production-release"]) {
      expect(parseValidationCliArguments(["--mode", mode])).toEqual({ ok: true, mode });
    }

    for (const argv of [
      [],
      ["--mode"],
      ["--mode", "staging"],
      ["--mode", "preview", "--mode", "preview"],
      ["--mode", "preview", "extra"],
      ["--unknown", "preview"],
    ]) {
      expect(parseValidationCliArguments(argv).ok).toBe(false);
    }
  });

  it("returns documented exit codes for invalid arguments and workspace outcomes", async () => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const root = await createWorkspace();

    expect(await runValidationCli([], root)).toBe(2);
    expect(await runValidationCli(["--mode", "staging"], root)).toBe(2);
    expect(await runValidationCli(["--mode", "local-development"], root)).toBe(0);
    expect(await runValidationCli(["--mode", "preview"], root)).toBe(0);
    expect(await runValidationCli(["--mode", "production-release"], root)).toBe(1);
  });
});

describe("content validation CLI subprocesses", () => {
  const projectRoot = process.cwd();
  const tsxBinary = path.join(projectRoot, "node_modules", ".bin", "tsx");
  const tsconfigPath = path.join(projectRoot, "tsconfig.json");
  const validatorScript = path.join(projectRoot, "scripts", "validate-content.ts");

  function runValidationCliProcess(argv: readonly string[], workspaceRoot: string) {
    return runTestProcess(tsxBinary, ["--tsconfig", tsconfigPath, validatorScript, ...argv], {
      cwd: workspaceRoot,
    });
  }

  it("returns documented exit codes from actual CLI processes", async () => {
    const root = await createWorkspace();

    const missingMode = await runValidationCliProcess([], root);
    expect(missingMode.code).toBe(2);
    expect(missingMode.signal).toBeNull();
    expect(missingMode.stderr).toContain("Exactly one --mode <mode> argument is required.");
    expect(missingMode.stderr).toContain("Usage: tsx scripts/validate-content.ts");

    const unsupportedMode = await runValidationCliProcess(["--mode", "staging"], root);
    expect(unsupportedMode.code).toBe(2);
    expect(unsupportedMode.stderr).toContain("Unsupported content validation mode");

    const local = await runValidationCliProcess(["--mode", "local-development"], root);
    expect(local.code).toBe(0);
    expect(local.stdout).toContain("Content validation mode: local-development");
    expect(local.stdout).toContain("Discovered content modules: 0");
    expect(local.stdout).toContain("Content validation passed with no issues.");

    const preview = await runValidationCliProcess(["--mode", "preview"], root);
    expect(preview.code).toBe(0);
    expect(preview.stdout).toContain("Content validation mode: preview");

    const production = await runValidationCliProcess(["--mode", "production-release"], root);
    expect(production.code).toBe(1);
    expect(production.stdout).toContain("Content validation mode: production-release");
    expect(production.stdout).toContain("[production-required-module-missing]");
  });

  it("validates a complete temporary workspace through the actual CLI process", async () => {
    const root = await createWorkspace();
    await writeContentModulesToWorkspace(root);

    const result = await runValidationCliProcess(["--mode", "production-release"], root);

    expect(result.code).toBe(0);
    expect(result.signal).toBeNull();
    expect(result.stdout).toContain("Content validation mode: production-release");
    expect(result.stdout).toContain("Discovered content modules: 15");
    expect(result.stdout).toContain("Content validation passed with no issues.");
  });
});
