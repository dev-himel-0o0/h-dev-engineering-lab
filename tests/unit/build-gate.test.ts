import { readFile } from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { validateContentModules } from "@/lib/content-validation";
import type { ValidationMode } from "@/content/schema";
import { nodeProcessRunner } from "../../scripts/process-runner";
import { runValidatedNext } from "../../scripts/validated-next";
import type { WorkspaceValidator } from "../../scripts/validated-next";
import type {
  ProcessOutcome,
  ProcessRunOptions,
  ProcessRunner,
} from "../../scripts/process-runner";
import { resolveBuildMode, runBuild } from "../../scripts/build";
import { runDev } from "../../scripts/dev";
import { createCompleteProductionModules } from "../fixtures/content-fixtures";
import { runTestProcess } from "../fixtures/process-fixtures";
import {
  createTemporaryWorkspace,
  removeTemporaryWorkspaces,
  writeContentModulesToWorkspace,
  writeFakeNextBinary,
  writeWorkspaceFile,
} from "../fixtures/workspace-fixtures";

interface RecordedRun {
  readonly command: string;
  readonly args: readonly string[];
  readonly options: ProcessRunOptions;
}

function createValidator(
  outcome: "success" | "failure",
  events: string[] = [],
  calls: ValidationMode[] = [],
): WorkspaceValidator {
  return async (mode) => {
    events.push(`validate:${mode}`);
    calls.push(mode);
    const modules =
      outcome === "success" && mode === "production-release"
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
  outcome: ProcessOutcome,
  events: string[] = [],
  calls: RecordedRun[] = [],
): ProcessRunner {
  return {
    async run(command, args, options) {
      events.push("run");
      calls.push({ command, args, options });
      return outcome;
    },
  };
}

let temporaryDirectories: string[] = [];

async function createTrackedWorkspace(): Promise<string> {
  const root = await createTemporaryWorkspace();
  temporaryDirectories.push(root);
  return root;
}

async function createEmptyMediaWorkspace(): Promise<string> {
  const root = await createTrackedWorkspace();
  await writeWorkspaceFile(root, "src/content/media.ts", "export default [];\n");
  return root;
}

function isolatedEnvironment(
  extra: Readonly<Record<string, string | undefined>> = {},
): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env };
  delete env.VERCEL;
  delete env.VERCEL_ENV;
  delete env.CONTENT_VALIDATION_MODE;

  for (const [key, value] of Object.entries(extra)) {
    if (value === undefined) {
      delete env[key];
    } else {
      env[key] = value;
    }
  }

  return env;
}

afterEach(async () => {
  await removeTemporaryWorkspaces(temporaryDirectories);
  temporaryDirectories = [];
});

