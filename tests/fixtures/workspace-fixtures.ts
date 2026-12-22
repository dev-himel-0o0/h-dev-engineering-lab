import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { ContentModuleInput } from "@/lib/content-validation";
import { createCompleteProductionModules } from "./content-fixtures";

export async function createTemporaryWorkspace(prefix = "t013-workspace-"): Promise<string> {
  const root = await mkdtemp(path.join(tmpdir(), prefix));
  await mkdir(path.join(root, "src", "content"), { recursive: true });
  return root;
}

export async function removeTemporaryWorkspaces(roots: readonly string[]): Promise<void> {
  await Promise.all(roots.map((root) => rm(root, { recursive: true, force: true })));
}

export async function writeWorkspaceFile(
  root: string,
  relativePath: string,
  contents: string,
): Promise<void> {
  const destination = path.join(root, relativePath);
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, contents, "utf8");
}

export async function writeContentModulesToWorkspace(
  root: string,
  modules: readonly ContentModuleInput[] = createCompleteProductionModules(),
): Promise<void> {
  for (const contentModule of modules) {
    await writeWorkspaceFile(
      root,
      contentModule.source,
      `export default ${JSON.stringify(contentModule.value)};\n`,
    );
  }
}

export async function writeFakeNextBinary(root: string): Promise<void> {
  const destination = path.join(root, "node_modules", ".bin", "next");
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(
    destination,
    `#!/usr/bin/env node
const fs = require("node:fs");
const recordPath = process.env.FAKE_NEXT_RECORD_PATH;
if (recordPath !== undefined) {
  fs.writeFileSync(
    recordPath,
    JSON.stringify({
      args: process.argv.slice(2),
      mode: process.env.CONTENT_VALIDATION_MODE ?? null,
      cwd: process.cwd(),
    }),
    "utf8",
  );
}
const exitCode = Number(process.env.FAKE_NEXT_EXIT_CODE ?? "0");
process.exit(Number.isInteger(exitCode) ? exitCode : 1);
`,
    "utf8",
  );
  await chmod(destination, 0o755);
}
