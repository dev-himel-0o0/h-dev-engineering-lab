import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import type { ChildProcessWithoutNullStreams } from "node:child_process";
import {
  access,
  link as fsLink,
  lstat,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rename as fsRename,
  rm,
  symlink,
  unlink,
  writeFile,
} from "node:fs/promises";
import { hostname, tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

import sharp from "sharp";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import type { ImageAsset, MediaAsset } from "@/content/schema";
import { validateContentModules } from "@/lib/content-validation";
import {
  GENERATED_IMAGE_WORKSPACE_DIRECTORY,
  getResponsiveImageSources,
  getScaledImageHeight,
} from "@/lib/media";
import {
  ImagePipelineError,
  generateImagesFromWorkspace,
  generateResponsiveImages,
  isPathInside,
  loadMediaManifest,
  recoverInterruptedImageTransactions,
  runGenerateImagesCli,
} from "../../scripts/generate-images";
import { runValidatedNext } from "../../scripts/validated-next";
import { createCompleteProductionModules } from "../fixtures/content-fixtures";
import { runTestProcess } from "../fixtures/process-fixtures";
import type { TestProcessResult } from "../fixtures/process-fixtures";

vi.mock("node:fs/promises", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs/promises")>();
  return {
    ...actual,
    link: vi.fn(actual.link),
    rename: vi.fn(actual.rename),
    writeFile: vi.fn(actual.writeFile),
  };
});

let actualRename: typeof fsRename;
let actualLink: typeof fsLink;
let actualWriteFile: typeof writeFile;

beforeAll(async () => {
  const actual = await vi.importActual<typeof import("node:fs/promises")>("node:fs/promises");
  actualRename = actual.rename;
  actualLink = actual.link;
  actualWriteFile = actual.writeFile;
});

const temporaryDirectories: string[] = [];

async function trackDirectory(directory: string): Promise<string> {
  temporaryDirectories.push(directory);
  return directory;
}

async function createWorkspace(): Promise<string> {
  const root = await trackDirectory(await mkdtemp(path.join(tmpdir(), "t016-images-")));
  await mkdir(path.join(root, "public", "media", "images"), { recursive: true });
  await mkdir(path.join(root, "src", "content"), { recursive: true });
  return root;
}

function createImageAsset(overrides: Partial<ImageAsset> = {}): ImageAsset {
  return {
    id: "sample-image",
    kind: "image",
    path: "/media/images/sample-image.png",
    mimeType: "image/png",
    width: 32,
    height: 32,
    alt: { decorative: false, alt: "Synthetic pipeline test image" },
    source: { kind: "owner-supplied" },
    ...overrides,
  };
}

function createNonImageAssets(): readonly MediaAsset[] {
  return [
    {
      id: "sample-video",
      kind: "video",
      path: "/media/video/sample.mp4",
      mimeType: "video/mp4",
      width: 1920,
      height: 1080,
      durationSeconds: 30,
      source: { kind: "owner-supplied" },
    },
    {
      id: "sample-caption",
      kind: "caption",
      path: "/media/captions/sample.vtt",
      mimeType: "text/vtt",
      language: "en",
      source: { kind: "owner-supplied" },
    },
    {
      id: "sample-document",
      kind: "document",
      path: "/media/resume/sample.pdf",
      mimeType: "application/pdf",
      title: "Synthetic document",
      source: { kind: "owner-supplied" },
    },
  ];
}

function absolutePublicFile(root: string, publicPath: string): string {
  return path.join(root, "public", ...publicPath.slice(1).split("/"));
}

async function writePublicImage(root: string, publicPath: string, bytes: Buffer): Promise<string> {
  const absolutePath = absolutePublicFile(root, publicPath);
  await mkdir(path.dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, bytes);
  return absolutePath;
}

async function writeManifest(root: string, entries: readonly MediaAsset[]): Promise<string> {
  return writeRawManifest(root, JSON.stringify(entries, null, 2));
}

async function writeRawManifest(root: string, serializedValue: string): Promise<string> {
  const manifestPath = path.join(root, "src", "content", "media.ts");
  await writeFile(manifestPath, `export default ${serializedValue};\n`, "utf8");
  return manifestPath;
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

async function createAlphaPng(width: number, height: number): Promise<Buffer> {
  return sharp({
    create: {
      width,
      height,
      channels: 4,
      background: { r: 255, g: 0, b: 0, alpha: 0.5 },
    },
  })
    .png()
    .toBuffer();
}

async function createEncodedImage(
  format: "avif" | "webp",
  width: number,
  height: number,
): Promise<Buffer> {
  const image = sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 30, g: 110, b: 160 },
    },
  });

  switch (format) {
    case "avif":
      return image.avif({ quality: 55, effort: 4, chromaSubsampling: "4:2:0" }).toBuffer();
    case "webp":
      return image.webp({ quality: 82, effort: 4 }).toBuffer();
  }
}

async function createOrientedJpeg(
  storedWidth: number,
  storedHeight: number,
  orientation: number,
): Promise<Buffer> {
  return sharp({
    create: {
      width: storedWidth,
      height: storedHeight,
      channels: 3,
      background: { r: 200, g: 40, b: 40 },
    },
  })
    .jpeg()
    .withMetadata({ orientation })
    .toBuffer();
}

async function generatedFileNames(root: string): Promise<readonly string[]> {
  return (await readdir(path.join(root, GENERATED_IMAGE_WORKSPACE_DIRECTORY))).sort();
}

async function expectNoGeneratedDirectory(root: string): Promise<void> {
  await expect(lstat(path.join(root, GENERATED_IMAGE_WORKSPACE_DIRECTORY))).rejects.toMatchObject({
    code: "ENOENT",
  });
}

async function expectNoTemporaryImageDirectories(root: string): Promise<void> {
  const entries = await readdir(path.join(root, "public", "media", "images"));
  expect(entries.filter((entry) => entry.startsWith(".t016-images-"))).toEqual([]);
}

async function failureMessage(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }

  throw new Error("Expected the image pipeline operation to fail.");
}

function imagesRootDirectory(root: string): string {
  return path.join(root, "public", "media", "images");
}

function generatedDirectoryPath(root: string): string {
  return path.join(root, GENERATED_IMAGE_WORKSPACE_DIRECTORY);
}

async function pathExists(targetPath: string): Promise<boolean> {
  try {
    await lstat(targetPath);
    return true;
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return false;
    }

    throw error;
  }
}

async function writeFixtureFiles(
  directory: string,
  names: readonly string[],
  prefix: string,
): Promise<void> {
  await mkdir(directory, { recursive: true });
  for (const name of names) {
    await writeFile(path.join(directory, name), `${prefix}:${name}`, "utf8");
  }
}

async function readFixtureFiles(directory: string): Promise<Record<string, string>> {
  const names = (await readdir(directory)).sort();
  const contents: Record<string, string> = {};
  for (const name of names) {
    contents[name] = await readFile(path.join(directory, name), "utf8");
  }
  return contents;
}

type TransactionTestState = "initialized" | "previous-moved" | "installed" | "committed";

interface TransactionFixtureOptions {
  readonly transactionId?: string;
  readonly journalTransactionId?: string;
  readonly state?: TransactionTestState;
  readonly previousExisted?: boolean;
  readonly desiredEmpty?: boolean;
  readonly expectedFiles?: readonly string[];
  readonly previousFiles?: readonly string[];
  readonly generatedFiles?: readonly string[];
  readonly backupFiles?: readonly string[];
  readonly stagingFiles?: readonly string[];
  readonly generatedPrefix?: string;
  readonly backupPrefix?: string;
  readonly stagingPrefix?: string;
  readonly journalRaw?: string;
  readonly writeJournal?: boolean;
}

async function createTransactionFixture(
  root: string,
  options: TransactionFixtureOptions = {},
): Promise<{
  readonly transactionId: string;
  readonly transactionDirectory: string;
  readonly journalPath: string;
}> {
  const transactionId = options.transactionId ?? randomUUID();
  const transactionDirectory = path.join(
    imagesRootDirectory(root),
    `.t016-images-transaction-${transactionId}`,
  );
  await mkdir(transactionDirectory, { recursive: true });

  if (options.writeJournal !== false) {
    const journal = {
      version: 1,
      transactionId: options.journalTransactionId ?? transactionId,
      state: options.state ?? "initialized",
      previousExisted: options.previousExisted ?? false,
      desiredEmpty: options.desiredEmpty ?? false,
      expectedFiles: options.expectedFiles ?? [],
      previousFiles: options.previousFiles ?? [],
    };
    const raw = options.journalRaw ?? `${JSON.stringify(journal, null, 2)}\n`;
    await writeFile(path.join(transactionDirectory, "journal.json"), raw, "utf8");
  }

  if (options.generatedFiles !== undefined) {
    await writeFixtureFiles(
      generatedDirectoryPath(root),
      options.generatedFiles,
      options.generatedPrefix ?? "generated",
    );
  }
  if (options.backupFiles !== undefined) {
    await writeFixtureFiles(
      path.join(transactionDirectory, "backup"),
      options.backupFiles,
      options.backupPrefix ?? "backup",
    );
  }
  if (options.stagingFiles !== undefined) {
    await writeFixtureFiles(
      path.join(transactionDirectory, "staging"),
      options.stagingFiles,
      options.stagingPrefix ?? "staged",
    );
  }

  return {
    transactionId,
    transactionDirectory,
    journalPath: path.join(transactionDirectory, "journal.json"),
  };
}

async function writeGenerationLock(
  root: string,
  owner: { readonly pid: number; readonly token?: string; readonly hostname?: string },
): Promise<string> {
  const lockPath = path.join(imagesRootDirectory(root), ".t016-images-lock");
  await writeFile(
    lockPath,
    `${JSON.stringify(
      {
        version: 1,
        token: owner.token ?? randomUUID(),
        pid: owner.pid,
        hostname: owner.hostname ?? hostname(),
        createdAt: new Date().toISOString(),
      },
      null,
      2,
    )}\n`,
    "utf8",
  );
  return lockPath;
}

function spawnExitedProcessPid(): Promise<number> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["-e", "process.exit(0)"], { stdio: "ignore" });
    const pid = child.pid;
    if (pid === undefined) {
      reject(new Error("Unable to capture exited child process pid."));
      return;
    }

    child.once("error", reject);
    child.once("close", () => resolve(pid));
  });
}

interface LockWorkerEvent {
  readonly type: string;
  readonly attempt?: number;
  readonly message?: string;
  readonly recoveredTransactionCount?: number;
}

interface LockWorkerHandle {
  readonly child: ChildProcessWithoutNullStreams;
  readonly waitForEvent: (
    type: string,
    attempt?: number,
    signal?: AbortSignal,
  ) => Promise<LockWorkerEvent>;
  readonly waitForExit: () => Promise<TestProcessResult>;
  readonly send: (command: string) => void;
}

const PROCESS_LOCK_HARNESS_SOURCE = `
import { createInterface } from "node:readline";

const rootDir = process.env.T016_TEST_ROOT ?? "";
const mode = process.env.T016_TEST_MODE ?? "";
const generatorUrl = process.env.T016_TEST_GENERATOR_URL ?? "";

function errorMessage(error) {
  return error instanceof Error ? error.message : String(error);
}

function emit(event) {
  process.stdout.write(JSON.stringify(event) + "\\n");
}

const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
const pendingCommands = [];
const commandWaiters = [];

rl.on("line", (line) => {
  const command = line.trim();
  const waiterIndex = commandWaiters.findIndex((waiter) => waiter.command === command);
  if (waiterIndex !== -1) {
    const [waiter] = commandWaiters.splice(waiterIndex, 1);
    waiter.resolve();
    return;
  }
  pendingCommands.push(command);
});

function waitForCommand(command) {
  const commandIndex = pendingCommands.indexOf(command);
  if (commandIndex !== -1) {
    pendingCommands.splice(commandIndex, 1);
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    commandWaiters.push({ command, resolve });
  });
}

const generator = await import(generatorUrl);

async function holdLockOnce(attempt) {
  try {
    await generator.withImageGenerationLock(rootDir, async () => {
      emit({ type: "entered", attempt });
      await waitForCommand("release");
    });
    emit({ type: "released", attempt });
  } catch (error) {
    emit({ type: "failed", attempt, message: errorMessage(error) });
  }
}

if (mode === "lock-once") {
  emit({ type: "ready", attempt: 1 });
  await waitForCommand("go");
  await holdLockOnce(1);
} else if (mode === "lock-retry") {
  emit({ type: "ready", attempt: 1 });
  await waitForCommand("go");
  await holdLockOnce(1);
  emit({ type: "ready", attempt: 2 });
  await waitForCommand("go");
  await holdLockOnce(2);
} else if (mode === "recover") {
  emit({ type: "ready", attempt: 1 });
  await waitForCommand("go");
  try {
    const result = await generator.recoverInterruptedImageTransactions({ rootDir });
    emit({ type: "recovered", attempt: 1, recoveredTransactionCount: result.recoveredTransactionCount });
  } catch (error) {
    emit({ type: "failed", attempt: 1, message: errorMessage(error) });
  }
} else {
  throw new Error("Unknown lock worker mode: " + mode);
}

rl.close();
`;

const PROCESS_CRASH_HARNESS_SOURCE = `
import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";

const phase = process.env.T016_TEST_CRASH_PHASE ?? "";
const originalLink = fs.promises.link;
fs.promises.link = async (...args) => {
  if (phase === "before-publication") {
    process.kill(process.pid, "SIGKILL");
    await new Promise(() => {});
  }

  await originalLink(...args);
  process.kill(process.pid, "SIGKILL");
  await new Promise(() => {});
};
syncBuiltinESMExports();

const generator = await import(process.env.T016_TEST_GENERATOR_URL ?? "");
await generator.withImageGenerationLock(process.env.T016_TEST_ROOT ?? "", async () => {
  throw new Error("Crash harness must not enter the critical section.");
});
`;

function generatorScriptUrl(): string {
  return pathToFileURL(path.join(process.cwd(), "scripts", "generate-images.ts")).href;
}