describe("build validation mode resolution", () => {
  it("accepts explicit CLI modes", () => {
    expect(resolveBuildMode(["--mode", "local-development"], {})).toEqual({
      ok: true,
      mode: "local-development",
      source: "cli",
    });
    expect(resolveBuildMode(["--mode", "preview"], {})).toEqual({
      ok: true,
      mode: "preview",
      source: "cli",
    });
    expect(resolveBuildMode(["--mode", "production-release"], {})).toEqual({
      ok: true,
      mode: "production-release",
      source: "cli",
    });
  });

  it("maps complete Vercel contexts strictly", () => {
    expect(resolveBuildMode([], { VERCEL: "1", VERCEL_ENV: "preview" })).toEqual({
      ok: true,
      mode: "preview",
      source: "vercel",
    });
    expect(resolveBuildMode([], { VERCEL: "1", VERCEL_ENV: "production" })).toEqual({
      ok: true,
      mode: "production-release",
      source: "vercel",
    });
  });

  it("fails closed for missing, partial, invalid, and conflicting mode information", () => {
    const invalidCases: readonly {
      readonly argv: readonly string[];
      readonly env: Readonly<Record<string, string | undefined>>;
    }[] = [
      { argv: [], env: {} },
      { argv: ["--mode", "unknown"], env: {} },
      { argv: ["--mode"], env: {} },
      { argv: ["--mode", "preview", "extra"], env: {} },
      { argv: [], env: { VERCEL: "1" } },
      { argv: [], env: { VERCEL_ENV: "preview" } },
      { argv: [], env: { VERCEL: "0", VERCEL_ENV: "preview" } },
      { argv: [], env: { VERCEL: "1", VERCEL_ENV: "development" } },
      { argv: [], env: { VERCEL: "1", VERCEL_ENV: "staging" } },
      {
        argv: ["--mode", "preview"],
        env: { VERCEL: "1", VERCEL_ENV: "production" },
      },
      {
        argv: ["--mode", "preview"],
        env: { VERCEL: "1", VERCEL_ENV: "development" },
      },
      { argv: [], env: { CONTENT_VALIDATION_MODE: "production-release" } },
    ];

    for (const testCase of invalidCases) {
      const resolution = resolveBuildMode(testCase.argv, testCase.env);
      expect(resolution.ok).toBe(false);
      if (!resolution.ok) {
        expect(resolution.exitCode).toBe(2);
      }
    }
  });

  it("accepts matching CLI and Vercel modes", () => {
    expect(
      resolveBuildMode(["--mode", "preview"], {
        VERCEL: "1",
        VERCEL_ENV: "preview",
      }),
    ).toEqual({ ok: true, mode: "preview", source: "cli+vercel" });
  });
});

describe("validated build wrapper", () => {
  it("validates completely before starting Next and passes the explicit mode to the child", async () => {
    const root = await createEmptyMediaWorkspace();
    const events: string[] = [];
    const validationCalls: ValidationMode[] = [];
    const runs: RecordedRun[] = [];
    const logs: string[] = [];
    const runner = createRunner({ type: "exit", code: 0 }, events, runs);

    const outcome = await runBuild({
      argv: ["--mode", "production-release"],
      env: { VERCEL: undefined },
      cwd: root,
      validate: createValidator("success", events, validationCalls),
      runner,
      log: (line) => logs.push(line),
    });

    expect(outcome).toEqual({ type: "exit", code: 0 });
    expect(events).toEqual(["validate:production-release", "run"]);
    expect(validationCalls).toEqual(["production-release"]);
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({
      command: path.join(root, "node_modules", ".bin", "next"),
      args: ["build"],
      options: {
        cwd: root,
        env: expect.objectContaining({
          CONTENT_VALIDATION_MODE: "production-release",
        }),
      },
    });
    expect(logs.some((line) => line.includes("production-release (cli)"))).toBe(true);
    expect(logs.some((line) => line.includes("Discovered content modules:"))).toBe(true);
  });

  it("does not start Next when content validation fails", async () => {
    const events: string[] = [];
    const runs: RecordedRun[] = [];
    const logs: string[] = [];

    const outcome = await runBuild({
      argv: ["--mode", "preview"],
      env: {},
      cwd: "/workspace",
      validate: createValidator("failure", events),
      runner: createRunner({ type: "exit", code: 0 }, events, runs),
      log: (line) => logs.push(line),
    });

    expect(outcome).toEqual({ type: "exit", code: 1 });
    expect(events).toEqual(["validate:preview"]);
    expect(runs).toEqual([]);
    expect(logs.some((line) => line.includes("Next.js was not started"))).toBe(true);
  });

  it("does not start Next for invalid mode selection", async () => {
    const events: string[] = [];
    const runs: RecordedRun[] = [];

    const outcome = await runBuild({
      argv: [],
      env: {},
      cwd: "/workspace",
      validate: createValidator("success", events),
      runner: createRunner({ type: "exit", code: 0 }, events, runs),
      log: () => undefined,
    });

    expect(outcome).toEqual({ type: "exit", code: 2 });
    expect(events).toEqual([]);
    expect(runs).toEqual([]);
  });

  it("propagates the Next.js child exit code and signal outcome", async () => {
    const root = await createEmptyMediaWorkspace();
    const events: string[] = [];
    const exitOutcome = await runBuild({
      argv: ["--mode", "preview"],
      env: {},
      cwd: root,
      validate: createValidator("success", events),
      runner: createRunner({ type: "exit", code: 7 }, events),
      log: () => undefined,
    });

    expect(exitOutcome).toEqual({ type: "exit", code: 7 });

    const signalOutcome = await runBuild({
      argv: ["--mode", "preview"],
      env: {},
      cwd: root,
      validate: createValidator("success", events),
      runner: createRunner({ type: "signal", signal: "SIGTERM" }, events),
      log: () => undefined,
    });

    expect(signalOutcome).toEqual({ type: "signal", signal: "SIGTERM" });
  });

  it("maps Vercel production builds to production-release and overwrites any inherited runtime mode", async () => {
    const root = await createEmptyMediaWorkspace();
    const events: string[] = [];
    const validationCalls: ValidationMode[] = [];
    const runs: RecordedRun[] = [];

    const outcome = await runBuild({
      argv: [],
      env: {
        VERCEL: "1",
        VERCEL_ENV: "production",
        CONTENT_VALIDATION_MODE: "preview",
      },
      cwd: root,
      validate: createValidator("success", events, validationCalls),
      runner: createRunner({ type: "exit", code: 0 }, events, runs),
      log: () => undefined,
    });

    expect(outcome).toEqual({ type: "exit", code: 0 });
    expect(validationCalls).toEqual(["production-release"]);
    expect(runs[0]?.options.env?.CONTENT_VALIDATION_MODE).toBe("production-release");
  });
});

