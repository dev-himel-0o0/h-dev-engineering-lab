import { lstat, readdir } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  TOP_LEVEL_CONTENT_MODULES,
  validateContentModules,
  validateContentModuleSchemas,
} from "@/lib/content-validation";
import type {
  ContentModuleInput,
  ContentModuleKind,
  ContentValidationIssue,
  ContentValidationResult,
  TopLevelContentKind,
} from "@/lib/content-validation";
import type { ValidationMode } from "@/content/schema";

export interface DiscoveredContentFile {
  readonly kind: ContentModuleKind;
  readonly absolutePath: string;
  readonly source: string;
}

export interface ContentDiscoveryResult {
  readonly files: readonly DiscoveredContentFile[];
  readonly issues: readonly ContentValidationIssue[];
}

export interface LoadedContentWorkspace {
  readonly modules: readonly ContentModuleInput[];
  readonly issues: readonly ContentValidationIssue[];
  readonly discoveredModuleCount: number;
}

export interface WorkspaceValidationResult {
  readonly mode: ValidationMode;
  readonly discoveredModuleCount: number;
  readonly result: ContentValidationResult;
}

const SOURCE_LIKE_EXTENSIONS = new Set([
  ".ts",
  ".tsx",
  ".mts",
  ".cts",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
]);

const topLevelBySource = new Map<string, TopLevelContentKind>(
  TOP_LEVEL_CONTENT_MODULES.map((module) => [module.source, module.kind]),
);

function toPosixPath(filePath: string): string {
  return filePath.split(path.sep).join("/");
}

function comparePaths(left: string, right: string): number {
  if (left < right) {
    return -1;
  }
  if (left > right) {
    return 1;
  }
  return 0;
}

function loaderIssue(
  code: ContentValidationIssue["code"],
  source: string,
  message: string,
): ContentValidationIssue {
  return {
    code,
    severity: "error",
    source,
    path: [],
    message,
  };
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}

function isErrnoException(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error;
}

function compareIssuePaths(
  left: readonly (string | number)[],
  right: readonly (string | number)[],
): number {
  const longestLength = Math.max(left.length, right.length);

  for (let index = 0; index < longestLength; index += 1) {
    const leftSegment = left[index];
    const rightSegment = right[index];

    if (leftSegment === undefined && rightSegment === undefined) {
      return 0;
    }
    if (leftSegment === undefined) {
      return -1;
    }
    if (rightSegment === undefined) {
      return 1;
    }
    if (typeof leftSegment === "number" && typeof rightSegment === "number") {
      if (leftSegment !== rightSegment) {
        return leftSegment - rightSegment;
      }
      continue;
    }
    if (typeof leftSegment === "number") {
      return -1;
    }
    if (typeof rightSegment === "number") {
      return 1;
    }

    const comparison = comparePaths(leftSegment, rightSegment);
    if (comparison !== 0) {
      return comparison;
    }
  }

  return 0;
}

function compareIssues(left: ContentValidationIssue, right: ContentValidationIssue): number {
  return (
    comparePaths(left.source, right.source) ||
    compareIssuePaths(left.path, right.path) ||
    comparePaths(left.severity, right.severity) ||
    comparePaths(left.code, right.code) ||
    comparePaths(left.message, right.message)
  );
}

function sortIssues(issues: readonly ContentValidationIssue[]): readonly ContentValidationIssue[] {
  return [...issues].sort(compareIssues);
}

