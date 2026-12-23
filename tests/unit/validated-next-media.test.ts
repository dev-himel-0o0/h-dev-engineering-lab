import { lstat, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { ImageAsset, ValidationMode } from "@/content/schema";
import { validateContentModules } from "@/lib/content-validation";
import { runBuild } from "../../scripts/build";
import { runDev } from "../../scripts/dev";
import type { ProcessOutcome, ProcessRunner } from "../../scripts/process-runner";
import { runValidatedNext } from "../../scripts/validated-next";
import type { ResponsiveImageGenerator, WorkspaceValidator } from "../../scripts/validated-next";
import { createCompleteProductionModules, createMediaAsset } from "../fixtures/content-fixtures";
import {
  createTemporaryWorkspace,
  removeTemporaryWorkspaces,
  writeContentModulesToWorkspace,
  writeWorkspaceFile,
} from "../fixtures/workspace-fixtures";

interface RecordedRun {
  readonly command: string;
  readonly args: readonly string[];
  readonly cwd: string | undefined;
}

function createValidator(
  outcome: "success" | "failure",
  events: string[] = [],
): WorkspaceValidator {
  return async (mode: ValidationMode) => {
    events.push(`validate:${mode}`);
    const modules =
      outcome === "success" && mode === "production-release"
        ? createCompleteProductionModules()
        : outcome === "success"
          ? createCompleteProductionModules()
          : [];
    const result = validateContentModules(
      modules,
      outcome === "success" ? mode : "production-release",
    );
    return {
      mode,
      discoveredModuleCount: modules.length,
      result,
    };
  };
}

function createRunner(
  events: string[] = [],
  runs: RecordedRun[] = [],
  outcome: ProcessOutcome = { type: "exit", code: 0 },
): ProcessRunner {
  return {
    async run(command, args, options) {
      events.push("next");
      runs.push({ command, args, cwd: options.cwd });
      return outcome;
    },
  };
}

let temporaryDirectories: string[] = [];

async function createTrackedWorkspace(): Promise<string> {
  const root = await createTemporaryWorkspace("t016-validated-next-");
  temporaryDirectories.push(root);
  return root;
}

async function createEmptyMediaWorkspace(): Promise<string> {
  const root = await createTrackedWorkspace();
  await writeContentModulesToWorkspace(root);
  await writeWorkspaceFile(root, "src/content/media.ts", "export default [];\n");
  return root;
}

async function createStaleGeneratedDirectory(root: string): Promise<string> {
  const generatedDirectory = path.join(root, "public", "media", "images", "generated");
  await mkdir(generatedDirectory, { recursive: true });
  await writeFile(path.join(generatedDirectory, "stale.png"), "stale", "utf8");
  return generatedDirectory;
}

async function createPng(width: number, height: number): Promise<Buffer> {
  return sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 40, g: 80, b: 120 },
    },
  })
    .png()
    .toBuffer();
}

async function writeWorkspaceImage(root: string, publicPath: string, bytes: Buffer): Promise<void> {
  const destination = path.join(root, "public", ...publicPath.slice(1).split("/"));
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, bytes);
}

function createPngImageAsset(
  id: string,
  publicPath: string,
  width: number,
  height: number,
): ImageAsset {
  return {
    id,
    kind: "image",
    path: publicPath,
    mimeType: "image/png",
    width,
    height,
    alt: { decorative: false, alt: "Synthetic validated Next image" },
    source: { kind: "owner-supplied" },
  };
}

afterEach(async () => {
  await removeTemporaryWorkspaces(temporaryDirectories);
  temporaryDirectories = [];
});