describe("validated development wrapper", () => {
  it("validates in local-development mode before starting next dev", async () => {
    const root = await createEmptyMediaWorkspace();
    const events: string[] = [];
    const validationCalls: ValidationMode[] = [];
    const runs: RecordedRun[] = [];

    const outcome = await runDev({
      argv: [],
      env: { CONTENT_VALIDATION_MODE: "production-release" },
      cwd: root,
      validate: createValidator("success", events, validationCalls),
      runner: createRunner({ type: "exit", code: 0 }, events, runs),
      log: () => undefined,
    });

    expect(outcome).toEqual({ type: "exit", code: 0 });
    expect(events).toEqual(["validate:local-development", "run"]);
    expect(validationCalls).toEqual(["local-development"]);
    expect(runs[0]).toMatchObject({
      args: ["dev"],
      options: {
        cwd: root,
        env: expect.objectContaining({
          CONTENT_VALIDATION_MODE: "local-development",
        }),
      },
    });
  });

  it("does not start next dev when local-development validation fails", async () => {
    const events: string[] = [];
    const runs: RecordedRun[] = [];

    const outcome = await runDev({
      argv: [],
      env: {},
      cwd: "/workspace",
      validate: createValidator("failure", events),
      runner: createRunner({ type: "exit", code: 0 }, events, runs),
      log: () => undefined,
    });

    expect(outcome).toEqual({ type: "exit", code: 1 });
    expect(events).toEqual(["validate:local-development"]);
    expect(runs).toEqual([]);
  });

  it("rejects --mode and --mode= arguments before starting Next", async () => {
    for (const argv of [
      ["--mode", "production-release"],
      ["--mode=preview"],
      ["--port", "3001", "--mode=local-development"],
    ]) {
      const events: string[] = [];
      const runs: RecordedRun[] = [];

      const outcome = await runDev({
        argv,
        env: {},
        cwd: "/workspace",
        validate: createValidator("success", events),
        runner: createRunner({ type: "exit", code: 0 }, events, runs),
        log: () => undefined,
      });

      expect(outcome).toEqual({ type: "exit", code: 2 });
      expect(events).toEqual([]);
      expect(runs).toEqual([]);
    }
  });

  it("forwards ordinary Next.js arguments after local-development validation", async () => {
    const root = await createEmptyMediaWorkspace();
    const events: string[] = [];
    const validationCalls: ValidationMode[] = [];
    const runs: RecordedRun[] = [];

    const outcome = await runDev({
      argv: ["--port", "3001", "--hostname", "0.0.0.0"],
      env: { CONTENT_VALIDATION_MODE: "production-release" },
      cwd: root,
      validate: createValidator("success", events, validationCalls),
      runner: createRunner({ type: "exit", code: 0 }, events, runs),
      log: () => undefined,
    });

    expect(outcome).toEqual({ type: "exit", code: 0 });
    expect(events).toEqual(["validate:local-development", "run"]);
    expect(validationCalls).toEqual(["local-development"]);
    expect(runs[0]).toMatchObject({
      args: ["dev", "--port", "3001", "--hostname", "0.0.0.0"],
      options: {
        cwd: root,
        env: expect.objectContaining({
          CONTENT_VALIDATION_MODE: "local-development",
        }),
      },
    });
  });

  it("completes validation before the runner starts and propagates a child signal", async () => {
    const root = await createEmptyMediaWorkspace();
    const events: string[] = [];
    const runs: RecordedRun[] = [];

    const outcome = await runDev({
      argv: [],
      env: {},
      cwd: root,
      validate: createValidator("success", events),
      runner: createRunner({ type: "signal", signal: "SIGINT" }, events, runs),
      log: () => undefined,
    });

    expect(events).toEqual(["validate:local-development", "run"]);
    expect(outcome).toEqual({ type: "signal", signal: "SIGINT" });
  });
});

