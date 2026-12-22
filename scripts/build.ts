import { pathToFileURL } from "node:url";
import type { ValidationMode } from "@/content/schema";
import { parseContentValidationMode } from "@/lib/content-validation";
import { validateWorkspaceContent } from "./content-loader";
import type { WorkspaceValidator } from "./validated-next";
import { applyProcessOutcome, nodeProcessRunner } from "./process-runner";
import type { ProcessOutcome, ProcessRunner } from "./process-runner";
import { runValidatedNext } from "./validated-next";

export type EnvironmentValues = Readonly<Record<string, string | undefined>>;

export interface BuildModeSuccess {
  readonly ok: true;
  readonly mode: ValidationMode;
  readonly source: "cli" | "vercel" | "cli+vercel";
}

export interface BuildModeFailure {
  readonly ok: false;
  readonly exitCode: 2;
  readonly message: string;
}

export type BuildModeResolution = BuildModeSuccess | BuildModeFailure;

type OptionalModeResolution =
  | { readonly state: "absent" }
  | { readonly state: "mode"; readonly mode: ValidationMode }
  | { readonly state: "error"; readonly message: string };

function parseCliMode(argv: readonly string[]): OptionalModeResolution {
  if (argv.length === 0) {
    return { state: "absent" };
  }

  if (argv.length !== 2 || argv[0] !== "--mode" || argv[1] === undefined) {
    return {
      state: "error",
      message:
        "Build mode arguments must be exactly: --mode <local-development|preview|production-release>.",
    };
  }

  try {
    return { state: "mode", mode: parseContentValidationMode(argv[1]) };
  } catch (error) {
    return {
      state: "error",
      message: error instanceof Error ? error.message : String(error),
    };
  }
}

function parseVercelMode(env: EnvironmentValues): OptionalModeResolution {
  const vercel = env.VERCEL;
  const vercelEnv = env.VERCEL_ENV;

  if (vercel === undefined && vercelEnv === undefined) {
    return { state: "absent" };
  }

  if (vercel !== "1") {
    return {
      state: "error",
      message:
        "Vercel build context is incomplete or invalid: VERCEL must be exactly 1 and VERCEL_ENV must identify preview or production.",
    };
  }

  if (vercelEnv === "preview") {
    return { state: "mode", mode: "preview" };
  }

  if (vercelEnv === "production") {
    return { state: "mode", mode: "production-release" };
  }

  return {
    state: "error",
    message:
      "Unsupported or missing VERCEL_ENV. Vercel builds accept only VERCEL_ENV=preview or VERCEL_ENV=production with VERCEL=1 and require system environment variables to be enabled.",
  };
}

export function resolveBuildMode(
  argv: readonly string[],
  env: EnvironmentValues,
): BuildModeResolution {
  const cli = parseCliMode(argv);
  if (cli.state === "error") {
    return { ok: false, exitCode: 2, message: cli.message };
  }

  const vercel = parseVercelMode(env);
  if (vercel.state === "error") {
    return { ok: false, exitCode: 2, message: vercel.message };
  }

  if (cli.state === "mode" && vercel.state === "mode") {
    if (cli.mode !== vercel.mode) {
      return {
        ok: false,
        exitCode: 2,
        message: `Conflicting build validation modes: CLI requested ${cli.mode}, while Vercel requested ${vercel.mode}.`,
      };
    }

    return { ok: true, mode: cli.mode, source: "cli+vercel" };
  }

  if (cli.state === "mode") {
    return { ok: true, mode: cli.mode, source: "cli" };
  }

  if (vercel.state === "mode") {
    return { ok: true, mode: vercel.mode, source: "vercel" };
  }

  return {
    ok: false,
    exitCode: 2,
    message:
      "An explicit content validation mode is required. Use npm run build -- --mode <local-development|preview|production-release>, or provide a complete Vercel VERCEL=1/VERCEL_ENV context.",
  };
}

export interface RunBuildOptions {
  readonly argv?: readonly string[];
  readonly env?: EnvironmentValues;
  readonly cwd?: string;
  readonly validate?: WorkspaceValidator;
  readonly runner?: ProcessRunner;
  readonly log?: (message: string) => void;
}

export async function runBuild(options: RunBuildOptions = {}): Promise<ProcessOutcome> {
  const argv = options.argv ?? process.argv.slice(2);
  const env = options.env ?? process.env;
  const cwd = options.cwd ?? process.cwd();
  const validate = options.validate ?? ((mode) => validateWorkspaceContent(mode, cwd));
  const runner = options.runner ?? nodeProcessRunner;
  const log = options.log ?? ((message: string) => console.log(message));
  const resolution = resolveBuildMode(argv, env);

  if (!resolution.ok) {
    log(resolution.message);
    return { type: "exit", code: resolution.exitCode };
  }

  log(`Content validation mode selected: ${resolution.mode} (${resolution.source}).`);

  return runValidatedNext({
    nextArgs: ["build"],
    mode: resolution.mode,
    validate,
    runner,
    env,
    cwd,
    log,
  });
}

function isMainModule(): boolean {
  const entry = process.argv[1];
  return entry !== undefined && import.meta.url === pathToFileURL(entry).href;
}

if (isMainModule()) {
  const outcome = await runBuild();
  applyProcessOutcome(outcome);
}