function spawnLockWorker(rootDir: string, mode: string): LockWorkerHandle {
  const child = spawn(
    process.execPath,
    ["--import", "tsx", "--input-type=module", "--eval", PROCESS_LOCK_HARNESS_SOURCE],
    {
      cwd: process.cwd(),
      env: {
        ...process.env,
        T016_TEST_ROOT: rootDir,
        T016_TEST_MODE: mode,
        T016_TEST_GENERATOR_URL: generatorScriptUrl(),
      },
      stdio: ["pipe", "pipe", "pipe"],
    },
  );
  spawnedWorkers.push(child);

  const events: LockWorkerEvent[] = [];
  const eventWaiters = new Set<() => void>();
  const consumedEvents = new Map<string, number>();
  let stdoutBuffer = "";
  let stdoutText = "";
  let stderrText = "";

  const notifyEventWaiters = () => {
    for (const waiter of eventWaiters) {
      waiter();
    }
  };

  child.stdout.setEncoding("utf8");
  child.stderr.setEncoding("utf8");
  child.stdout.on("data", (chunk: string) => {
    stdoutText += chunk;
    stdoutBuffer += chunk;
    const lines = stdoutBuffer.split("\n");
    stdoutBuffer = lines.pop() ?? "";
    for (const line of lines) {
      if (line.trim().length === 0) {
        continue;
      }

      events.push(JSON.parse(line) as LockWorkerEvent);
    }
    notifyEventWaiters();
  });
  child.stderr.on("data", (chunk: string) => {
    stderrText += chunk;
  });

  const exitPromise = new Promise<TestProcessResult>((resolve, reject) => {
    child.once("error", reject);
    child.once("close", (code, signal) => {
      resolve({ code, signal, stdout: stdoutText, stderr: stderrText });
    });
  });

  const waitForEvent = async (
    type: string,
    attempt?: number,
    signal?: AbortSignal,
  ): Promise<LockWorkerEvent> => {
    const key = `${type}:${attempt === undefined ? "*" : String(attempt)}`;
    const startIndex = consumedEvents.get(key) ?? 0;
    const matchingEvents = () =>
      events.filter(
        (event) => event.type === type && (attempt === undefined || event.attempt === attempt),
      );

    await new Promise<void>((resolve, reject) => {
      if (signal?.aborted) {
        reject(new Error(`Aborted waiting for worker event ${key}.`));
        return;
      }

      let timer: ReturnType<typeof setTimeout> | undefined = undefined;
      const cleanup = () => {
        if (timer !== undefined) {
          clearTimeout(timer);
        }
        eventWaiters.delete(check);
        signal?.removeEventListener("abort", onAbort);
      };
      const check = () => {
        if (matchingEvents().length > startIndex) {
          cleanup();
          resolve();
        }
      };
      const onAbort = () => {
        cleanup();
        reject(new Error(`Aborted waiting for worker event ${key}.`));
      };

      timer = setTimeout(() => {
        cleanup();
        reject(
          new Error(
            `Timed out waiting for worker event ${key}. stdout=${stdoutText} stderr=${stderrText}`,
          ),
        );
      }, 15_000);
      eventWaiters.add(check);
      signal?.addEventListener("abort", onAbort, { once: true });
      check();
    });

    consumedEvents.set(key, startIndex + 1);
    return matchingEvents()[startIndex] as LockWorkerEvent;
  };

  return {
    child,
    waitForEvent,
    waitForExit: () => exitPromise,
    send: (command: string) => {
      child.stdin.write(`${command}\n`);
    },
  };
}

function runCrashAtLink(rootDir: string, phase: string): Promise<TestProcessResult> {
  return runTestProcess(
    process.execPath,
    ["--import", "tsx", "--input-type=module", "--eval", PROCESS_CRASH_HARNESS_SOURCE],
    {
      cwd: process.cwd(),
      env: {
        ...process.env,
        T016_TEST_ROOT: rootDir,
        T016_TEST_CRASH_PHASE: phase,
        T016_TEST_GENERATOR_URL: generatorScriptUrl(),
      },
    },
  );
}

async function lockCandidateEntries(root: string): Promise<readonly string[]> {
  return (await readdir(imagesRootDirectory(root)))
    .filter((entry) => entry.startsWith(".t016-images-lock-candidate-"))
    .sort();
}

const spawnedWorkers: ChildProcessWithoutNullStreams[] = [];

afterEach(async () => {
  for (const worker of spawnedWorkers.splice(0)) {
    if (worker.exitCode === null && worker.signalCode === null) {
      worker.kill("SIGKILL");
    }
  }
  vi.mocked(fsRename).mockImplementation(actualRename);
  vi.mocked(fsLink).mockImplementation(actualLink);
  vi.mocked(writeFile).mockImplementation(actualWriteFile);
  vi.restoreAllMocks();
  const directories = temporaryDirectories.splice(0);
  await Promise.all(
    directories.map((directory) => rm(directory, { recursive: true, force: true })),
  );
});