describe("node process runner", () => {
  const cwd = process.cwd();

  it("resolves successful and non-zero child exit outcomes", async () => {
    await expect(
      nodeProcessRunner.run(process.execPath, ["-e", "process.stdout.write('ok')"], {
        cwd,
        stdio: "ignore",
      }),
    ).resolves.toEqual({ type: "exit", code: 0 });

    await expect(
      nodeProcessRunner.run(process.execPath, ["-e", "process.exit(7)"], {
        cwd,
        stdio: "ignore",
      }),
    ).resolves.toEqual({ type: "exit", code: 7 });
  });

  it.skipIf(process.platform === "win32")(
    "resolves a child signal outcome without signalling the test process",
    async () => {
      const outcome = await nodeProcessRunner.run(
        process.execPath,
        ["-e", 'process.kill(process.pid, "SIGTERM")'],
        { cwd, stdio: "ignore" },
      );

      expect(outcome).toEqual({ type: "signal", signal: "SIGTERM" });
    },
  );

  it("rejects when the executable cannot be spawned", async () => {
    const missingExecutable = path.join(cwd, "missing-t013-executable");

    await expect(
      nodeProcessRunner.run(missingExecutable, [], { cwd, stdio: "ignore" }),
    ).rejects.toMatchObject({ code: "ENOENT" });
  });
});

describe("process outcome application in isolated subprocesses", () => {
  const cwd = process.cwd();

  it("applies an exit outcome only in the isolated subprocess", async () => {
    const result = await runTestProcess(
      process.execPath,
      [
        "--input-type=module",
        "--eval",
        'import { applyProcessOutcome } from "./scripts/process-runner.ts"; applyProcessOutcome({ type: "exit", code: 7 });',
      ],
      { cwd },
    );

    expect(result.code).toBe(7);
    expect(result.signal).toBeNull();
  });

  it.skipIf(process.platform === "win32")(
    "applies a signal outcome only in the isolated subprocess",
    async () => {
      const result = await runTestProcess(
        process.execPath,
        [
          "--input-type=module",
          "--eval",
          'import { applyProcessOutcome } from "./scripts/process-runner.ts"; applyProcessOutcome({ type: "signal", signal: "SIGTERM" });',
        ],
        { cwd },
      );

      expect(result.code).toBeNull();
      expect(result.signal).toBe("SIGTERM");
    },
  );
});