describe("validated Next responsive image integration", () => {
  it("does not invoke image generation or start Next when content validation fails", async () => {
    const events: string[] = [];
    const generateImages = vi.fn<ResponsiveImageGenerator>(async () => {
      events.push("generate");
      return { imageCount: 0, derivativeCount: 0 };
    });
    const logs: string[] = [];

    const outcome = await runValidatedNext({
      nextArgs: ["build"],
      mode: "preview",
      validate: createValidator("failure", events),
      generateImages,
      runner: createRunner(events),
      env: {},
      cwd: "/workspace",
      log: (line) => logs.push(line),
    });

    expect(outcome).toEqual({ type: "exit", code: 1 });
    expect(events).toEqual(["validate:preview"]);
    expect(generateImages).not.toHaveBeenCalled();
    expect(logs).toContain("Next.js was not started because content validation failed.");
  });

  it("generates images after validation and before starting Next with the same workspace root", async () => {
    const events: string[] = [];
    const runs: RecordedRun[] = [];
    const rootDirs: string[] = [];
    const generateImages = vi.fn<ResponsiveImageGenerator>(async ({ rootDir }) => {
      events.push(`generate:${rootDir}`);
      rootDirs.push(rootDir);
      return { imageCount: 2, derivativeCount: 6 };
    });
    const logs: string[] = [];

    const outcome = await runValidatedNext({
      nextArgs: ["build"],
      mode: "preview",
      validate: createValidator("success", events),
      generateImages,
      runner: createRunner(events, runs),
      env: { CUSTOM_FLAG: "preserved" },
      cwd: "/workspace",
      log: (line) => logs.push(line),
    });

    expect(outcome).toEqual({ type: "exit", code: 0 });
    expect(events).toEqual(["validate:preview", "generate:/workspace", "next"]);
    expect(rootDirs).toEqual(["/workspace"]);
    expect(generateImages).toHaveBeenCalledTimes(1);
    expect(runs).toEqual([
      {
        command: path.join("/workspace", "node_modules", ".bin", "next"),
        args: ["build"],
        cwd: "/workspace",
      },
    ]);
    expect(logs).toContain("Responsive images generated: 2 image(s), 6 derivative(s).");
    expect(logs.some((line) => line.includes("Starting Next.js"))).toBe(true);
  });

  it("returns non-zero and does not start Next when image generation fails", async () => {
    const events: string[] = [];
    const runs: RecordedRun[] = [];
    const generateImages = vi.fn<ResponsiveImageGenerator>(async () => {
      events.push("generate");
      throw new Error("derivative encoding failed");
    });
    const logs: string[] = [];

    const outcome = await runValidatedNext({
      nextArgs: ["build"],
      mode: "preview",
      validate: createValidator("success", events),
      generateImages,
      runner: createRunner(events, runs),
      env: {},
      cwd: "/workspace",
      log: (line) => logs.push(line),
    });

    expect(outcome).toEqual({ type: "exit", code: 1 });
    expect(events).toEqual(["validate:preview", "generate"]);
    expect(runs).toEqual([]);
    expect(logs).toContain("Responsive image generation failed: derivative encoding failed");
    expect(logs).toContain("Next.js was not started because responsive image generation failed.");
  });

  it("runs generation before Next for both build and development entry points", async () => {
    const entryPoints = [
      {
        name: "build",
        run: async (
          root: string,
          runner: ProcessRunner,
          log: (line: string) => void,
        ): Promise<ProcessOutcome> =>
          runBuild({
            argv: ["--mode", "preview"],
            env: {},
            cwd: root,
            runner,
            log,
          }),
      },
      {
        name: "dev",
        run: async (
          root: string,
          runner: ProcessRunner,
          log: (line: string) => void,
        ): Promise<ProcessOutcome> =>
          runDev({
            argv: [],
            env: {},
            cwd: root,
            runner,
            log,
          }),
      },
    ] as const;

    for (const entryPoint of entryPoints) {
      const root = await createEmptyMediaWorkspace();
      const generatedDirectory = await createStaleGeneratedDirectory(root);
      const events: string[] = [];
      const runs: RecordedRun[] = [];
      const logs: string[] = [];
      const runner: ProcessRunner = {
        async run(command, args, options) {
          events.push("next");
          runs.push({ command, args, cwd: options.cwd });
          await expect(lstat(generatedDirectory)).rejects.toMatchObject({ code: "ENOENT" });
          return { type: "exit", code: 0 };
        },
      };

      const outcome = await entryPoint.run(root, runner, (line) => logs.push(line));

      expect(outcome).toEqual({ type: "exit", code: 0 });
      expect(events).toEqual(["next"]);
      expect(runs).toHaveLength(1);
      expect(runs[0]?.cwd).toBe(root);
      expect(
        logs.some((line) =>
          line.includes("Responsive images generated: 0 image(s), 0 derivative(s)."),
        ),
      ).toBe(true);
      const generationLogIndex = logs.findIndex((line) =>
        line.includes("Responsive images generated:"),
      );
      const nextLogIndex = logs.findIndex((line) => line.includes("Starting Next.js:"));
      expect(generationLogIndex).toBeGreaterThanOrEqual(0);
      expect(nextLogIndex).toBeGreaterThan(generationLogIndex);
    }
  });

  it("preserves prior derivatives, returns non-zero, and skips Next when a multi-image run fails part-way", async () => {
    const root = await createTrackedWorkspace();
    await writeContentModulesToWorkspace(root);
    const priorSourcePath = "/media/images/prior.png";
    const validSourcePath = "/media/images/present-source.png";
    const failingSourcePath = "/media/images/fails-after-header.png";
    const priorBytes = await createPng(16, 16);
    const validBytes = await createPng(16, 16);
    const completePng = await createPng(32, 32);
    const failingBytes = completePng.subarray(0, Math.floor(completePng.length * 0.6));
    await writeWorkspaceImage(root, priorSourcePath, priorBytes);
    await writeWorkspaceImage(root, validSourcePath, validBytes);
    await writeWorkspaceImage(root, failingSourcePath, failingBytes);

    await writeWorkspaceFile(
      root,
      "src/content/media.ts",
      `export default ${JSON.stringify([
        createPngImageAsset("prior", priorSourcePath, 16, 16),
      ])};\n`,
    );
    const initialOutcome = await runBuild({
      argv: ["--mode", "preview"],
      env: {},
      cwd: root,
      runner: createRunner(),
      log: () => undefined,
    });
    expect(initialOutcome).toEqual({ type: "exit", code: 0 });

    const generatedDirectory = path.join(root, "public", "media", "images", "generated");
    const priorGeneratedNames = (await readdir(generatedDirectory)).sort();
    const priorGeneratedBytes = new Map<string, Buffer>();
    for (const fileName of priorGeneratedNames) {
      priorGeneratedBytes.set(fileName, await readFile(path.join(generatedDirectory, fileName)));
    }

    await writeWorkspaceFile(
      root,
      "src/content/media.ts",
      `export default ${JSON.stringify([
        createPngImageAsset("present-source", validSourcePath, 16, 16),
        createPngImageAsset("fails-after-header", failingSourcePath, 32, 32),
      ])};\n`,
    );
    const events: string[] = [];
    const runs: RecordedRun[] = [];
    const logs: string[] = [];

    const outcome = await runBuild({
      argv: ["--mode", "preview"],
      env: {},
      cwd: root,
      runner: createRunner(events, runs),
      log: (line) => logs.push(line),
    });

    expect(outcome).toEqual({ type: "exit", code: 1 });
    expect(events).toEqual([]);
    expect(runs).toEqual([]);
    expect(logs.some((line) => line.includes("Responsive image generation failed:"))).toBe(true);
    expect(logs).toContain("Next.js was not started because responsive image generation failed.");
    expect((await readdir(generatedDirectory)).sort()).toEqual(priorGeneratedNames);
    for (const fileName of priorGeneratedNames) {
      expect(await readFile(path.join(generatedDirectory, fileName))).toEqual(
        priorGeneratedBytes.get(fileName),
      );
    }
    const imagesRootEntries = await readdir(path.join(root, "public", "media", "images"));
    expect(imagesRootEntries.filter((entry) => entry.startsWith(".t016-images-"))).toEqual([]);
  });

  it("fails the real build flow without starting Next when the generator rejects a missing source", async () => {
    const root = await createTrackedWorkspace();
    await writeContentModulesToWorkspace(root);
    await writeWorkspaceFile(
      root,
      "src/content/media.ts",
      `export default ${JSON.stringify([createMediaAsset("missing-source")])};\n`,
    );
    const events: string[] = [];
    const runs: RecordedRun[] = [];
    const logs: string[] = [];

    const outcome = await runBuild({
      argv: ["--mode", "preview"],
      env: {},
      cwd: root,
      runner: createRunner(events, runs),
      log: (line) => logs.push(line),
    });

    expect(outcome).toEqual({ type: "exit", code: 1 });
    expect(runs).toEqual([]);
    expect(logs.some((line) => line.includes("Responsive image generation failed:"))).toBe(true);
    expect(logs).toContain("Next.js was not started because responsive image generation failed.");
  });
});