export async function discoverContentModules(
  rootDir: string = process.cwd(),
): Promise<ContentDiscoveryResult> {
  const contentDir = path.join(rootDir, "src", "content");
  const files: DiscoveredContentFile[] = [];
  const issues: ContentValidationIssue[] = [];

  async function walk(
    absoluteDirectory: string,
    relativeDirectory: string,
    isContentRoot: boolean,
  ): Promise<void> {
    let entries;
    try {
      entries = await readdir(absoluteDirectory, { withFileTypes: true });
    } catch (error) {
      const source = toPosixPath(relativeDirectory) || "src/content";
      if (isContentRoot && isErrnoException(error) && error.code === "ENOENT") {
        issues.push(
          loaderIssue(
            "content-directory-missing",
            source,
            `Content directory ${source} is missing.`,
          ),
        );
      } else {
        issues.push(
          loaderIssue(
            "content-module-unreadable",
            source,
            `Unable to read the content directory: ${errorMessage(error)}`,
          ),
        );
      }
      return;
    }

    entries.sort((left, right) => comparePaths(left.name, right.name));

    for (const entry of entries) {
      const absolutePath = path.join(absoluteDirectory, entry.name);
      const relativePath = path.join(relativeDirectory, entry.name);
      const source = toPosixPath(relativePath);

      if (entry.isSymbolicLink()) {
        issues.push(
          loaderIssue(
            "content-module-symlink",
            source,
            `Symbolic links are not allowed in src/content: ${source}.`,
          ),
        );
        continue;
      }

      if (entry.isDirectory()) {
        await walk(absolutePath, relativePath, false);
        continue;
      }

      if (!entry.isFile()) {
        continue;
      }

      if (entry.name === ".gitkeep" || source === "src/content/schema.ts") {
        continue;
      }

      const extension = path.posix.extname(source).toLowerCase();

      if (!SOURCE_LIKE_EXTENSIONS.has(extension)) {
        continue;
      }

      if (extension !== ".ts") {
        issues.push(
          loaderIssue(
            "content-module-unsupported-file",
            source,
            `Unsupported content source file ${source}. Authored content modules must use .ts.`,
          ),
        );
        continue;
      }

      if (source.startsWith("src/content/projects/")) {
        files.push({ kind: "project", absolutePath, source });
        continue;
      }

      if (source.startsWith("src/content/stories/")) {
        files.push({ kind: "story", absolutePath, source });
        continue;
      }

      if (path.posix.dirname(source) === "src/content") {
        const topLevelKind = topLevelBySource.get(source);
        if (topLevelKind !== undefined) {
          files.push({ kind: topLevelKind, absolutePath, source });
          continue;
        }
      }

      issues.push(
        loaderIssue(
          "content-module-unknown",
          source,
          `Unknown content module ${source}. Add it to the documented content-module contract or remove it from src/content.`,
        ),
      );
    }
  }

  let rootStats;
  try {
    rootStats = await lstat(contentDir);
  } catch (error) {
    if (isErrnoException(error) && error.code === "ENOENT") {
      issues.push(
        loaderIssue(
          "content-directory-missing",
          "src/content",
          "Content directory src/content is missing.",
        ),
      );
    } else {
      issues.push(
        loaderIssue(
          "content-module-unreadable",
          "src/content",
          `Unable to read the content directory: ${errorMessage(error)}`,
        ),
      );
    }
    return { files, issues };
  }

  if (rootStats.isSymbolicLink()) {
    issues.push(
      loaderIssue(
        "content-module-symlink",
        "src/content",
        "Symbolic links are not allowed in src/content: src/content.",
      ),
    );
    return { files, issues };
  }

  await walk(contentDir, "src/content", true);

  files.sort((left, right) => comparePaths(left.source, right.source));

  return { files, issues };
}

export async function loadContentWorkspace(
  rootDir: string = process.cwd(),
): Promise<LoadedContentWorkspace> {
  const discovery = await discoverContentModules(rootDir);
  const modules: ContentModuleInput[] = [];
  const issues: ContentValidationIssue[] = [...discovery.issues];

  for (const file of discovery.files) {
    try {
      const loaded: object = await import(pathToFileURL(file.absolutePath).href);

      if (!Reflect.has(loaded, "default")) {
        issues.push(
          loaderIssue(
            "content-module-default-export-missing",
            file.source,
            `Content module ${file.source} must default-export its authored content value.`,
          ),
        );
        continue;
      }

      const value: unknown = Reflect.get(loaded, "default");
      if (value === undefined) {
        issues.push(
          loaderIssue(
            "content-module-default-export-missing",
            file.source,
            `Content module ${file.source} has an undefined default export.`,
          ),
        );
        continue;
      }

      modules.push({ kind: file.kind, source: file.source, value });
    } catch (error) {
      issues.push(
        loaderIssue(
          "content-module-import-failed",
          file.source,
          `Unable to import content module ${file.source}: ${errorMessage(error)}`,
        ),
      );
    }
  }

  return {
    modules,
    issues,
    discoveredModuleCount: discovery.files.length,
  };
}

export async function validateWorkspaceContent(
  mode: ValidationMode,
  rootDir: string = process.cwd(),
): Promise<WorkspaceValidationResult> {
  const loaded = await loadContentWorkspace(rootDir);

  if (loaded.issues.length > 0) {
    const schemaIssues = validateContentModuleSchemas(loaded.modules);
    const issues = sortIssues([...loaded.issues, ...schemaIssues]);

    return {
      mode,
      discoveredModuleCount: loaded.discoveredModuleCount,
      result: { ok: false, issues },
    };
  }

  return {
    mode,
    discoveredModuleCount: loaded.discoveredModuleCount,
    result: validateContentModules(loaded.modules, mode),
  };
}