describe("validated Next runner failure boundaries", () => {
  it("does not spawn Next when validation returns a failure result", async () => {
    const runs: RecordedRun[] = [];
    const logs: string[] = [];

    const outcome = await runValidatedNext({
      nextArgs: ["build"],
      mode: "preview",
      validate: createValidator("failure"),
      runner: createRunner({ type: "exit", code: 0 }, [], runs),
      env: {},
      cwd: "/workspace",
      log: (line) => logs.push(line),
    });

    expect(outcome).toEqual({ type: "exit", code: 1 });
    expect(runs).toEqual([]);
    expect(logs).toContain("Next.js was not started because content validation failed.");
  });

  it("does not spawn Next when the validator rejects", async () => {
    const runs: RecordedRun[] = [];
    const logs: string[] = [];

    const outcome = await runValidatedNext({
      nextArgs: ["build"],
      mode: "preview",
      validate: async () => {
        throw new Error("validator rejected");
      },
      runner: createRunner({ type: "exit", code: 0 }, [], runs),
      env: {},
      cwd: "/workspace",
      log: (line) => logs.push(line),
    });

    expect(outcome).toEqual({ type: "exit", code: 1 });
    expect(runs).toEqual([]);
    expect(logs).toContain("Content validation could not complete: validator rejected");
  });

  it("does not spawn Next when the validator throws before returning a promise", async () => {
    const runs: RecordedRun[] = [];
    const logs: string[] = [];

    const outcome = await runValidatedNext({
      nextArgs: ["build"],
      mode: "preview",
      validate: () => {
        throw new Error("validator threw");
      },
      runner: createRunner({ type: "exit", code: 0 }, [], runs),
      env: {},
      cwd: "/workspace",
      log: (line) => logs.push(line),
    });

    expect(outcome).toEqual({ type: "exit", code: 1 });
    expect(runs).toEqual([]);
    expect(logs).toContain("Content validation could not complete: validator threw");
  });

  it("returns a failure outcome when the Next runner rejects after validation succeeds", async () => {
    const logs: string[] = [];
    let runCalls = 0;
    const runner: ProcessRunner = {
      async run() {
        runCalls += 1;
        throw new Error("runner rejected");
      },
    };

    const outcome = await runValidatedNext({
      nextArgs: ["build"],
      mode: "preview",
      validate: createValidator("success"),
      generateImages: async () => ({ imageCount: 0, derivativeCount: 0 }),
      runner,
      env: {},
      cwd: "/workspace",
      log: (line) => logs.push(line),
    });

    expect(outcome).toEqual({ type: "exit", code: 1 });
    expect(runCalls).toBe(1);
    expect(logs).toContain("Unable to run Next.js: runner rejected");
  });
});

