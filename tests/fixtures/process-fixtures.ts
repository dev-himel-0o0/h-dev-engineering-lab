import { spawn } from "node:child_process";

export interface TestProcessResult {
  readonly code: number | null;
  readonly signal: NodeJS.Signals | null;
  readonly stdout: string;
  readonly stderr: string;
}

export function runTestProcess(
  command: string,
  args: readonly string[],
  options: {
    readonly cwd: string;
    readonly env?: NodeJS.ProcessEnv;
  },
): Promise<TestProcessResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, [...args], {
      cwd: options.cwd,
      env: options.env ?? process.env,
      stdio: ["ignore", "pipe", "pipe"],
    });
    const stdout = child.stdout;
    const stderr = child.stderr;

    if (stdout === null || stderr === null) {
      reject(new Error("Expected piped stdout and stderr for test process."));
      return;
    }

    let stdoutText = "";
    let stderrText = "";

    stdout.setEncoding("utf8");
    stderr.setEncoding("utf8");
    stdout.on("data", (chunk: string) => {
      stdoutText += chunk;
    });
    stderr.on("data", (chunk: string) => {
      stderrText += chunk;
    });
    child.once("error", reject);
    child.once("close", (code, signal) => {
      resolve({ code, signal, stdout: stdoutText, stderr: stderrText });
    });
  });
}
