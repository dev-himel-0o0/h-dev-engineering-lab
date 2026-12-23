import path from "node:path";
import type { ValidationMode } from "@/content/schema";
import type { ProcessOutcome, ProcessRunner } from "./process-runner";
import { formatValidationReport } from "./validation-output";
import type { WorkspaceValidationResult } from "./content-loader";
import { generateImagesFromWorkspace } from "./generate-images";

export type WorkspaceValidator = (mode: ValidationMode) => Promise<WorkspaceValidationResult>;

export interface ResponsiveImageGenerationResult {
  readonly imageCount: number;
  readonly derivativeCount: number;
}

export type ResponsiveImageGenerator = (options: {
  readonly rootDir: string;
}) => Promise<ResponsiveImageGenerationResult>;

export interface ValidatedNextOptions {
  readonly nextArgs: readonly string[];
  readonly mode: ValidationMode;
  readonly validate: WorkspaceValidator;
  readonly generateImages?: ResponsiveImageGenerator;
  readonly runner: ProcessRunner;
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly cwd: string;
  readonly log?: (message: string) => void;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export async function runValidatedNext(options: ValidatedNextOptions): Promise<ProcessOutcome> {
  const log = options.log ?? console.log;
  let validation: WorkspaceValidationResult;

  try {
    validation = await options.validate(options.mode);
  } catch (error) {
    log(`Content validation could not complete: ${errorMessage(error)}`);
    return { type: "exit", code: 1 };
  }

  log(formatValidationReport(validation));

  if (!validation.result.ok) {
    log("Next.js was not started because content validation failed.");
    return { type: "exit", code: 1 };
  }

  const generateImages = options.generateImages ?? generateImagesFromWorkspace;

  try {
    const images = await generateImages({ rootDir: options.cwd });
    log(
      `Responsive images generated: ${images.imageCount} image(s), ${images.derivativeCount} derivative(s).`,
    );
  } catch (error) {
    log(`Responsive image generation failed: ${errorMessage(error)}`);
    log("Next.js was not started because responsive image generation failed.");
    return { type: "exit", code: 1 };
  }

  const nextBinary = path.join(options.cwd, "node_modules", ".bin", "next");
  log(`Starting Next.js: next ${options.nextArgs.join(" ")}`);

  try {
    return await options.runner.run(nextBinary, options.nextArgs, {
      cwd: options.cwd,
      env: {
        ...options.env,
        CONTENT_VALIDATION_MODE: options.mode,
      },
      stdio: "inherit",
    });
  } catch (error) {
    log(`Unable to run Next.js: ${errorMessage(error)}`);
    return { type: "exit", code: 1 };
  }
}
