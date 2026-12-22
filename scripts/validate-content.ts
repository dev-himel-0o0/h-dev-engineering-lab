import { pathToFileURL } from "node:url";
import type { ValidationMode } from "@/content/schema";
import { parseContentValidationMode } from "@/lib/content-validation";
import { validateWorkspaceContent } from "./content-loader";
import { formatValidationReport } from "./validation-output";

export type CliArgumentParseResult =
  | { readonly ok: true; readonly mode: ValidationMode }
  | { readonly ok: false; readonly message: string };

const USAGE =
  "Usage: tsx scripts/validate-content.ts --mode <local-development|preview|production-release>";

export function parseValidationCliArguments(argv: readonly string[]): CliArgumentParseResult {
  if (argv.length !== 2 || argv[0] !== "--mode" || argv[1] === undefined) {
    return {
      ok: false,
      message: "Exactly one --mode <mode> argument is required.",
    };
  }

  try {
    return { ok: true, mode: parseContentValidationMode(argv[1]) };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : String(error),
    };
  }
}

export async function runValidationCli(
  argv: readonly string[],
  rootDir: string = process.cwd(),
): Promise<number> {
  const parsed = parseValidationCliArguments(argv);

  if (!parsed.ok) {
    console.error(parsed.message);
    console.error(USAGE);
    return 2;
  }

  try {
    const validation = await validateWorkspaceContent(parsed.mode, rootDir);
    console.log(formatValidationReport(validation));
    return validation.result.ok ? 0 : 1;
  } catch (error) {
    console.error(
      `Content validation could not complete: ${error instanceof Error ? error.message : String(error)}`,
    );
    return 1;
  }
}

function isMainModule(): boolean {
  const entry = process.argv[1];
  return entry !== undefined && import.meta.url === pathToFileURL(entry).href;
}

if (isMainModule()) {
  process.exitCode = await runValidationCli(process.argv.slice(2));
}