describe("validated wrapper process integration", () => {
  const projectRoot = process.cwd();
  const tsxBinary = path.join(projectRoot, "node_modules", ".bin", "tsx");
  const tsconfigPath = path.join(projectRoot, "tsconfig.json");
  const buildScript = path.join(projectRoot, "scripts", "build.ts");

  it("validates a complete workspace and starts the real child runner with the resolved mode", async () => {
    const root = await createTrackedWorkspace();
    await writeContentModulesToWorkspace(root);
    await writeWorkspaceFile(root, "src/content/media.ts", "export default [];\n");
    await writeFakeNextBinary(root);
    const recordPath = path.join(root, "fake-next-record.json");
    const logs: string[] = [];

    const outcome = await runBuild({
      argv: ["--mode", "production-release"],
      env: {
        FAKE_NEXT_RECORD_PATH: recordPath,
        FAKE_NEXT_EXIT_CODE: "0",
        CONTENT_VALIDATION_MODE: "preview",
      },
      cwd: root,
      log: (line) => logs.push(line),
    });

    expect(outcome).toEqual({ type: "exit", code: 0 });
    const record: unknown = JSON.parse(await readFile(recordPath, "utf8"));
    expect(record).toEqual({
      args: ["build"],
      mode: "production-release",
      cwd: root,
    });
    expect(
      logs.some((line) =>
        line.includes("Content validation mode selected: production-release (cli)."),
      ),
    ).toBe(true);
    expect(logs.some((line) => line.includes("Discovered content modules: 15"))).toBe(true);
  });

  it("propagates a non-zero fake Next exit code through the real runner", async () => {
    const root = await createTrackedWorkspace();
    await writeContentModulesToWorkspace(root);
    await writeWorkspaceFile(root, "src/content/media.ts", "export default [];\n");
    await writeFakeNextBinary(root);
    const recordPath = path.join(root, "fake-next-record.json");

    const outcome = await runBuild({
      argv: ["--mode", "preview"],
      env: {
        FAKE_NEXT_RECORD_PATH: recordPath,
        FAKE_NEXT_EXIT_CODE: "7",
      },
      cwd: root,
      log: () => undefined,
    });

    expect(outcome).toEqual({ type: "exit", code: 7 });
    const record: unknown = JSON.parse(await readFile(recordPath, "utf8"));
    expect(record).toMatchObject({ args: ["build"], mode: "preview" });
  });

  it("does not start fake Next when workspace validation fails", async () => {
    const root = await createTrackedWorkspace();
    await writeWorkspaceFile(root, "src/content/site.ts", "export default {};\n");
    await writeFakeNextBinary(root);
    const recordPath = path.join(root, "fake-next-record.json");
    const logs: string[] = [];

    const outcome = await runBuild({
      argv: ["--mode", "preview"],
      env: { FAKE_NEXT_RECORD_PATH: recordPath },
      cwd: root,
      log: (line) => logs.push(line),
    });

    expect(outcome).toEqual({ type: "exit", code: 1 });
    await expect(readFile(recordPath, "utf8")).rejects.toMatchObject({ code: "ENOENT" });
    expect(logs).toContain("Next.js was not started because content validation failed.");
  });

  it("runs the actual build wrapper process end to end without a real Next build", async () => {
    const root = await createTrackedWorkspace();
    await writeContentModulesToWorkspace(root);
    await writeWorkspaceFile(root, "src/content/media.ts", "export default [];\n");
    await writeFakeNextBinary(root);
    const recordPath = path.join(root, "fake-next-record.json");

    const result = await runTestProcess(
      tsxBinary,
      ["--tsconfig", tsconfigPath, buildScript, "--mode", "production-release"],
      {
        cwd: root,
        env: isolatedEnvironment({
          FAKE_NEXT_RECORD_PATH: recordPath,
          FAKE_NEXT_EXIT_CODE: "0",
        }),
      },
    );

    expect(result.code).toBe(0);
    expect(result.signal).toBeNull();
    expect(result.stdout).toContain("Content validation mode selected: production-release (cli).");
    expect(result.stdout).toContain("Discovered content modules: 15");
    const record: unknown = JSON.parse(await readFile(recordPath, "utf8"));
    expect(record).toEqual({
      args: ["build"],
      mode: "production-release",
      cwd: root,
    });
  });

  it("fails the actual build wrapper process on missing mode without starting Next", async () => {
    const root = await createTrackedWorkspace();
    await writeFakeNextBinary(root);
    const recordPath = path.join(root, "fake-next-record.json");

    const result = await runTestProcess(tsxBinary, ["--tsconfig", tsconfigPath, buildScript], {
      cwd: root,
      env: isolatedEnvironment({ FAKE_NEXT_RECORD_PATH: recordPath }),
    });

    expect(result.code).toBe(2);
    expect(result.signal).toBeNull();
    expect(result.stdout).toContain("An explicit content validation mode is required.");
    await expect(readFile(recordPath, "utf8")).rejects.toMatchObject({ code: "ENOENT" });
  });
});