describe("responsive image generation pipeline", () => {
  it("generates deterministic AVIF, WebP, and original fallback derivatives without modifying sources", async () => {
    const root = await createWorkspace();
    const sourcePublicPath = "/media/images/responsive-sample.png";
    const sourceBytes = await createPng(400, 200);
    const sourceAbsolutePath = await writePublicImage(root, sourcePublicPath, sourceBytes);
    const asset = createImageAsset({
      id: "responsive-sample",
      path: sourcePublicPath,
      mimeType: "image/png",
      width: 400,
      height: 200,
    });
    const manifestPath = await writeManifest(root, [asset]);
    const manifestBefore = await readFile(manifestPath, "utf8");

    const summary = await generateImagesFromWorkspace({ rootDir: root, concurrency: 2 });

    expect(summary.manifest).toEqual({
      status: "present",
      source: "src/content/media.ts",
    });
    expect(summary.imageCount).toBe(1);
    expect(summary.skippedNonImageCount).toBe(0);
    expect(summary.derivativeCount).toBe(6);
    expect(summary.generatedDirectory).toBe(GENERATED_IMAGE_WORKSPACE_DIRECTORY);
    expect(summary.assets).toEqual([
      {
        id: "responsive-sample",
        sourcePath: sourcePublicPath,
        widths: [320, 400],
        files: [
          "/media/images/generated/responsive-sample-320.avif",
          "/media/images/generated/responsive-sample-320.webp",
          "/media/images/generated/responsive-sample-320.png",
          "/media/images/generated/responsive-sample-400.avif",
          "/media/images/generated/responsive-sample-400.webp",
          "/media/images/generated/responsive-sample-400.png",
        ],
      },
    ]);

    const expectedNames = [
      "responsive-sample-320.avif",
      "responsive-sample-320.png",
      "responsive-sample-320.webp",
      "responsive-sample-400.avif",
      "responsive-sample-400.png",
      "responsive-sample-400.webp",
    ];
    const firstPassNames = await generatedFileNames(root);
    expect(firstPassNames).toEqual(expectedNames);

    const expectedOutputs: readonly [string, number, number, string][] = [
      ["responsive-sample-320.avif", 320, 160, "image/avif"],
      ["responsive-sample-320.webp", 320, 160, "image/webp"],
      ["responsive-sample-320.png", 320, 160, "image/png"],
      ["responsive-sample-400.avif", 400, 200, "image/avif"],
      ["responsive-sample-400.webp", 400, 200, "image/webp"],
      ["responsive-sample-400.png", 400, 200, "image/png"],
    ];

    for (const [fileName, width, height, mediaType] of expectedOutputs) {
      const metadata = await sharp(
        path.join(root, GENERATED_IMAGE_WORKSPACE_DIRECTORY, fileName),
      ).metadata();
      expect(metadata.width).toBe(width);
      expect(metadata.height).toBe(height);
      expect(metadata.mediaType).toBe(mediaType);
      expect(metadata.orientation).toBeUndefined();
    }

    const sources = getResponsiveImageSources(asset);
    const sourceUrls = [
      ...sources.avif.candidates,
      ...sources.webp.candidates,
      ...sources.fallback.candidates,
    ].map((candidate) => candidate.url);
    expect([...new Set(sourceUrls)].sort()).toEqual(summary.assets[0]?.files.slice().sort());
    for (const url of new Set(sourceUrls)) {
      await expect(access(absolutePublicFile(root, url))).resolves.toBeUndefined();
    }

    expect(await readFile(sourceAbsolutePath)).toEqual(sourceBytes);
    expect(await readFile(manifestPath, "utf8")).toBe(manifestBefore);

    const firstPassBytes = new Map<string, Buffer>();
    for (const fileName of firstPassNames) {
      firstPassBytes.set(
        fileName,
        await readFile(path.join(root, GENERATED_IMAGE_WORKSPACE_DIRECTORY, fileName)),
      );
    }

    const secondSummary = await generateImagesFromWorkspace({ rootDir: root, concurrency: 2 });
    expect(secondSummary).toEqual(summary);
    const secondPassNames = await generatedFileNames(root);
    expect(secondPassNames).toEqual(firstPassNames);
    expect(secondPassNames.some((name) => name.startsWith(".") || name.endsWith(".tmp"))).toBe(
      false,
    );
    for (const fileName of secondPassNames) {
      expect(
        await readFile(path.join(root, GENERATED_IMAGE_WORKSPACE_DIRECTORY, fileName)),
      ).toEqual(firstPassBytes.get(fileName));
    }
    expect(await readFile(sourceAbsolutePath)).toEqual(sourceBytes);
  });

  it("processes an AVIF source end to end with matching fallback and derivative files", async () => {
    const root = await createWorkspace();
    const sourcePublicPath = "/media/images/avif-source.avif";
    const sourceBytes = await createEncodedImage("avif", 480, 270);
    const sourceAbsolutePath = await writePublicImage(root, sourcePublicPath, sourceBytes);
    const asset = createImageAsset({
      id: "avif-source",
      path: sourcePublicPath,
      mimeType: "image/avif",
      width: 480,
      height: 270,
    });
    await writeManifest(root, [asset]);

    const summary = await generateImagesFromWorkspace({ rootDir: root });

    expect(summary.derivativeCount).toBe(4);
    expect(summary.assets[0]?.files).toEqual([
      "/media/images/generated/avif-source-320.avif",
      "/media/images/generated/avif-source-320.webp",
      "/media/images/generated/avif-source-480.avif",
      "/media/images/generated/avif-source-480.webp",
    ]);
    expect(await generatedFileNames(root)).toEqual([
      "avif-source-320.avif",
      "avif-source-320.webp",
      "avif-source-480.avif",
      "avif-source-480.webp",
    ]);

    const expectedOutputs: readonly [string, number, number, string][] = [
      ["avif-source-320.avif", 320, 180, "image/avif"],
      ["avif-source-320.webp", 320, 180, "image/webp"],
      ["avif-source-480.avif", 480, 270, "image/avif"],
      ["avif-source-480.webp", 480, 270, "image/webp"],
    ];

    for (const [fileName, width, height, mediaType] of expectedOutputs) {
      const metadata = await sharp(
        path.join(root, GENERATED_IMAGE_WORKSPACE_DIRECTORY, fileName),
      ).metadata();
      expect(metadata.width).toBe(width);
      expect(metadata.height).toBe(height);
      expect(metadata.mediaType).toBe(mediaType);
    }

    const sources = getResponsiveImageSources(asset);
    expect(sources.fallback.type).toBe("image/avif");
    expect(sources.fallback.srcSet).toBe(sources.avif.srcSet);
    expect(await readFile(sourceAbsolutePath)).toEqual(sourceBytes);

    for (const candidate of sources.fallback.candidates) {
      await expect(access(absolutePublicFile(root, candidate.url))).resolves.toBeUndefined();
    }
  });

  it("processes a WebP source end to end with matching fallback and derivative files", async () => {
    const root = await createWorkspace();
    const sourcePublicPath = "/media/images/webp-source.webp";
    const sourceBytes = await createEncodedImage("webp", 480, 270);
    const sourceAbsolutePath = await writePublicImage(root, sourcePublicPath, sourceBytes);
    const asset = createImageAsset({
      id: "webp-source",
      path: sourcePublicPath,
      mimeType: "image/webp",
      width: 480,
      height: 270,
    });
    await writeManifest(root, [asset]);

    const summary = await generateImagesFromWorkspace({ rootDir: root });

    expect(summary.derivativeCount).toBe(4);
    expect(summary.assets[0]?.files).toEqual([
      "/media/images/generated/webp-source-320.avif",
      "/media/images/generated/webp-source-320.webp",
      "/media/images/generated/webp-source-480.avif",
      "/media/images/generated/webp-source-480.webp",
    ]);
    expect(await generatedFileNames(root)).toEqual([
      "webp-source-320.avif",
      "webp-source-320.webp",
      "webp-source-480.avif",
      "webp-source-480.webp",
    ]);

    const expectedOutputs: readonly [string, number, number, string][] = [
      ["webp-source-320.avif", 320, 180, "image/avif"],
      ["webp-source-320.webp", 320, 180, "image/webp"],
      ["webp-source-480.avif", 480, 270, "image/avif"],
      ["webp-source-480.webp", 480, 270, "image/webp"],
    ];

    for (const [fileName, width, height, mediaType] of expectedOutputs) {
      const metadata = await sharp(
        path.join(root, GENERATED_IMAGE_WORKSPACE_DIRECTORY, fileName),
      ).metadata();
      expect(metadata.width).toBe(width);
      expect(metadata.height).toBe(height);
      expect(metadata.mediaType).toBe(mediaType);
    }

    const sources = getResponsiveImageSources(asset);
    expect(sources.fallback.type).toBe("image/webp");
    expect(sources.fallback.srcSet).toBe(sources.webp.srcSet);
    expect(await readFile(sourceAbsolutePath)).toEqual(sourceBytes);

    for (const candidate of sources.fallback.candidates) {
      await expect(access(absolutePublicFile(root, candidate.url))).resolves.toBeUndefined();
    }
  });

  it("matches Sharp output dimensions for fractional responsive heights", async () => {
    const root = await createWorkspace();
    const sourcePublicPath = "/media/images/fractional-aspect.png";
    const sourceBytes = await createPng(640, 333);
    await writePublicImage(root, sourcePublicPath, sourceBytes);
    const asset = createImageAsset({
      id: "fractional-aspect",
      path: sourcePublicPath,
      width: 640,
      height: 333,
    });
    await writeManifest(root, [asset]);

    const expectedHeight = getScaledImageHeight(640, 333, 320);
    expect(expectedHeight).toBe(167);
    const sharpResult = await sharp(sourceBytes)
      .resize({ width: 320, withoutEnlargement: true, fit: "inside" })
      .png()
      .toBuffer({ resolveWithObject: true });
    expect(sharpResult.info.width).toBe(320);
    expect(sharpResult.info.height).toBe(expectedHeight);

    const summary = await generateImagesFromWorkspace({ rootDir: root });

    for (const format of ["avif", "webp", "png"] as const) {
      const fileName = `fractional-aspect-320.${format}`;
      expect(summary.assets[0]?.files).toContain(`/media/images/generated/${fileName}`);
      const metadata = await sharp(
        path.join(root, GENERATED_IMAGE_WORKSPACE_DIRECTORY, fileName),
      ).metadata();
      expect(metadata.width).toBe(320);
      expect(metadata.height).toBe(expectedHeight);
    }

    const heightAt480 = getScaledImageHeight(640, 333, 480);
    expect(heightAt480).toBe(250);
    const metadataAt480 = await sharp(
      path.join(root, GENERATED_IMAGE_WORKSPACE_DIRECTORY, "fractional-aspect-480.avif"),
    ).metadata();
    expect(metadataAt480.width).toBe(480);
    expect(metadataAt480.height).toBe(heightAt480);

    const minimumHeightSource = await createPng(640, 1);
    expect(getScaledImageHeight(640, 1, 320)).toBe(1);
    const minimumHeightSharp = await sharp(minimumHeightSource)
      .resize({ width: 320, withoutEnlargement: true, fit: "inside" })
      .png()
      .toBuffer({ resolveWithObject: true });
    expect(minimumHeightSharp.info.width).toBe(320);
    expect(minimumHeightSharp.info.height).toBe(1);
  });

  it("never upscales small sources and preserves alpha across every generated format", async () => {
    const root = await createWorkspace();
    const sourcePublicPath = "/media/images/alpha-small.png";
    await writePublicImage(root, sourcePublicPath, await createAlphaPng(32, 32));
    const asset = createImageAsset({
      id: "alpha-small",
      path: sourcePublicPath,
      mimeType: "image/png",
      width: 32,
      height: 32,
    });
    await writeManifest(root, [asset]);

    const summary = await generateImagesFromWorkspace({ rootDir: root });

    expect(summary.imageCount).toBe(1);
    expect(summary.derivativeCount).toBe(3);
    expect(summary.assets[0]?.widths).toEqual([32]);
    expect(summary.assets[0]?.files).toEqual([
      "/media/images/generated/alpha-small-32.avif",
      "/media/images/generated/alpha-small-32.webp",
      "/media/images/generated/alpha-small-32.png",
    ]);

    const names = await generatedFileNames(root);
    expect(names).toEqual(["alpha-small-32.avif", "alpha-small-32.png", "alpha-small-32.webp"]);
    expect(names.some((name) => name.includes("-320."))).toBe(false);

    for (const fileName of names) {
      const filePath = path.join(root, GENERATED_IMAGE_WORKSPACE_DIRECTORY, fileName);
      const metadata = await sharp(filePath).metadata();
      expect(metadata.width).toBe(32);
      expect(metadata.height).toBe(32);
      expect(metadata.hasAlpha).toBe(true);

      const stats = await sharp(filePath).stats();
      const alpha = stats.channels[3];
      expect(alpha).toBeDefined();
      if (alpha !== undefined) {
        expect(alpha.min).toBeGreaterThan(50);
        expect(alpha.max).toBeLessThan(200);
      }
    }
  });

  it("validates EXIF-oriented dimensions and auto-orients generated derivatives", async () => {
    const root = await createWorkspace();
    const sourcePublicPath = "/media/images/oriented-photo.jpg";
    await writePublicImage(root, sourcePublicPath, await createOrientedJpeg(80, 40, 6));

    const mismatchedAsset = createImageAsset({
      id: "oriented-photo",
      path: sourcePublicPath,
      mimeType: "image/jpeg",
      width: 80,
      height: 40,
    });
    await writeManifest(root, [mismatchedAsset]);

    const mismatchMessage = await failureMessage(generateImagesFromWorkspace({ rootDir: root }));
    expect(mismatchMessage).toContain("Image dimension mismatch");
    expect(mismatchMessage).toContain("actual oriented dimensions are 40x80");
    await expectNoGeneratedDirectory(root);

    const orientedAsset: ImageAsset = {
      ...mismatchedAsset,
      width: 40,
      height: 80,
    };
    await writeManifest(root, [orientedAsset]);

    const summary = await generateImagesFromWorkspace({ rootDir: root });

    expect(summary.assets[0]?.widths).toEqual([40]);
    expect(summary.assets[0]?.files).toEqual([
      "/media/images/generated/oriented-photo-40.avif",
      "/media/images/generated/oriented-photo-40.webp",
      "/media/images/generated/oriented-photo-40.jpg",
    ]);

    for (const fileName of await generatedFileNames(root)) {
      const metadata = await sharp(
        path.join(root, GENERATED_IMAGE_WORKSPACE_DIRECTORY, fileName),
      ).metadata();
      expect(metadata.width).toBe(40);
      expect(metadata.height).toBe(80);
      expect(metadata.orientation).toBeUndefined();
    }
  });

  it("skips validated non-image media assets without reading their files", async () => {
    const root = await createWorkspace();
    const sourcePublicPath = "/media/images/only-image.jpg";
    const jpegBytes = await sharp({
      create: {
        width: 24,
        height: 24,
        channels: 3,
        background: { r: 20, g: 20, b: 20 },
      },
    })
      .jpeg()
      .toBuffer();
    await writePublicImage(root, sourcePublicPath, jpegBytes);
    const image = createImageAsset({
      id: "only-image",
      path: sourcePublicPath,
      mimeType: "image/jpeg",
      width: 24,
      height: 24,
    });
    await writeManifest(root, [image, ...createNonImageAssets()]);

    const summary = await generateImagesFromWorkspace({ rootDir: root });

    expect(summary.imageCount).toBe(1);
    expect(summary.skippedNonImageCount).toBe(3);
    expect(summary.derivativeCount).toBe(3);
    expect(await generatedFileNames(root)).toEqual([
      "only-image-24.avif",
      "only-image-24.jpg",
      "only-image-24.webp",
    ]);
  });

  it("requires a valid array-valued manifest with complete entries and a default export", async () => {
    const root = await createWorkspace();

    await writeRawManifest(root, JSON.stringify({ not: "an array" }));
    await expect(failureMessage(generateImagesFromWorkspace({ rootDir: root }))).resolves.toContain(
      "must default-export an array",
    );

    await writeFile(
      path.join(root, "src", "content", "media.ts"),
      "export const value = [];\n",
      "utf8",
    );
    await expect(failureMessage(loadMediaManifest(root))).resolves.toContain("default-export");

    await writeRawManifest(root, JSON.stringify([{ id: "invalid-entry" }]));
    const schemaMessage = await failureMessage(loadMediaManifest(root));
    expect(schemaMessage).toContain("Invalid media manifest src/content/media.ts");
    expect(schemaMessage).toContain("entry 0:");

    const validAsset = createImageAsset();
    await writeRawManifest(root, `[ , ${JSON.stringify(validAsset)} ]`);
    await expect(failureMessage(loadMediaManifest(root))).resolves.toContain(
      "entry 0: missing media entry",
    );
  });

  it("rejects duplicate media ids, duplicate paths, and generated-directory source paths", async () => {
    const root = await createWorkspace();
    const first = createImageAsset({
      id: "duplicate-id",
      path: "/media/images/duplicate-a.png",
    });
    const second = createImageAsset({
      id: "duplicate-id",
      path: "/media/images/duplicate-a.png",
    });
    const generatedSource = createImageAsset({
      id: "generated-source",
      path: "/media/images/generated/generated-source.png",
    });
    await writeManifest(root, [first, second, generatedSource]);

    const message = await failureMessage(generateImagesFromWorkspace({ rootDir: root }));

    expect(message).toContain("duplicate media asset id");
    expect(message).toContain("duplicate media asset path");
    expect(message).toContain("must not point inside /media/images/generated");
    await expectNoGeneratedDirectory(root);
  });

  it("rejects missing, non-regular, corrupt, and MIME-mismatched source images before writing", async () => {
    const root = await createWorkspace();

    const missing = createImageAsset({
      id: "missing-source",
      path: "/media/images/missing-source.png",
    });
    await writeManifest(root, [missing]);
    await expect(failureMessage(generateImagesFromWorkspace({ rootDir: root }))).resolves.toContain(
      "does not exist",
    );
    await expectNoGeneratedDirectory(root);

    await mkdir(path.join(root, "public", "media", "images", "directory-source.png"));
    const directorySource = createImageAsset({
      id: "directory-source",
      path: "/media/images/directory-source.png",
    });
    await writeManifest(root, [directorySource]);
    await expect(failureMessage(generateImagesFromWorkspace({ rootDir: root }))).resolves.toContain(
      "regular file",
    );
    await expectNoGeneratedDirectory(root);

    await writePublicImage(root, "/media/images/corrupt-source.png", Buffer.from("not an image"));
    const corrupt = createImageAsset({
      id: "corrupt-source",
      path: "/media/images/corrupt-source.png",
    });
    await writeManifest(root, [corrupt]);
    await expect(failureMessage(generateImagesFromWorkspace({ rootDir: root }))).resolves.toContain(
      "Unable to read image metadata",
    );
    await expectNoGeneratedDirectory(root);

    await writePublicImage(root, "/media/images/mismatch.jpg", await createPng(16, 16));
    const mismatch = createImageAsset({
      id: "mismatch",
      path: "/media/images/mismatch.jpg",
      mimeType: "image/jpeg",
      width: 16,
      height: 16,
    });
    await writeManifest(root, [mismatch]);
    const mismatchMessage = await failureMessage(generateImagesFromWorkspace({ rootDir: root }));
    expect(mismatchMessage).toContain("Image MIME mismatch");
    expect(mismatchMessage).toContain("manifest declares image/jpeg");
    expect(mismatchMessage).toContain("file is image/png");
    await expectNoGeneratedDirectory(root);
  });

  it("rejects symlinked source files and symlinked generated directories", async () => {
    const root = await createWorkspace();
    const externalDirectory = await trackDirectory(
      await mkdtemp(path.join(tmpdir(), "t016-external-")),
    );
    const externalImagePath = path.join(externalDirectory, "external.png");
    await writeFile(externalImagePath, await createPng(16, 16));

    const sourceLinkPath = path.join(root, "public", "media", "images", "escape.png");
    await symlink(externalImagePath, sourceLinkPath);
    const sourceLinkAsset = createImageAsset({
      id: "escape-source",
      path: "/media/images/escape.png",
      width: 16,
      height: 16,
    });
    await writeManifest(root, [sourceLinkAsset]);

    const sourceLinkMessage = await failureMessage(generateImagesFromWorkspace({ rootDir: root }));
    expect(sourceLinkMessage).toContain("must not traverse a symbolic link");
    await expectNoGeneratedDirectory(root);

    const realSourcePath = "/media/images/safe-source.png";
    await writePublicImage(root, realSourcePath, await createPng(16, 16));
    await writeManifest(root, [
      createImageAsset({
        id: "safe-source",
        path: realSourcePath,
        width: 16,
        height: 16,
      }),
    ]);
    const generatedLinkPath = path.join(root, "public", "media", "images", "generated");
    await symlink(externalDirectory, generatedLinkPath, "dir");

    const generatedLinkMessage = await failureMessage(
      generateImagesFromWorkspace({ rootDir: root }),
    );
    expect(generatedLinkMessage).toContain(
      "Generated image directory must not traverse a symbolic link",
    );
    expect((await readdir(externalDirectory)).sort()).toEqual(["external.png"]);

    await writeManifest(root, []);
    const emptyManifestLinkMessage = await failureMessage(
      generateImagesFromWorkspace({ rootDir: root }),
    );
    expect(emptyManifestLinkMessage).toContain(
      "Generated image directory must not traverse a symbolic link",
    );
    expect((await readdir(externalDirectory)).sort()).toEqual(["external.png"]);
  });

  it("permits source filenames beginning with two dots and rejects traversal or absolute paths before altering output", async () => {
    const parentDirectory = "/workspace/public/media/images";
    expect(isPathInside(parentDirectory, `${parentDirectory}/..diagram.png`)).toBe(true);
    expect(isPathInside(parentDirectory, parentDirectory)).toBe(false);
    expect(isPathInside(parentDirectory, `${parentDirectory}/..`)).toBe(false);
    expect(isPathInside(parentDirectory, `${parentDirectory}/nested/../../escape.png`)).toBe(false);
    expect(isPathInside(parentDirectory, "/tmp/escape.png")).toBe(false);
    expect(isPathInside(parentDirectory, "/workspace/public/media/images-other/image.png")).toBe(
      false,
    );

    const root = await createWorkspace();
    const sourcePublicPath = "/media/images/..diagram.png";
    const sourceBytes = await createPng(16, 16);
    const sourceAbsolutePath = await writePublicImage(root, sourcePublicPath, sourceBytes);
    const asset = createImageAsset({
      id: "dot-dot-diagram",
      path: sourcePublicPath,
      width: 16,
      height: 16,
    });
    await writeManifest(root, [asset]);

    const summary = await generateImagesFromWorkspace({ rootDir: root });

    expect(summary.assets[0]?.files).toEqual([
      "/media/images/generated/dot-dot-diagram-16.avif",
      "/media/images/generated/dot-dot-diagram-16.webp",
      "/media/images/generated/dot-dot-diagram-16.png",
    ]);
    for (const file of summary.assets[0]?.files ?? []) {
      await expect(access(absolutePublicFile(root, file))).resolves.toBeUndefined();
    }
    const generatedBefore = await generatedFileNames(root);

    for (const invalidPath of [
      "/media/images/..",
      "/media/images/nested/../../escape.png",
      "/tmp/escape.png",
    ]) {
      await writeManifest(root, [
        createImageAsset({
          id: "invalid-source-path",
          path: invalidPath,
          width: 16,
          height: 16,
        }),
      ]);

      const message = await failureMessage(generateImagesFromWorkspace({ rootDir: root }));
      expect(message).toContain("Invalid media manifest src/content/media.ts");
    }

    expect(await generatedFileNames(root)).toEqual(generatedBefore);
    expect(await readFile(sourceAbsolutePath)).toEqual(sourceBytes);
    await expectNoTemporaryImageDirectories(root);
  });

  it("reconciles stale derivatives after manifest changes and removes the generated directory for an empty manifest without touching source media", async () => {
    const root = await createWorkspace();
    const firstSourcePath = "/media/images/first-stale.png";
    const secondSourcePath = "/media/images/second-current.png";
    const firstSourceBytes = await createPng(16, 16);
    const secondSourceBytes = await createPng(32, 32);
    const firstSourceAbsolute = await writePublicImage(root, firstSourcePath, firstSourceBytes);
    const secondSourceAbsolute = await writePublicImage(root, secondSourcePath, secondSourceBytes);
    const unrelatedMediaPath = path.join(root, "public", "media", "video", "keep.mp4");
    await mkdir(path.dirname(unrelatedMediaPath), { recursive: true });
    await writeFile(unrelatedMediaPath, "unrelated-media", "utf8");

    await writeManifest(root, [
      createImageAsset({
        id: "first-stale",
        path: firstSourcePath,
        width: 16,
        height: 16,
      }),
    ]);
    await generateImagesFromWorkspace({ rootDir: root });
    expect(await generatedFileNames(root)).toEqual([
      "first-stale-16.avif",
      "first-stale-16.png",
      "first-stale-16.webp",
    ]);

    await writeManifest(root, [
      createImageAsset({
        id: "second-current",
        path: secondSourcePath,
        width: 32,
        height: 32,
      }),
    ]);
    const secondSummary = await generateImagesFromWorkspace({ rootDir: root });
    expect(secondSummary.derivativeCount).toBe(3);
    expect(await generatedFileNames(root)).toEqual([
      "second-current-32.avif",
      "second-current-32.png",
      "second-current-32.webp",
    ]);
    await expectNoTemporaryImageDirectories(root);

    await writeManifest(root, []);
    const emptySummary = await generateImagesFromWorkspace({ rootDir: root });
    expect(emptySummary.imageCount).toBe(0);
    expect(emptySummary.derivativeCount).toBe(0);
    await expectNoGeneratedDirectory(root);
    await expectNoTemporaryImageDirectories(root);
    expect(await readFile(firstSourceAbsolute)).toEqual(firstSourceBytes);
    expect(await readFile(secondSourceAbsolute)).toEqual(secondSourceBytes);
    expect(await readFile(unrelatedMediaPath, "utf8")).toBe("unrelated-media");
  });

  it("preserves previous output and cleans staging when a multi-image run fails part-way", async () => {
    const root = await createWorkspace();
    const oldSourcePath = "/media/images/old-complete.png";
    const newGoodSourcePath = "/media/images/new-good.png";
    const newFailingSourcePath = "/media/images/new-fails.png";
    await writePublicImage(root, oldSourcePath, await createPng(16, 16));
    await writePublicImage(root, newGoodSourcePath, await createPng(24, 24));
    await writePublicImage(root, newFailingSourcePath, await createPng(32, 32));

    await writeManifest(root, [
      createImageAsset({
        id: "old-complete",
        path: oldSourcePath,
        width: 16,
        height: 16,
      }),
    ]);
    await generateImagesFromWorkspace({ rootDir: root });
    const oldNames = await generatedFileNames(root);
    const oldFiles = new Map<string, Buffer>();
    for (const fileName of oldNames) {
      oldFiles.set(
        fileName,
        await readFile(path.join(root, GENERATED_IMAGE_WORKSPACE_DIRECTORY, fileName)),
      );
    }

    await writeManifest(root, [
      createImageAsset({
        id: "new-good",
        path: newGoodSourcePath,
        width: 24,
        height: 24,
      }),
      createImageAsset({
        id: "new-fails",
        path: newFailingSourcePath,
        width: 32,
        height: 32,
      }),
    ]);
    vi.mocked(fsRename).mockImplementation(async (oldPath, newPath) => {
      if (
        String(newPath).includes(`${path.sep}staging${path.sep}`) &&
        String(newPath).endsWith("new-fails-32.webp")
      ) {
        throw new Error("simulated derivative write failure");
      }

      return actualRename(oldPath, newPath);
    });

    const error = await failureMessage(generateImagesFromWorkspace({ rootDir: root }));

    expect(error).toContain("new-fails-32.webp");
    expect(error).toContain("simulated derivative write failure");
    expect(await generatedFileNames(root)).toEqual(oldNames);
    for (const fileName of oldNames) {
      expect(
        await readFile(path.join(root, GENERATED_IMAGE_WORKSPACE_DIRECTORY, fileName)),
      ).toEqual(oldFiles.get(fileName));
    }
    await expectNoTemporaryImageDirectories(root);
  });

  it("rolls back to the previous generated set when installing the staged set fails", async () => {
    const root = await createWorkspace();
    const oldSourcePath = "/media/images/rollback-old.png";
    const newSourcePath = "/media/images/rollback-new.png";
    await writePublicImage(root, oldSourcePath, await createPng(16, 16));
    await writePublicImage(root, newSourcePath, await createPng(32, 32));

    await writeManifest(root, [
      createImageAsset({
        id: "rollback-old",
        path: oldSourcePath,
        width: 16,
        height: 16,
      }),
    ]);
    await generateImagesFromWorkspace({ rootDir: root });
    const oldNames = await generatedFileNames(root);
    const oldFiles = new Map<string, Buffer>();
    for (const fileName of oldNames) {
      oldFiles.set(
        fileName,
        await readFile(path.join(root, GENERATED_IMAGE_WORKSPACE_DIRECTORY, fileName)),
      );
    }

    await writeManifest(root, [
      createImageAsset({
        id: "rollback-new",
        path: newSourcePath,
        width: 32,
        height: 32,
      }),
    ]);
    const generatedDirectory = path.join(root, GENERATED_IMAGE_WORKSPACE_DIRECTORY);
    vi.mocked(fsRename).mockImplementation(async (oldPath, newPath) => {
      if (
        String(newPath) === generatedDirectory &&
        String(oldPath).endsWith(`${path.sep}staging`)
      ) {
        throw new Error("simulated directory install failure");
      }

      return actualRename(oldPath, newPath);
    });

    const error = await failureMessage(generateImagesFromWorkspace({ rootDir: root }));

    expect(error).toContain("simulated directory install failure");
    expect(error).toContain("previous generated output was restored");
    expect(await generatedFileNames(root)).toEqual(oldNames);
    for (const fileName of oldNames) {
      expect(
        await readFile(path.join(root, GENERATED_IMAGE_WORKSPACE_DIRECTORY, fileName)),
      ).toEqual(oldFiles.get(fileName));
    }
    await expectNoTemporaryImageDirectories(root);
  });

  it("fails when the required T021 media manifest is missing", async () => {
    const root = await createWorkspace();

    const message = await failureMessage(generateImagesFromWorkspace({ rootDir: root }));

    expect(message).toContain("The required media manifest src/content/media.ts is missing");
    expect(message).toContain("T021 must author it");
    await expectNoGeneratedDirectory(root);
  });

  it("succeeds with zero images for an existing empty manifest without creating the generated directory", async () => {
    const root = await createWorkspace();
    await writeManifest(root, []);

    const summary = await generateImagesFromWorkspace({ rootDir: root });

    expect(summary.manifest).toEqual({
      status: "present",
      source: "src/content/media.ts",
    });
    expect(summary.imageCount).toBe(0);
    expect(summary.skippedNonImageCount).toBe(0);
    expect(summary.derivativeCount).toBe(0);
    expect(summary.assets).toEqual([]);
    await expectNoGeneratedDirectory(root);
  });

  it("validates bounded concurrency options", async () => {
    const root = await createWorkspace();

    for (const concurrency of [0, -1, 1.5, Number.NaN]) {
      const message = await failureMessage(
        generateImagesFromWorkspace({ rootDir: root, concurrency }),
      );
      expect(message).toContain("Concurrency must be a positive integer");
    }

    await expect(
      generateResponsiveImages({ rootDir: root, assets: [], concurrency: 0 }),
    ).rejects.toBeInstanceOf(ImagePipelineError);
  });
});

