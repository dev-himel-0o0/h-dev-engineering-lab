import { spawn } from "node:child_process";

export interface ProcessRunOptions {
  readonly cwd?: string;
  readonly env?: Readonly<Record<string, string | undefined>>;
  readonly stdio?: "inherit" | "ignore";
}

export type ProcessOutcome =
  | { readonly type: "exit"; readonly code: number }
  | { readonly type: "signal"; readonly signal: NodeJS.Signals };

export interface ProcessRunner {
  run(
    command: string,
    args: readonly string[],
    options: ProcessRunOptions,
  ): Promise<ProcessOutcome>;
}

export const nodeProcessRunner: ProcessRunner = {
  run(command, args, options) {
    return new Promise((resolve, reject) => {
      const environment: NodeJS.ProcessEnv = { ...process.env };
      for (const [key, value] of Object.entries(options.env ?? {})) {
        if (value !== undefined) {
          environment[key] = value;
        }
      }

      const child = spawn(command, [...args], {
        cwd: options.cwd,
        env: environment,
        stdio: options.stdio ?? "inherit",
      });

      child.once("error", reject);
      child.once("close", (code, signal) => {
        if (signal !== null) {
          resolve({ type: "signal", signal });
          return;
        }

        resolve({ type: "exit", code: code ?? 1 });
      });
    });
  },
};

export function applyProcessOutcome(outcome: ProcessOutcome): void {
  if (outcome.type === "signal") {
    process.kill(process.pid, outcome.signal);
    return;
  }

  process.exitCode = outcome.code;
}
