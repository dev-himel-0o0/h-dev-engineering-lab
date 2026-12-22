import { pathToFileURL } from "node:url";
import { validateWorkspaceContent } from "./content-loader";
import type { WorkspaceValidator } from "./validated-next";
import { applyProcessOutcome, nodeProcessRunner } from "./process-runner";
import type { ProcessOutcome, ProcessRunner } from "./process-runner";
import { runValidatedNext } from "./validated-next";
import type { EnvironmentValues } from "./build";

export interface RunDevOptions {
  readonly argv?: readonly string[];
  readonly env?: EnvironmentValues;
  readonly cwd?: string;
  readonly validate?: WorkspaceValidator;
  readonly runner?: ProcessRunner;
  readonly log?: (message: string) => void;
}

export async function runDev(options: RunDevOptions = {}): Promise<ProcessOutcome> {
  const argv = options.argv ?? process.argv.slice(2);
  const env = options.env ?? process.env;
  const cwd = options.cwd ?? process.cwd();
  const validate = options.validate ?? ((mode) => validateWorkspaceContent(mode, cwd));
  const runner = options.runner ?? nodeProcessRunner;
  const log = options.log ?? ((message: string) => console.log(message));

  if (argv.some((argument) => argument === "--mode" || argument.startsWith("--mode="))) {
    log(
      "The development wrapper always validates in local-development mode and rejects --mode arguments.",
    );
    return { type: "exit", code: 2 };
  }

  log("Content validation mode selected: local-development (development wrapper).");

  return runValidatedNext({
    nextArgs: ["dev", ...argv],
    mode: "local-development",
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
  const outcome = await runDev();
  applyProcessOutcome(outcome);
}