describe("interrupted responsive image transaction recovery", () => {
  it("recovers a crash before moving previous output without touching source or sibling data", async () => {
    const root = await createWorkspace();
    const imagesRoot = imagesRootDirectory(root);
    await writeFile(path.join(imagesRoot, "source-image.png"), "source-bytes", "utf8");
    await writeFile(path.join(imagesRoot, ".gitkeep"), "", "utf8");
    const unrelatedDirectory = path.join(root, "public", "media", "video");
    await mkdir(unrelatedDirectory, { recursive: true });
    await writeFile(path.join(unrelatedDirectory, "keep.mp4"), "unrelated-video", "utf8");
    const siblingImageDirectory = path.join(imagesRoot, "unrelated-sibling");
    await mkdir(siblingImageDirectory, { recursive: true });
    await writeFile(path.join(siblingImageDirectory, "keep.txt"), "sibling-data", "utf8");

    const previousFiles = ["old-16.avif", "old-16.webp"];
    const expectedFiles = ["new-16.avif", "new-16.webp"];
    const transaction = await createTransactionFixture(root, {
      state: "initialized",
      previousExisted: true,
      expectedFiles,
      previousFiles,
      generatedFiles: previousFiles,
      generatedPrefix: "old",
      stagingFiles: ["new-16.avif"],
      stagingPrefix: "partial",
    });

    const result = await recoverInterruptedImageTransactions({ rootDir: root });

    expect(result.recoveredTransactionCount).toBe(1);
    expect(await readFixtureFiles(generatedDirectoryPath(root))).toEqual({
      "old-16.avif": "old:old-16.avif",
      "old-16.webp": "old:old-16.webp",
    });
    await expect(pathExists(transaction.transactionDirectory)).resolves.toBe(false);
    await expect(pathExists(path.join(imagesRoot, "generated", "new-16.avif"))).resolves.toBe(
      false,
    );
    expect(await readFile(path.join(imagesRoot, "source-image.png"), "utf8")).toBe("source-bytes");
    expect(await readFile(path.join(imagesRoot, ".gitkeep"), "utf8")).toBe("");
    expect(await readFile(path.join(unrelatedDirectory, "keep.mp4"), "utf8")).toBe(
      "unrelated-video",
    );
    expect(await readFile(path.join(siblingImageDirectory, "keep.txt"), "utf8")).toBe(
      "sibling-data",
    );
  });

  it("restores the previous output when old output was moved to backup but installation did not complete", async () => {
    const root = await createWorkspace();
    const previousFiles = ["old-16.avif", "old-16.png", "old-16.webp"];
    const expectedFiles = ["new-16.avif", "new-16.png", "new-16.webp"];
    const transaction = await createTransactionFixture(root, {
      state: "previous-moved",
      previousExisted: true,
      expectedFiles,
      previousFiles,
      backupFiles: previousFiles,
      backupPrefix: "backup",
      stagingFiles: expectedFiles,
      stagingPrefix: "staged",
    });

    const result = await recoverInterruptedImageTransactions({ rootDir: root });

    expect(result.recoveredTransactionCount).toBe(1);
    expect(await readFixtureFiles(generatedDirectoryPath(root))).toEqual({
      "old-16.avif": "backup:old-16.avif",
      "old-16.png": "backup:old-16.png",
      "old-16.webp": "backup:old-16.webp",
    });
    await expect(pathExists(transaction.transactionDirectory)).resolves.toBe(false);
  });

  it("retains a complete newly installed output when the journal still records previous-moved", async () => {
    const root = await createWorkspace();
    const previousFiles = ["old-32.avif", "old-32.webp"];
    const expectedFiles = ["new-32.avif", "new-32.webp"];
    const transaction = await createTransactionFixture(root, {
      state: "previous-moved",
      previousExisted: true,
      expectedFiles,
      previousFiles,
      generatedFiles: expectedFiles,
      generatedPrefix: "installed-new",
      backupFiles: previousFiles,
      backupPrefix: "old-backup",
    });

    await recoverInterruptedImageTransactions({ rootDir: root });

    expect(await readFixtureFiles(generatedDirectoryPath(root))).toEqual({
      "new-32.avif": "installed-new:new-32.avif",
      "new-32.webp": "installed-new:new-32.webp",
    });
    await expect(pathExists(transaction.transactionDirectory)).resolves.toBe(false);
  });

  it("retains committed output and removes an obsolete backup after installation was recorded", async () => {
    const root = await createWorkspace();
    const previousFiles = ["old-16.avif", "old-16.webp"];
    const expectedFiles = ["new-16.avif", "new-16.webp"];
    const transaction = await createTransactionFixture(root, {
      state: "committed",
      previousExisted: true,
      expectedFiles,
      previousFiles,
      generatedFiles: expectedFiles,
      generatedPrefix: "committed-new",
      backupFiles: previousFiles,
      backupPrefix: "old-backup",
    });

    await recoverInterruptedImageTransactions({ rootDir: root });

    expect(await readFixtureFiles(generatedDirectoryPath(root))).toEqual({
      "new-16.avif": "committed-new:new-16.avif",
      "new-16.webp": "committed-new:new-16.webp",
    });
    await expect(pathExists(transaction.transactionDirectory)).resolves.toBe(false);
  });

  it("finishes cleanup of a partially removed backup for a committed transaction", async () => {
    const root = await createWorkspace();
    const previousFiles = ["old-16.avif", "old-16.png", "old-16.webp"];
    const expectedFiles = ["new-16.avif", "new-16.png", "new-16.webp"];
    const transaction = await createTransactionFixture(root, {
      state: "committed",
      previousExisted: true,
      expectedFiles,
      previousFiles,
      generatedFiles: expectedFiles,
      generatedPrefix: "committed-new",
      backupFiles: [previousFiles[0] as string],
      backupPrefix: "remaining-backup",
    });

    await recoverInterruptedImageTransactions({ rootDir: root });

    expect(await readFixtureFiles(generatedDirectoryPath(root))).toEqual({
      "new-16.avif": "committed-new:new-16.avif",
      "new-16.png": "committed-new:new-16.png",
      "new-16.webp": "committed-new:new-16.webp",
    });
    await expect(pathExists(transaction.transactionDirectory)).resolves.toBe(false);
  });

  it("restores previous output for an uncommitted empty-manifest replacement", async () => {
    const initializedRoot = await createWorkspace();
    const initializedFiles = ["old-16.avif", "old-16.webp"];
    const initializedTransaction = await createTransactionFixture(initializedRoot, {
      state: "initialized",
      previousExisted: true,
      desiredEmpty: true,
      expectedFiles: [],
      previousFiles: initializedFiles,
      generatedFiles: initializedFiles,
      generatedPrefix: "empty-initialized-previous",
    });

    await recoverInterruptedImageTransactions({ rootDir: initializedRoot });

    expect(await readFixtureFiles(generatedDirectoryPath(initializedRoot))).toEqual({
      "old-16.avif": "empty-initialized-previous:old-16.avif",
      "old-16.webp": "empty-initialized-previous:old-16.webp",
    });
    await expect(pathExists(initializedTransaction.transactionDirectory)).resolves.toBe(false);

    for (const state of ["previous-moved", "installed"] as const) {
      const root = await createWorkspace();
      const previousFiles = ["old-16.avif", "old-16.webp"];
      const transaction = await createTransactionFixture(root, {
        state,
        previousExisted: true,
        desiredEmpty: true,
        expectedFiles: [],
        previousFiles,
        backupFiles: previousFiles,
        backupPrefix: "empty-uncommitted-backup",
      });

      await recoverInterruptedImageTransactions({ rootDir: root });

      expect(await readFixtureFiles(generatedDirectoryPath(root))).toEqual({
        "old-16.avif": "empty-uncommitted-backup:old-16.avif",
        "old-16.webp": "empty-uncommitted-backup:old-16.webp",
      });
      await expect(pathExists(transaction.transactionDirectory)).resolves.toBe(false);
    }
  });

  it("completes an interrupted rollback of an uncommitted empty-manifest replacement idempotently", async () => {
    for (const state of ["previous-moved", "installed"] as const) {
      const root = await createWorkspace();
      const previousFiles = ["old-16.avif", "old-16.webp"];
      const transaction = await createTransactionFixture(root, {
        state,
        previousExisted: true,
        desiredEmpty: true,
        expectedFiles: [],
        previousFiles,
        generatedFiles: previousFiles,
        generatedPrefix: "restored-previous",
      });
      const restoredOutput = await readFixtureFiles(generatedDirectoryPath(root));

      const first = await recoverInterruptedImageTransactions({ rootDir: root });
      expect(first.recoveredTransactionCount).toBe(1);
      expect(await readFixtureFiles(generatedDirectoryPath(root))).toEqual({
        "old-16.avif": "restored-previous:old-16.avif",
        "old-16.webp": "restored-previous:old-16.webp",
      });
      expect(restoredOutput).toEqual({
        "old-16.avif": "restored-previous:old-16.avif",
        "old-16.webp": "restored-previous:old-16.webp",
      });
      await expect(pathExists(transaction.transactionDirectory)).resolves.toBe(false);
      await expectNoTemporaryImageDirectories(root);

      const second = await recoverInterruptedImageTransactions({ rootDir: root });
      expect(second.recoveredTransactionCount).toBe(0);
      expect(await readFixtureFiles(generatedDirectoryPath(root))).toEqual(restoredOutput);
      await expectNoTemporaryImageDirectories(root);
    }

    const mismatchedRoot = await createWorkspace();
    const mismatchTransaction = await createTransactionFixture(mismatchedRoot, {
      state: "previous-moved",
      previousExisted: true,
      desiredEmpty: true,
      expectedFiles: [],
      previousFiles: ["old-16.avif", "old-16.webp"],
      generatedFiles: ["unexpected.avif"],
      generatedPrefix: "unexpected",
    });
    const mismatchBefore = await readFixtureFiles(generatedDirectoryPath(mismatchedRoot));
    const mismatchMessage = await failureMessage(
      recoverInterruptedImageTransactions({ rootDir: mismatchedRoot }),
    );
    expect(mismatchMessage).toContain("does not match the recorded previous output");
    expect(await readFixtureFiles(generatedDirectoryPath(mismatchedRoot))).toEqual(mismatchBefore);
    await expect(pathExists(mismatchTransaction.transactionDirectory)).resolves.toBe(true);

    const conflictingRoot = await createWorkspace();
    const conflictTransaction = await createTransactionFixture(conflictingRoot, {
      state: "installed",
      previousExisted: true,
      desiredEmpty: true,
      expectedFiles: [],
      previousFiles: ["old-16.avif", "old-16.webp"],
      generatedFiles: ["old-16.avif", "old-16.webp"],
      generatedPrefix: "restored",
      backupFiles: ["old-16.avif", "old-16.webp"],
      backupPrefix: "still-backed-up",
    });
    const conflictBefore = await readFixtureFiles(generatedDirectoryPath(conflictingRoot));
    const conflictMessage = await failureMessage(
      recoverInterruptedImageTransactions({ rootDir: conflictingRoot }),
    );
    expect(conflictMessage).toContain("both generated output");
    expect(conflictMessage).toContain("exist");
    expect(await readFixtureFiles(generatedDirectoryPath(conflictingRoot))).toEqual(conflictBefore);
    await expect(pathExists(conflictTransaction.transactionDirectory)).resolves.toBe(true);
  });

  it("retains an empty committed replacement and removes its previous backup", async () => {
    const root = await createWorkspace();
    const previousFiles = ["old-16.avif", "old-16.webp"];
    const transaction = await createTransactionFixture(root, {
      state: "committed",
      previousExisted: true,
      desiredEmpty: true,
      expectedFiles: [],
      previousFiles,
      backupFiles: [previousFiles[0] as string],
      backupPrefix: "empty-committed-backup",
    });

    await recoverInterruptedImageTransactions({ rootDir: root });

    await expect(pathExists(generatedDirectoryPath(root))).resolves.toBe(false);
    await expect(pathExists(transaction.transactionDirectory)).resolves.toBe(false);
  });

  it("handles first-generation interruption before and after staged installation", async () => {
    const preInstallRoot = await createWorkspace();
    const expectedFiles = ["first-16.avif", "first-16.webp"];
    const preInstall = await createTransactionFixture(preInstallRoot, {
      state: "initialized",
      previousExisted: false,
      expectedFiles,
      stagingFiles: ["first-16.avif"],
      stagingPrefix: "partial",
    });

    await recoverInterruptedImageTransactions({ rootDir: preInstallRoot });

    await expect(pathExists(generatedDirectoryPath(preInstallRoot))).resolves.toBe(false);
    await expect(pathExists(preInstall.transactionDirectory)).resolves.toBe(false);

    const postInstallRoot = await createWorkspace();
    const postInstall = await createTransactionFixture(postInstallRoot, {
      state: "initialized",
      previousExisted: false,
      expectedFiles,
      generatedFiles: expectedFiles,
      generatedPrefix: "first-installed",
    });

    await recoverInterruptedImageTransactions({ rootDir: postInstallRoot });

    expect(await readFixtureFiles(generatedDirectoryPath(postInstallRoot))).toEqual({
      "first-16.avif": "first-installed:first-16.avif",
      "first-16.webp": "first-installed:first-16.webp",
    });
    await expect(pathExists(postInstall.transactionDirectory)).resolves.toBe(false);
  });

  it("keeps repeated recovery idempotent after a transaction has been resolved", async () => {
    const root = await createWorkspace();
    const previousFiles = ["old-16.avif", "old-16.webp"];
    const expectedFiles = ["new-16.avif", "new-16.webp"];
    await createTransactionFixture(root, {
      state: "previous-moved",
      previousExisted: true,
      expectedFiles,
      previousFiles,
      backupFiles: previousFiles,
      backupPrefix: "backup",
      stagingFiles: expectedFiles,
      stagingPrefix: "staged",
    });

    const first = await recoverInterruptedImageTransactions({ rootDir: root });
    const afterFirst = await readFixtureFiles(generatedDirectoryPath(root));
    const second = await recoverInterruptedImageTransactions({ rootDir: root });

    expect(first.recoveredTransactionCount).toBe(1);
    expect(second.recoveredTransactionCount).toBe(0);
    expect(await readFixtureFiles(generatedDirectoryPath(root))).toEqual(afterFirst);
    expect(
      (await readdir(imagesRootDirectory(root))).filter((entry) =>
        entry.startsWith(".t016-images-"),
      ),
    ).toEqual([]);
  });

  it("fails closed and preserves all candidates when a transaction journal is malformed", async () => {
    const root = await createWorkspace();
    const transaction = await createTransactionFixture(root, {
      state: "previous-moved",
      previousExisted: true,
      expectedFiles: ["new-16.avif"],
      previousFiles: ["old-16.avif"],
      journalRaw: "{ this is not valid json\n",
      backupFiles: ["old-16.avif"],
      backupPrefix: "malformed-backup",
      stagingFiles: ["new-16.avif"],
      stagingPrefix: "malformed-staging",
    });

    const message = await failureMessage(recoverInterruptedImageTransactions({ rootDir: root }));

    expect(message).toContain("could not be parsed");
    expect(message).toContain(transaction.journalPath);
    expect(message).toContain("preserved");
    expect(await readFile(transaction.journalPath, "utf8")).toBe("{ this is not valid json\n");
    expect(await readFixtureFiles(path.join(transaction.transactionDirectory, "backup"))).toEqual({
      "old-16.avif": "malformed-backup:old-16.avif",
    });
    expect(await readFixtureFiles(path.join(transaction.transactionDirectory, "staging"))).toEqual({
      "new-16.avif": "malformed-staging:new-16.avif",
    });
    await expect(pathExists(generatedDirectoryPath(root))).resolves.toBe(false);
  });

  it("fails closed when journal transaction id and directory name do not match", async () => {
    const root = await createWorkspace();
    const transaction = await createTransactionFixture(root, {
      journalTransactionId: randomUUID(),
      state: "previous-moved",
      previousExisted: true,
      expectedFiles: ["new-16.avif"],
      previousFiles: ["old-16.avif"],
      backupFiles: ["old-16.avif"],
      backupPrefix: "mismatch-backup",
    });
    const journalBefore = await readFile(transaction.journalPath, "utf8");

    const message = await failureMessage(recoverInterruptedImageTransactions({ rootDir: root }));

    expect(message).toContain("transaction id does not match its directory name");
    expect(await readFile(transaction.journalPath, "utf8")).toBe(journalBefore);
    expect(await readFixtureFiles(path.join(transaction.transactionDirectory, "backup"))).toEqual({
      "old-16.avif": "mismatch-backup:old-16.avif",
    });
    await expect(pathExists(generatedDirectoryPath(root))).resolves.toBe(false);
  });

  it("fails closed for a symlinked transaction directory or backup directory", async () => {
    const symlinkRoot = await createWorkspace();
    const externalTransaction = await trackDirectory(
      await mkdtemp(path.join(tmpdir(), "t016-external-transaction-")),
    );
    await writeFile(path.join(externalTransaction, "journal.json"), "external", "utf8");
    const transactionId = randomUUID();
    const transactionLink = path.join(
      imagesRootDirectory(symlinkRoot),
      `.t016-images-transaction-${transactionId}`,
    );
    await symlink(externalTransaction, transactionLink, "dir");

    const transactionMessage = await failureMessage(
      recoverInterruptedImageTransactions({ rootDir: symlinkRoot }),
    );

    expect(transactionMessage).toContain("must not traverse a symbolic link");
    expect(transactionMessage).toContain(transactionLink);
    expect((await lstat(transactionLink)).isSymbolicLink()).toBe(true);
    expect(await readFile(path.join(externalTransaction, "journal.json"), "utf8")).toBe("external");

    const backupRoot = await createWorkspace();
    const externalBackup = await trackDirectory(
      await mkdtemp(path.join(tmpdir(), "t016-external-backup-")),
    );
    await writeFile(path.join(externalBackup, "old-16.avif"), "external-old", "utf8");
    const transaction = await createTransactionFixture(backupRoot, {
      state: "previous-moved",
      previousExisted: true,
      expectedFiles: ["new-16.avif"],
      previousFiles: ["old-16.avif"],
      stagingFiles: ["new-16.avif"],
      stagingPrefix: "staged",
    });
    const backupLink = path.join(transaction.transactionDirectory, "backup");
    await symlink(externalBackup, backupLink, "dir");

    const backupMessage = await failureMessage(
      recoverInterruptedImageTransactions({ rootDir: backupRoot }),
    );

    expect(backupMessage).toContain(
      "Temporary generated image backup directory must not traverse a symbolic link",
    );
    expect(backupMessage).toContain(backupLink);
    expect((await lstat(backupLink)).isSymbolicLink()).toBe(true);
    expect(await readFile(path.join(externalBackup, "old-16.avif"), "utf8")).toBe("external-old");
    await expect(pathExists(transaction.journalPath)).resolves.toBe(true);
    await expect(pathExists(path.join(transaction.transactionDirectory, "staging"))).resolves.toBe(
      true,
    );
  });

  it("fails closed when a transaction contains an unexpected child entry", async () => {
    const root = await createWorkspace();
    const transaction = await createTransactionFixture(root, {
      state: "previous-moved",
      previousExisted: true,
      expectedFiles: ["new-16.avif"],
      previousFiles: ["old-16.avif"],
      backupFiles: ["old-16.avif"],
      backupPrefix: "backup",
    });
    const unexpectedPath = path.join(transaction.transactionDirectory, "unexpected.txt");
    await writeFile(unexpectedPath, "unexpected-content", "utf8");
    const journalBefore = await readFile(transaction.journalPath, "utf8");

    const message = await failureMessage(recoverInterruptedImageTransactions({ rootDir: root }));

    expect(message).toContain("contains unexpected entries");
    expect(message).toContain(unexpectedPath);
    expect(await readFile(unexpectedPath, "utf8")).toBe("unexpected-content");
    expect(await readFile(transaction.journalPath, "utf8")).toBe(journalBefore);
    expect(await readFixtureFiles(path.join(transaction.transactionDirectory, "backup"))).toEqual({
      "old-16.avif": "backup:old-16.avif",
    });
  });

  it("fails closed when the required previous-output backup is missing", async () => {
    const root = await createWorkspace();
    const transaction = await createTransactionFixture(root, {
      state: "previous-moved",
      previousExisted: true,
      expectedFiles: ["new-16.avif"],
      previousFiles: ["old-16.avif"],
      stagingFiles: ["new-16.avif"],
      stagingPrefix: "staged",
    });
    const journalBefore = await readFile(transaction.journalPath, "utf8");

    const message = await failureMessage(recoverInterruptedImageTransactions({ rootDir: root }));

    expect(message).toContain("required previous-output backup is missing");
    expect(message).toContain(path.join(transaction.transactionDirectory, "backup"));
    expect(await readFile(transaction.journalPath, "utf8")).toBe(journalBefore);
    expect(await readFixtureFiles(path.join(transaction.transactionDirectory, "staging"))).toEqual({
      "new-16.avif": "staged:new-16.avif",
    });
    await expect(pathExists(generatedDirectoryPath(root))).resolves.toBe(false);

    const installedRoot = await createWorkspace();
    const installedTransaction = await createTransactionFixture(installedRoot, {
      state: "installed",
      previousExisted: true,
      expectedFiles: ["new-16.avif"],
      previousFiles: ["old-16.avif"],
      generatedFiles: ["new-16.avif"],
      generatedPrefix: "installed-new",
    });
    const installedJournalBefore = await readFile(installedTransaction.journalPath, "utf8");

    const installedMessage = await failureMessage(
      recoverInterruptedImageTransactions({ rootDir: installedRoot }),
    );

    expect(installedMessage).toContain("required previous-output backup is missing");
    expect(installedMessage).toContain(
      path.join(installedTransaction.transactionDirectory, "backup"),
    );
    expect(await readFile(installedTransaction.journalPath, "utf8")).toBe(installedJournalBefore);
    expect(await readFixtureFiles(generatedDirectoryPath(installedRoot))).toEqual({
      "new-16.avif": "installed-new:new-16.avif",
    });
  });

  it("fails closed when installed or staged output is incomplete", async () => {
    const installedStateRoot = await createWorkspace();
    const installedStateTransaction = await createTransactionFixture(installedStateRoot, {
      state: "installed",
      previousExisted: true,
      expectedFiles: ["new-16.avif", "new-16.webp"],
      previousFiles: ["old-16.avif"],
      generatedFiles: ["new-16.avif"],
      generatedPrefix: "partial-installed-state",
      backupFiles: ["old-16.avif"],
      backupPrefix: "old-backup",
    });

    const installedStateMessage = await failureMessage(
      recoverInterruptedImageTransactions({ rootDir: installedStateRoot }),
    );

    expect(installedStateMessage).toContain("installed generated output");
    expect(installedStateMessage).toContain("missing or incomplete");
    expect(await readFixtureFiles(generatedDirectoryPath(installedStateRoot))).toEqual({
      "new-16.avif": "partial-installed-state:new-16.avif",
    });
    expect(
      await readFixtureFiles(path.join(installedStateTransaction.transactionDirectory, "backup")),
    ).toEqual({ "old-16.avif": "old-backup:old-16.avif" });
    await expect(pathExists(installedStateTransaction.journalPath)).resolves.toBe(true);

    const committedRoot = await createWorkspace();
    const committedTransaction = await createTransactionFixture(committedRoot, {
      state: "committed",
      previousExisted: true,
      expectedFiles: ["new-16.avif", "new-16.webp"],
      previousFiles: ["old-16.avif"],
      generatedFiles: ["new-16.avif"],
      generatedPrefix: "partial-new",
      backupFiles: ["old-16.avif"],
      backupPrefix: "old-backup",
    });

    const committedMessage = await failureMessage(
      recoverInterruptedImageTransactions({ rootDir: committedRoot }),
    );

    expect(committedMessage).toContain("generated output");
    expect(committedMessage).toContain("missing or does not match the committed expected file set");
    expect(await readFixtureFiles(generatedDirectoryPath(committedRoot))).toEqual({
      "new-16.avif": "partial-new:new-16.avif",
    });
    expect(
      await readFixtureFiles(path.join(committedTransaction.transactionDirectory, "backup")),
    ).toEqual({ "old-16.avif": "old-backup:old-16.avif" });

    const installedRoot = await createWorkspace();
    const installedTransaction = await createTransactionFixture(installedRoot, {
      state: "previous-moved",
      previousExisted: true,
      expectedFiles: ["new-16.avif", "new-16.webp"],
      previousFiles: ["old-16.avif"],
      generatedFiles: ["new-16.avif"],
      generatedPrefix: "partial-installed",
      backupFiles: ["old-16.avif"],
      backupPrefix: "old-backup",
    });

    const installedMessage = await failureMessage(
      recoverInterruptedImageTransactions({ rootDir: installedRoot }),
    );

    expect(installedMessage).toContain("does not match the expected or recorded previous file set");
    expect(await readFixtureFiles(generatedDirectoryPath(installedRoot))).toEqual({
      "new-16.avif": "partial-installed:new-16.avif",
    });
    expect(
      await readFixtureFiles(path.join(installedTransaction.transactionDirectory, "backup")),
    ).toEqual({ "old-16.avif": "old-backup:old-16.avif" });
    await expect(pathExists(installedTransaction.journalPath)).resolves.toBe(true);
  });

  it("preserves and reports legacy unjournaled temporary directories", async () => {
    const root = await createWorkspace();
    const imagesRoot = imagesRootDirectory(root);
    const legacyStaging = path.join(imagesRoot, ".t016-images-staging-123-legacy");
    const legacyBackup = path.join(imagesRoot, ".t016-images-backup-456-legacy");
    await mkdir(legacyStaging, { recursive: true });
    await mkdir(legacyBackup, { recursive: true });
    await writeFile(path.join(legacyStaging, "legacy-staged.avif"), "legacy-staged", "utf8");
    await writeFile(path.join(legacyBackup, "legacy-old.avif"), "legacy-old", "utf8");

    const recoveryMessage = await failureMessage(
      recoverInterruptedImageTransactions({ rootDir: root }),
    );

    expect(recoveryMessage).toContain(
      "Unjournaled or unrecognized responsive image temporary artifacts",
    );
    expect(recoveryMessage).toContain(legacyStaging);
    expect(recoveryMessage).toContain(legacyBackup);
    expect(await readFile(path.join(legacyStaging, "legacy-staged.avif"), "utf8")).toBe(
      "legacy-staged",
    );
    expect(await readFile(path.join(legacyBackup, "legacy-old.avif"), "utf8")).toBe("legacy-old");
    await expect(pathExists(path.join(imagesRoot, ".t016-images-lock"))).resolves.toBe(false);

    const generationRoot = await createWorkspace();
    await writeManifest(generationRoot, []);
    const invalidTransactionDirectory = path.join(
      imagesRootDirectory(generationRoot),
      ".t016-images-transaction-not-a-uuid",
    );
    await mkdir(invalidTransactionDirectory, { recursive: true });
    await writeFile(path.join(invalidTransactionDirectory, "keep.txt"), "keep", "utf8");

    const generationMessage = await failureMessage(
      generateImagesFromWorkspace({ rootDir: generationRoot }),
    );

    expect(generationMessage).toContain(
      "Unjournaled or unrecognized responsive image temporary artifacts",
    );
    expect(generationMessage).toContain(invalidTransactionDirectory);
    expect(await readFile(path.join(invalidTransactionDirectory, "keep.txt"), "utf8")).toBe("keep");
  });

  it("does not treat an active generator transaction as abandoned", async () => {
    const root = await createWorkspace();
    const oldSourcePath = "/media/images/concurrent-old.png";
    const newSourcePath = "/media/images/concurrent-new.png";
    await writePublicImage(root, oldSourcePath, await createPng(16, 16));
    await writePublicImage(root, newSourcePath, await createPng(32, 32));
    await writeManifest(root, [
      createImageAsset({
        id: "concurrent-old",
        path: oldSourcePath,
        width: 16,
        height: 16,
      }),
    ]);
    await generateImagesFromWorkspace({ rootDir: root });
    const oldNames = await generatedFileNames(root);
    const oldFiles = new Map<string, Buffer>();
    for (const fileName of oldNames) {
      oldFiles.set(fileName, await readFile(path.join(generatedDirectoryPath(root), fileName)));
    }

    await writeManifest(root, [
      createImageAsset({
        id: "concurrent-new",
        path: newSourcePath,
        width: 32,
        height: 32,
      }),
    ]);

    let paused = false;
    let releaseGate: (() => void) | undefined;
    const gate = new Promise<void>((resolve) => {
      releaseGate = resolve;
    });
    let signalAtGate: (() => void) | undefined;
    const atGate = new Promise<void>((resolve) => {
      signalAtGate = resolve;
    });

    vi.mocked(fsRename).mockImplementation(async (oldPath, newPath) => {
      if (
        !paused &&
        String(newPath).includes(`${path.sep}staging${path.sep}`) &&
        String(newPath).endsWith(".webp")
      ) {
        paused = true;
        signalAtGate?.();
        await gate;
      }

      return actualRename(oldPath, newPath);
    });

    const firstInvocation = generateImagesFromWorkspace({ rootDir: root, concurrency: 1 });
    await atGate;

    let secondMessage = "";
    let generatedNamesWhileActive: readonly string[] = [];
    const generatedWhileActive = new Map<string, Buffer>();
    try {
      generatedNamesWhileActive = await generatedFileNames(root);
      for (const fileName of generatedNamesWhileActive) {
        generatedWhileActive.set(
          fileName,
          await readFile(path.join(generatedDirectoryPath(root), fileName)),
        );
      }
      secondMessage = await failureMessage(generateImagesFromWorkspace({ rootDir: root }));
      expect(
        (await readdir(imagesRootDirectory(root))).some((entry) =>
          entry.startsWith(".t016-images-transaction-"),
        ),
      ).toBe(true);
      expect(await pathExists(path.join(imagesRootDirectory(root), ".t016-images-lock"))).toBe(
        true,
      );
    } finally {
      releaseGate?.();
    }

    const firstSummary = await firstInvocation;

    expect(secondMessage).toContain("Another responsive image generation process");
    expect(generatedNamesWhileActive).toEqual(oldNames);
    for (const fileName of oldNames) {
      expect(generatedWhileActive.get(fileName)).toEqual(oldFiles.get(fileName));
    }
    expect(firstSummary.derivativeCount).toBe(3);
    expect(await generatedFileNames(root)).toEqual([
      "concurrent-new-32.avif",
      "concurrent-new-32.png",
      "concurrent-new-32.webp",
    ]);
    await expectNoTemporaryImageDirectories(root);
  });

  it("fails closed on a stale lock, preserves the transaction, and recovers after manual lock removal", async () => {
    const root = await createWorkspace();
    const deadPid = await spawnExitedProcessPid();
    const lockPath = await writeGenerationLock(root, { pid: deadPid });
    const lockBefore = await readFile(lockPath, "utf8");
    const previousFiles = ["old-16.avif", "old-16.webp"];
    const expectedFiles = ["new-16.avif", "new-16.webp"];
    const transaction = await createTransactionFixture(root, {
      state: "previous-moved",
      previousExisted: true,
      expectedFiles,
      previousFiles,
      backupFiles: previousFiles,
      backupPrefix: "stale-owner-backup",
      stagingFiles: expectedFiles,
      stagingPrefix: "stale-owner-staging",
    });
    const journalBefore = await readFile(transaction.journalPath, "utf8");

    const message = await failureMessage(recoverInterruptedImageTransactions({ rootDir: root }));

    expect(message).toContain("Stale image generation lock");
    expect(message).toContain(`pid ${deadPid}`);
    expect(message).toContain("Automatic stale-lock reclamation is disabled");
    expect(message).toContain("remove");
    expect(message).toContain(lockPath);
    expect(await readFile(lockPath, "utf8")).toBe(lockBefore);
    expect(await readFile(transaction.journalPath, "utf8")).toBe(journalBefore);
    expect(await readFixtureFiles(path.join(transaction.transactionDirectory, "backup"))).toEqual({
      "old-16.avif": "stale-owner-backup:old-16.avif",
      "old-16.webp": "stale-owner-backup:old-16.webp",
    });
    expect(await readFixtureFiles(path.join(transaction.transactionDirectory, "staging"))).toEqual({
      "new-16.avif": "stale-owner-staging:new-16.avif",
      "new-16.webp": "stale-owner-staging:new-16.webp",
    });
    await expect(pathExists(generatedDirectoryPath(root))).resolves.toBe(false);
    expect(await lockCandidateEntries(root)).toEqual([]);

    await unlink(lockPath);
    const result = await recoverInterruptedImageTransactions({ rootDir: root });

    expect(result.recoveredTransactionCount).toBe(1);
    expect(await readFixtureFiles(generatedDirectoryPath(root))).toEqual({
      "old-16.avif": "stale-owner-backup:old-16.avif",
      "old-16.webp": "stale-owner-backup:old-16.webp",
    });
    await expect(pathExists(lockPath)).resolves.toBe(false);
    await expect(pathExists(transaction.transactionDirectory)).resolves.toBe(false);
  });

  it("recovers automatically on the next generator invocation after the stale lock is removed manually", async () => {
    const root = await createWorkspace();
    const oldSourcePath = "/media/images/automatic-old.png";
    const newSourcePath = "/media/images/automatic-new.png";
    const oldSourceBytes = await createPng(16, 16);
    const newSourceBytes = await createPng(32, 32);
    await writePublicImage(root, oldSourcePath, oldSourceBytes);
    await writePublicImage(root, newSourcePath, newSourceBytes);
    await writeManifest(root, [
      createImageAsset({
        id: "automatic-old",
        path: oldSourcePath,
        width: 16,
        height: 16,
      }),
    ]);
    await generateImagesFromWorkspace({ rootDir: root });
    const oldNames = await generatedFileNames(root);

    const newFiles = [
      "/media/images/generated/automatic-new-32.avif",
      "/media/images/generated/automatic-new-32.webp",
      "/media/images/generated/automatic-new-32.png",
    ];
    const expectedNewNames = newFiles.map((url) => path.posix.basename(url)).sort();
    const transactionId = randomUUID();
    const transactionDirectory = path.join(
      imagesRootDirectory(root),
      `.t016-images-transaction-${transactionId}`,
    );
    await mkdir(transactionDirectory, { recursive: true });
    await writeFile(
      path.join(transactionDirectory, "journal.json"),
      `${JSON.stringify(
        {
          version: 1,
          transactionId,
          state: "previous-moved",
          previousExisted: true,
          desiredEmpty: false,
          expectedFiles: expectedNewNames,
          previousFiles: oldNames,
        },
        null,
        2,
      )}\n`,
      "utf8",
    );
    await fsRename(generatedDirectoryPath(root), path.join(transactionDirectory, "backup"));
    await writeFixtureFiles(
      path.join(transactionDirectory, "staging"),
      ["automatic-new-32.avif"],
      "partial-staging",
    );
    const deadPid = await spawnExitedProcessPid();
    const staleLockPath = await writeGenerationLock(root, { pid: deadPid });
    const staleLockBefore = await readFile(staleLockPath, "utf8");

    const manifestPath = await writeManifest(root, [
      createImageAsset({
        id: "automatic-new",
        path: newSourcePath,
        width: 32,
        height: 32,
      }),
    ]);
    const manifestBefore = await readFile(manifestPath, "utf8");

    const staleMessage = await failureMessage(generateImagesFromWorkspace({ rootDir: root }));
    expect(staleMessage).toContain("Stale image generation lock");
    expect(await readFile(staleLockPath, "utf8")).toBe(staleLockBefore);
    await expect(pathExists(transactionDirectory)).resolves.toBe(true);
    await expect(pathExists(generatedDirectoryPath(root))).resolves.toBe(false);

    await unlink(staleLockPath);
    const summary = await generateImagesFromWorkspace({ rootDir: root });

    expect(summary.imageCount).toBe(1);
    expect(summary.derivativeCount).toBe(3);
    expect(summary.assets[0]?.files).toEqual(newFiles);
    expect(await generatedFileNames(root)).toEqual(expectedNewNames);
    expect(await readFile(manifestPath, "utf8")).toBe(manifestBefore);
    expect(await readFile(absolutePublicFile(root, oldSourcePath))).toEqual(oldSourceBytes);
    expect(await readFile(absolutePublicFile(root, newSourcePath))).toEqual(newSourceBytes);
    await expect(pathExists(transactionDirectory)).resolves.toBe(false);
    await expectNoTemporaryImageDirectories(root);

    const secondSummary = await generateImagesFromWorkspace({ rootDir: root });
    expect(secondSummary).toEqual(summary);
    expect(await generatedFileNames(root)).toEqual(expectedNewNames);
    await expectNoTemporaryImageDirectories(root);
  });

  it("returns non-zero and prevents Next.js through the shared wrapper when recovery fails", async () => {
    const root = await createWorkspace();
    const transaction = await createTransactionFixture(root, {
      state: "previous-moved",
      previousExisted: true,
      expectedFiles: ["new-16.avif"],
      previousFiles: ["old-16.avif"],
      journalRaw: "{ malformed journal\n",
      backupFiles: ["old-16.avif"],
      backupPrefix: "wrapper-backup",
    });
    const runnerCalls: string[] = [];
    const logs: string[] = [];
    const modules = createCompleteProductionModules();

    const outcome = await runValidatedNext({
      nextArgs: ["build"],
      mode: "preview",
      validate: async (mode) => ({
        mode,
        discoveredModuleCount: modules.length,
        result: validateContentModules(modules, mode),
      }),
      runner: {
        async run() {
          runnerCalls.push("next");
          return { type: "exit", code: 0 };
        },
      },
      env: {},
      cwd: root,
      log: (line) => logs.push(line),
    });

    expect(outcome).toEqual({ type: "exit", code: 1 });
    expect(runnerCalls).toEqual([]);
    expect(logs.some((line) => line.includes("Responsive image generation failed:"))).toBe(true);
    expect(logs).toContain("Next.js was not started because responsive image generation failed.");
    expect(await readFile(transaction.journalPath, "utf8")).toBe("{ malformed journal\n");
    expect(await readFixtureFiles(path.join(transaction.transactionDirectory, "backup"))).toEqual({
      "old-16.avif": "wrapper-backup:old-16.avif",
    });

    const errors: string[] = [];
    const exitCode = await runGenerateImagesCli([], {
      rootDir: root,
      log: () => undefined,
      error: (line) => errors.push(line),
    });
    expect(exitCode).toBe(1);
    expect(errors.join("\n")).toContain("Image generation failed");
  });
});

describe("responsive image generation lock safety", () => {
  it("fails closed and removes a partial candidate when writing the lock candidate fails", async () => {
    const root = await createWorkspace();
    vi.mocked(writeFile).mockImplementationOnce(async (file) => {
      const targetPath = String(file);
      expect(targetPath).toContain(".t016-images-lock-candidate-");
      await actualWriteFile(targetPath, "partial lock candidate", "utf8");
      throw Object.assign(new Error("simulated candidate write failure"), { code: "EIO" });
    });

    const message = await failureMessage(recoverInterruptedImageTransactions({ rootDir: root }));

    expect(message).toContain("Unable to write image generation lock candidate");
    expect(message).toContain("simulated candidate write failure");
    await expect(
      pathExists(path.join(imagesRootDirectory(root), ".t016-images-lock")),
    ).resolves.toBe(false);
    expect(await lockCandidateEntries(root)).toEqual([]);
  });

  it("fails clearly without fallback when atomic hard-link publication is unsupported", async () => {
    const root = await createWorkspace();
    const transaction = await createTransactionFixture(root, {
      state: "initialized",
      previousExisted: true,
      expectedFiles: ["new-16.avif"],
      previousFiles: ["old-16.avif"],
      generatedFiles: ["old-16.avif"],
      generatedPrefix: "previous",
    });
    vi.mocked(fsLink).mockRejectedValueOnce(
      Object.assign(new Error("simulated unsupported hard-link operation"), { code: "ENOSYS" }),
    );

    const message = await failureMessage(recoverInterruptedImageTransactions({ rootDir: root }));

    expect(message).toContain("Unable to atomically publish image generation lock");
    expect(message).toContain("exclusive hard-link creation");
    expect(message).toContain("simulated unsupported hard-link operation");
    expect(message).toContain("Refusing to fall back to an unsafe non-atomic lock protocol");
    await expect(
      pathExists(path.join(imagesRootDirectory(root), ".t016-images-lock")),
    ).resolves.toBe(false);
    expect(await lockCandidateEntries(root)).toEqual([]);
    expect(await readFile(transaction.journalPath, "utf8")).toContain('"state": "initialized"');
    expect(await readFixtureFiles(generatedDirectoryPath(root))).toEqual({
      "old-16.avif": "previous:old-16.avif",
    });
  });

  it("preserves malformed final locks for manual inspection without leaving candidates", async () => {
    const root = await createWorkspace();
    const lockPath = path.join(imagesRootDirectory(root), ".t016-images-lock");
    await writeFile(lockPath, "{ malformed lock content\n", "utf8");

    const parseMessage = await failureMessage(
      recoverInterruptedImageTransactions({ rootDir: root }),
    );

    expect(parseMessage).toContain("could not be parsed");
    expect(parseMessage).toContain("automatic removal is disabled");
    expect(parseMessage).toContain("preserved for manual inspection");
    expect(await readFile(lockPath, "utf8")).toBe("{ malformed lock content\n");
    expect(await lockCandidateEntries(root)).toEqual([]);

    const ownershipRoot = await createWorkspace();
    const ownershipLockPath = path.join(imagesRootDirectory(ownershipRoot), ".t016-images-lock");
    const malformedOwnership = `${JSON.stringify(
      {
        version: 1,
        token: "not-a-uuid",
        pid: 123,
        hostname: hostname(),
        createdAt: new Date().toISOString(),
      },
      null,
      2,
    )}\n`;
    await writeFile(ownershipLockPath, malformedOwnership, "utf8");

    const ownershipMessage = await failureMessage(
      recoverInterruptedImageTransactions({ rootDir: ownershipRoot }),
    );

    expect(ownershipMessage).toContain("unsupported or malformed ownership metadata");
    expect(ownershipMessage).toContain("preserved for manual inspection");
    expect(await readFile(ownershipLockPath, "utf8")).toBe(malformedOwnership);
    expect(await lockCandidateEntries(ownershipRoot)).toEqual([]);
  });

  it("ignores leftover lock candidates as harmless artifacts during recovery", async () => {
    const root = await createWorkspace();
    const candidatePath = path.join(
      imagesRootDirectory(root),
      `.t016-images-lock-candidate-${randomUUID()}`,
    );
    await writeFile(candidatePath, "partial lock candidate", "utf8");
    const previousFiles = ["old-16.avif", "old-16.webp"];
    const transaction = await createTransactionFixture(root, {
      state: "initialized",
      previousExisted: true,
      expectedFiles: ["new-16.avif", "new-16.webp"],
      previousFiles,
      generatedFiles: previousFiles,
      generatedPrefix: "previous",
    });

    const result = await recoverInterruptedImageTransactions({ rootDir: root });

    expect(result.recoveredTransactionCount).toBe(1);
    expect(await readFixtureFiles(generatedDirectoryPath(root))).toEqual({
      "old-16.avif": "previous:old-16.avif",
      "old-16.webp": "previous:old-16.webp",
    });
    await expect(pathExists(transaction.transactionDirectory)).resolves.toBe(false);
    expect(await readFile(candidatePath, "utf8")).toBe("partial lock candidate");
    expect(await lockCandidateEntries(root)).toEqual([path.basename(candidatePath)]);
    await expect(
      pathExists(path.join(imagesRootDirectory(root), ".t016-images-lock")),
    ).resolves.toBe(false);
  });
});

describe("responsive image generation lock process concurrency", () => {
  it("allows exactly one of two independent processes racing for an absent lock to enter", async () => {
    const root = await createWorkspace();
    const firstWorker = spawnLockWorker(root, "lock-once");
    const secondWorker = spawnLockWorker(root, "lock-once");
    await Promise.all([
      firstWorker.waitForEvent("ready", 1),
      secondWorker.waitForEvent("ready", 1),
    ]);

    firstWorker.send("go");
    secondWorker.send("go");

    const abortController = new AbortController();
    const winner = await Promise.race([
      firstWorker
        .waitForEvent("entered", 1, abortController.signal)
        .then(() => ({ active: firstWorker, blocked: secondWorker })),
      secondWorker
        .waitForEvent("entered", 1, abortController.signal)
        .then(() => ({ active: secondWorker, blocked: firstWorker })),
    ]);
    abortController.abort();

    const blockedFailure = await winner.blocked.waitForEvent("failed", 1);
    expect(blockedFailure.message).toContain("Another responsive image generation process");
    expect(blockedFailure.message).toContain(`pid ${winner.active.child.pid}`);
    const lockPath = path.join(imagesRootDirectory(root), ".t016-images-lock");
    const lockOwner = JSON.parse(await readFile(lockPath, "utf8")) as {
      readonly pid: number;
      readonly token: string;
    };
    expect(lockOwner.pid).toBe(winner.active.child.pid);
    expect(lockOwner.token).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
    expect(await lockCandidateEntries(root)).toEqual([]);

    winner.active.send("release");
    await winner.active.waitForEvent("released", 1);
    const [activeExit, blockedExit] = await Promise.all([
      winner.active.waitForExit(),
      winner.blocked.waitForExit(),
    ]);
    expect(activeExit).toMatchObject({ code: 0, signal: null, stderr: "" });
    expect(blockedExit).toMatchObject({ code: 0, signal: null, stderr: "" });
    await expect(pathExists(lockPath)).resolves.toBe(false);
    await expectNoTemporaryImageDirectories(root);
  }, 20_000);

  it("makes two independent processes fail closed on the same stale lock without removing it", async () => {
    const root = await createWorkspace();
    const deadPid = await spawnExitedProcessPid();
    const lockPath = await writeGenerationLock(root, { pid: deadPid });
    const lockBefore = await readFile(lockPath, "utf8");
    const previousFiles = ["old-16.avif", "old-16.webp"];
    const transaction = await createTransactionFixture(root, {
      state: "previous-moved",
      previousExisted: true,
      expectedFiles: ["new-16.avif", "new-16.webp"],
      previousFiles,
      backupFiles: previousFiles,
      backupPrefix: "stale-process-backup",
      stagingFiles: ["new-16.avif", "new-16.webp"],
      stagingPrefix: "stale-process-staging",
    });
    const journalBefore = await readFile(transaction.journalPath, "utf8");

    const firstWorker = spawnLockWorker(root, "lock-once");
    const secondWorker = spawnLockWorker(root, "lock-once");
    await Promise.all([
      firstWorker.waitForEvent("ready", 1),
      secondWorker.waitForEvent("ready", 1),
    ]);
    firstWorker.send("go");
    secondWorker.send("go");

    const [firstFailure, secondFailure] = await Promise.all([
      firstWorker.waitForEvent("failed", 1),
      secondWorker.waitForEvent("failed", 1),
    ]);
    for (const failure of [firstFailure, secondFailure]) {
      expect(failure.message).toContain("Stale image generation lock");
      expect(failure.message).toContain("Automatic stale-lock reclamation is disabled");
      expect(failure.message).toContain(lockPath);
    }

    const [firstExit, secondExit] = await Promise.all([
      firstWorker.waitForExit(),
      secondWorker.waitForExit(),
    ]);
    expect(firstExit.code).toBe(0);
    expect(secondExit.code).toBe(0);
    expect(await readFile(lockPath, "utf8")).toBe(lockBefore);
    expect(await readFile(transaction.journalPath, "utf8")).toBe(journalBefore);
    expect(await readFixtureFiles(path.join(transaction.transactionDirectory, "backup"))).toEqual({
      "old-16.avif": "stale-process-backup:old-16.avif",
      "old-16.webp": "stale-process-backup:old-16.webp",
    });
    expect(await readFixtureFiles(path.join(transaction.transactionDirectory, "staging"))).toEqual({
      "new-16.avif": "stale-process-staging:new-16.avif",
      "new-16.webp": "stale-process-staging:new-16.webp",
    });
    await expect(pathExists(generatedDirectoryPath(root))).resolves.toBe(false);
    expect(await lockCandidateEntries(root)).toEqual([]);
  }, 20_000);

  it("lets a second independent process acquire only after the owner completes and releases", async () => {
    const root = await createWorkspace();
    const lockPath = path.join(imagesRootDirectory(root), ".t016-images-lock");
    const ownerWorker = spawnLockWorker(root, "lock-once");
    await ownerWorker.waitForEvent("ready", 1);
    ownerWorker.send("go");
    await ownerWorker.waitForEvent("entered", 1);

    const challengerWorker = spawnLockWorker(root, "lock-retry");
    await challengerWorker.waitForEvent("ready", 1);
    challengerWorker.send("go");
    const firstAttemptFailure = await challengerWorker.waitForEvent("failed", 1);
    expect(firstAttemptFailure.message).toContain("Another responsive image generation process");
    const ownerLock = JSON.parse(await readFile(lockPath, "utf8")) as { readonly pid: number };
    expect(ownerLock.pid).toBe(ownerWorker.child.pid);
    await challengerWorker.waitForEvent("ready", 2);

    ownerWorker.send("release");
    await ownerWorker.waitForEvent("released", 1);
    const ownerExit = await ownerWorker.waitForExit();
    expect(ownerExit).toMatchObject({ code: 0, signal: null, stderr: "" });
    await expect(pathExists(lockPath)).resolves.toBe(false);

    challengerWorker.send("go");
    await challengerWorker.waitForEvent("entered", 2);
    const challengerLock = JSON.parse(await readFile(lockPath, "utf8")) as { readonly pid: number };
    expect(challengerLock.pid).toBe(challengerWorker.child.pid);
    challengerWorker.send("release");
    await challengerWorker.waitForEvent("released", 2);
    const challengerExit = await challengerWorker.waitForExit();
    expect(challengerExit).toMatchObject({ code: 0, signal: null, stderr: "" });
    await expect(pathExists(lockPath)).resolves.toBe(false);
    await expectNoTemporaryImageDirectories(root);
  }, 20_000);

  it("prevents another independent process from recovering or modifying an owned active transaction", async () => {
    const root = await createWorkspace();
    const previousFiles = ["old-16.avif", "old-16.webp"];
    const transaction = await createTransactionFixture(root, {
      state: "previous-moved",
      previousExisted: true,
      expectedFiles: ["new-16.avif", "new-16.webp"],
      previousFiles,
      backupFiles: previousFiles,
      backupPrefix: "active-process-backup",
      stagingFiles: ["new-16.avif", "new-16.webp"],
      stagingPrefix: "active-process-staging",
    });
    const journalBefore = await readFile(transaction.journalPath, "utf8");
    const backupBefore = await readFixtureFiles(
      path.join(transaction.transactionDirectory, "backup"),
    );
    const stagingBefore = await readFixtureFiles(
      path.join(transaction.transactionDirectory, "staging"),
    );

    const ownerWorker = spawnLockWorker(root, "lock-once");
    await ownerWorker.waitForEvent("ready", 1);
    ownerWorker.send("go");
    await ownerWorker.waitForEvent("entered", 1);
    const lockPath = path.join(imagesRootDirectory(root), ".t016-images-lock");
    const ownerLock = JSON.parse(await readFile(lockPath, "utf8")) as { readonly pid: number };
    expect(ownerLock.pid).toBe(ownerWorker.child.pid);

    const recoveryWorker = spawnLockWorker(root, "recover");
    await recoveryWorker.waitForEvent("ready", 1);
    recoveryWorker.send("go");
    const recoveryFailure = await recoveryWorker.waitForEvent("failed", 1);
    expect(recoveryFailure.message).toContain("Another responsive image generation process");
    expect(recoveryFailure.message).toContain(`pid ${ownerWorker.child.pid}`);
    const recoveryExit = await recoveryWorker.waitForExit();
    expect(recoveryExit).toMatchObject({ code: 0, signal: null, stderr: "" });

    await expect(pathExists(transaction.transactionDirectory)).resolves.toBe(true);
    expect(await readFile(transaction.journalPath, "utf8")).toBe(journalBefore);
    expect(await readFixtureFiles(path.join(transaction.transactionDirectory, "backup"))).toEqual(
      backupBefore,
    );
    expect(await readFixtureFiles(path.join(transaction.transactionDirectory, "staging"))).toEqual(
      stagingBefore,
    );
    await expect(pathExists(generatedDirectoryPath(root))).resolves.toBe(false);
    await expect(pathExists(lockPath)).resolves.toBe(true);

    ownerWorker.send("release");
    await ownerWorker.waitForEvent("released", 1);
    const ownerExit = await ownerWorker.waitForExit();
    expect(ownerExit).toMatchObject({ code: 0, signal: null, stderr: "" });
    await expect(pathExists(lockPath)).resolves.toBe(false);

    const recoveryResult = await recoverInterruptedImageTransactions({ rootDir: root });
    expect(recoveryResult.recoveredTransactionCount).toBe(1);
    expect(await readFixtureFiles(generatedDirectoryPath(root))).toEqual({
      "old-16.avif": "active-process-backup:old-16.avif",
      "old-16.webp": "active-process-backup:old-16.webp",
    });
    await expect(pathExists(transaction.transactionDirectory)).resolves.toBe(false);
  }, 20_000);

  it("refuses to remove a replaced lock with different ownership on release", async () => {
    const root = await createWorkspace();
    const lockPath = path.join(imagesRootDirectory(root), ".t016-images-lock");
    const ownerWorker = spawnLockWorker(root, "lock-once");
    await ownerWorker.waitForEvent("ready", 1);
    ownerWorker.send("go");
    await ownerWorker.waitForEvent("entered", 1);

    await unlink(lockPath);
    const replacementOwner = {
      version: 1,
      token: randomUUID(),
      pid: process.pid,
      hostname: hostname(),
      createdAt: new Date().toISOString(),
    };
    const replacementRaw = `${JSON.stringify(replacementOwner, null, 2)}\n`;
    await writeFile(lockPath, replacementRaw, "utf8");

    ownerWorker.send("release");
    const releaseFailure = await ownerWorker.waitForEvent("failed", 1);
    expect(releaseFailure.message).toContain("lock ownership changed");
    expect(releaseFailure.message).toContain("refusing to remove");
    expect(releaseFailure.message).toContain(lockPath);
    expect(await readFile(lockPath, "utf8")).toBe(replacementRaw);
    const exit = await ownerWorker.waitForExit();
    expect(exit).toMatchObject({ code: 0, signal: null, stderr: "" });
  }, 20_000);

  it("leaves no final lock when a process terminates before atomic publication", async () => {
    const root = await createWorkspace();
    const result = await runCrashAtLink(root, "before-publication");

    expect(result.code).toBeNull();
    expect(result.signal).toBe("SIGKILL");
    const lockPath = path.join(imagesRootDirectory(root), ".t016-images-lock");
    await expect(pathExists(lockPath)).resolves.toBe(false);
    const candidates = await lockCandidateEntries(root);
    expect(candidates).toHaveLength(1);
    const candidateRaw = await readFile(
      path.join(imagesRootDirectory(root), candidates[0] as string),
      "utf8",
    );
    const candidateOwner = JSON.parse(candidateRaw) as {
      readonly version: number;
      readonly token: string;
      readonly pid: number;
      readonly hostname: string;
      readonly createdAt: string;
    };
    expect(candidateOwner.version).toBe(1);
    expect(candidateOwner.token).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
    expect(candidateOwner.pid).toBeGreaterThan(0);
    expect(candidateOwner.hostname).toBe(hostname());
    expect(Number.isNaN(Date.parse(candidateOwner.createdAt))).toBe(false);

    const recoveryResult = await recoverInterruptedImageTransactions({ rootDir: root });
    expect(recoveryResult.recoveredTransactionCount).toBe(0);
    await expect(pathExists(lockPath)).resolves.toBe(false);
    expect(await lockCandidateEntries(root)).toEqual(candidates);
  }, 20_000);

  it("leaves a complete parseable stale lock when a process terminates after publication", async () => {
    const root = await createWorkspace();
    const result = await runCrashAtLink(root, "after-publication");

    expect(result.code).toBeNull();
    expect(result.signal).toBe("SIGKILL");
    const lockPath = path.join(imagesRootDirectory(root), ".t016-images-lock");
    const lockRaw = await readFile(lockPath, "utf8");
    const lockOwner = JSON.parse(lockRaw) as {
      readonly version: number;
      readonly token: string;
      readonly pid: number;
      readonly hostname: string;
      readonly createdAt: string;
    };
    expect(lockOwner.version).toBe(1);
    expect(lockOwner.token).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
    expect(lockOwner.pid).toBeGreaterThan(0);
    expect(lockOwner.hostname).toBe(hostname());
    expect(Number.isNaN(Date.parse(lockOwner.createdAt))).toBe(false);
    const candidates = await lockCandidateEntries(root);
    expect(candidates).toHaveLength(1);
    expect(
      await readFile(path.join(imagesRootDirectory(root), candidates[0] as string), "utf8"),
    ).toBe(lockRaw);

    const staleMessage = await failureMessage(
      recoverInterruptedImageTransactions({ rootDir: root }),
    );
    expect(staleMessage).toContain("Stale image generation lock");
    expect(staleMessage).toContain("Automatic stale-lock reclamation is disabled");
    expect(await readFile(lockPath, "utf8")).toBe(lockRaw);
    expect(await lockCandidateEntries(root)).toEqual(candidates);

    await unlink(lockPath);
    const recoveryResult = await recoverInterruptedImageTransactions({ rootDir: root });
    expect(recoveryResult.recoveredTransactionCount).toBe(0);
    await expect(pathExists(lockPath)).resolves.toBe(false);
    expect(await lockCandidateEntries(root)).toEqual(candidates);
  }, 20_000);
});

describe("generate-images CLI", () => {
  it("fails clearly when the required T021 media manifest is missing", async () => {
    const root = await createWorkspace();
    const logs: string[] = [];
    const errors: string[] = [];

    const exitCode = await runGenerateImagesCli([], {
      rootDir: root,
      log: (line) => logs.push(line),
      error: (line) => errors.push(line),
    });

    expect(exitCode).toBe(1);
    expect(logs).toEqual([]);
    const errorOutput = errors.join("\n");
    expect(errorOutput).toContain("Image generation failed");
    expect(errorOutput).toContain("The required media manifest src/content/media.ts is missing");
    expect(errorOutput).toContain("T021 must author it");
    await expectNoGeneratedDirectory(root);
  });

  it("succeeds with zero assets and no generated directory for an empty manifest", async () => {
    const root = await createWorkspace();
    const manifestPath = await writeManifest(root, []);
    const manifestBefore = await readFile(manifestPath, "utf8");
    const logs: string[] = [];
    const errors: string[] = [];

    const exitCode = await runGenerateImagesCli([], {
      rootDir: root,
      log: (line) => logs.push(line),
      error: (line) => errors.push(line),
    });

    expect(exitCode).toBe(0);
    expect(errors).toEqual([]);
    const output = logs.join("\n");
    expect(output).toContain("Media manifest: src/content/media.ts\n");
    expect(output).toContain("Image assets processed: 0");
    expect(output).toContain("Non-image media assets skipped: 0");
    expect(output).toContain("Derivatives generated: 0");
    expect(output).toContain(
      `Generated directory: ${GENERATED_IMAGE_WORKSPACE_DIRECTORY} (not created)`,
    );
    expect(await readFile(manifestPath, "utf8")).toBe(manifestBefore);
    await expectNoGeneratedDirectory(root);
  });

  it("returns documented exit codes for invalid arguments and failed generation", async () => {
    const root = await createWorkspace();
    const errors: string[] = [];
    const logs: string[] = [];

    const invalidArgs = await runGenerateImagesCli(["--unexpected"], {
      rootDir: root,
      log: (line) => logs.push(line),
      error: (line) => errors.push(line),
    });
    expect(invalidArgs).toBe(2);
    expect(errors.join("\n")).toContain("Usage: tsx scripts/generate-images.ts");
    expect(errors.join("\n")).toContain("Unexpected arguments");

    errors.length = 0;
    await writeRawManifest(root, JSON.stringify({ not: "an array" }));
    const failed = await runGenerateImagesCli([], {
      rootDir: root,
      log: (line) => logs.push(line),
      error: (line) => errors.push(line),
    });
    expect(failed).toBe(1);
    expect(errors.join("\n")).toContain("Image generation failed");
    expect(errors.join("\n")).toContain("must default-export an array");
  });

  it("prints a concise summary for a valid manifest without modifying it", async () => {
    const root = await createWorkspace();
    await writePublicImage(root, "/media/images/cli-sample.png", await createPng(16, 16));
    const manifestPath = await writeManifest(root, [
      createImageAsset({
        id: "cli-sample",
        path: "/media/images/cli-sample.png",
        width: 16,
        height: 16,
      }),
    ]);
    const manifestBefore = await readFile(manifestPath, "utf8");
    const logs: string[] = [];
    const errors: string[] = [];

    const exitCode = await runGenerateImagesCli([], {
      rootDir: root,
      log: (line) => logs.push(line),
      error: (line) => errors.push(line),
    });

    expect(exitCode).toBe(0);
    expect(errors).toEqual([]);
    const output = logs.join("\n");
    expect(output).toContain("Media manifest: src/content/media.ts\n");
    expect(output).toContain("Image assets processed: 1");
    expect(output).toContain("Non-image media assets skipped: 0");
    expect(output).toContain("Derivatives generated: 3");
    expect(output).toContain(`Generated directory: ${GENERATED_IMAGE_WORKSPACE_DIRECTORY}`);
    expect(await readFile(manifestPath, "utf8")).toBe(manifestBefore);
  });

  it("works end to end through the actual tsx CLI process", async () => {
    const projectRoot = process.cwd();
    const tsxBinary = path.join(projectRoot, "node_modules", ".bin", "tsx");
    const tsconfigPath = path.join(projectRoot, "tsconfig.json");
    const generatorScript = path.join(projectRoot, "scripts", "generate-images.ts");
    const root = await createWorkspace();
    await writePublicImage(root, "/media/images/subprocess-sample.png", await createPng(16, 16));
    await writeManifest(root, [
      createImageAsset({
        id: "subprocess-sample",
        path: "/media/images/subprocess-sample.png",
        width: 16,
        height: 16,
      }),
    ]);

    const result = await runTestProcess(tsxBinary, ["--tsconfig", tsconfigPath, generatorScript], {
      cwd: root,
    });

    expect(result.code).toBe(0);
    expect(result.signal).toBeNull();
    expect(result.stdout).toContain("Media manifest: src/content/media.ts");
    expect(result.stdout).toContain("Image assets processed: 1");
    expect(result.stdout).toContain("Derivatives generated: 3");
    expect(result.stderr).toBe("");
    expect(await generatedFileNames(root)).toEqual([
      "subprocess-sample-16.avif",
      "subprocess-sample-16.png",
      "subprocess-sample-16.webp",
    ]);
  });

  it("fails through the actual tsx CLI process when the manifest is missing", async () => {
    const projectRoot = process.cwd();
    const tsxBinary = path.join(projectRoot, "node_modules", ".bin", "tsx");
    const tsconfigPath = path.join(projectRoot, "tsconfig.json");
    const generatorScript = path.join(projectRoot, "scripts", "generate-images.ts");
    const root = await createWorkspace();

    const result = await runTestProcess(tsxBinary, ["--tsconfig", tsconfigPath, generatorScript], {
      cwd: root,
    });

    expect(result.code).toBe(1);
    expect(result.signal).toBeNull();
    expect(result.stdout).toBe("");
    expect(result.stderr).toContain("Image generation failed");
    expect(result.stderr).toContain("The required media manifest src/content/media.ts is missing");
    expect(result.stderr).toContain("T021 must author it");
    await expectNoGeneratedDirectory(root);
  });
});
