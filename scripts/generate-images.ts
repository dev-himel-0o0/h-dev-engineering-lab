import { randomUUID } from "node:crypto";
import { constants } from "node:fs";
import {
  access,
  link,
  lstat,
  mkdir,
  readFile,
  readdir,
  realpath,
  rename,
  rmdir,
  unlink,
  writeFile,
} from "node:fs/promises";
import { hostname } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

import sharp from "sharp";

import { ImageAssetSchema, MediaAssetSchema } from "@/content/schema";
import type { ImageAsset, ImageMimeType, MediaAsset } from "@/content/schema";
import {
  GENERATED_IMAGE_PUBLIC_DIRECTORY,
  GENERATED_IMAGE_WORKSPACE_DIRECTORY,
  getGeneratedImageFileName,
  getGeneratedImagePublicPath,
  getOutputFormatsForMimeType,
  getScaledImageHeight,
  getTargetImageWidths,
} from "@/lib/media";
import type { GeneratedImageFormat } from "@/lib/media";

const MEDIA_MANIFEST_SOURCE = "src/content/media.ts";
const DEFAULT_CONCURRENCY = 4;
const CLI_USAGE = "Usage: tsx scripts/generate-images.ts";
//
// Transaction layout: each responsive-image run uses one strictly named directory
// `.t016-images-transaction-<uuid>/` under `public/media/images/` containing only a
// `journal.json`, an optional `.journal.tmp` during atomic journal replacement, an
// optional `staging/` directory, and an optional `backup/` directory. The journal is
// replaced atomically with rename so it is consistent under process termination; no
// fsync is performed, so this is crash recovery for interrupted processes, not a
// power-loss durability guarantee. Recovery validates every path itself and never
// trusts paths or commands from the journal.
const IMAGE_TRANSACTION_PREFIX = ".t016-images-transaction-";
const IMAGE_GENERATION_LOCK_FILE_NAME = ".t016-images-lock";
const IMAGE_GENERATION_LOCK_CANDIDATE_PREFIX = ".t016-images-lock-candidate-";
const TRANSACTION_JOURNAL_FILE_NAME = "journal.json";
const TRANSACTION_JOURNAL_TEMP_FILE_NAME = ".journal.tmp";
const TRANSACTION_STAGING_DIRECTORY_NAME = "staging";
const TRANSACTION_BACKUP_DIRECTORY_NAME = "backup";
const TRANSACTION_JOURNAL_VERSION = 1;
const TRANSACTION_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SAFE_GENERATED_FILE_NAME_PATTERN = /^(?!\.\.?$)[^/\\\0]+$/;
const MAXIMUM_JOURNAL_BYTES = 1024 * 1024;
const MAXIMUM_LOCK_BYTES = 4096;

const OUTPUT_MIME_TYPES: Readonly<Record<GeneratedImageFormat, ImageMimeType>> = {
  avif: "image/avif",
  webp: "image/webp",
  jpeg: "image/jpeg",
  png: "image/png",
};

export class ImagePipelineError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImagePipelineError";
  }
}

class TransactionRecoveryRequiredError extends ImagePipelineError {
  constructor(message: string) {
    super(message);
    this.name = "ImagePipelineError";
  }
}

export interface MediaManifestMissing {
  readonly status: "missing";
  readonly source: typeof MEDIA_MANIFEST_SOURCE;
}

export interface MediaManifestPresent {
  readonly status: "present";
  readonly source: typeof MEDIA_MANIFEST_SOURCE;
  readonly assets: readonly MediaAsset[];
  readonly imageAssets: readonly ImageAsset[];
  readonly skippedNonImageCount: number;
}

export type MediaManifestLoadResult = MediaManifestMissing | MediaManifestPresent;

export interface GeneratedImageAssetSummary {
  readonly id: string;
  readonly sourcePath: string;
  readonly widths: readonly number[];
  readonly files: readonly string[];
}

export interface GenerateResponsiveImagesOptions {
  readonly rootDir?: string;
  readonly assets: readonly ImageAsset[];
  readonly concurrency?: number;
}

export interface GenerateResponsiveImagesSummary {
  readonly imageCount: number;
  readonly derivativeCount: number;
  readonly assets: readonly GeneratedImageAssetSummary[];
  readonly generatedDirectory: typeof GENERATED_IMAGE_WORKSPACE_DIRECTORY;
}

export interface GenerateImagesSummary {
  readonly manifest: {
    readonly status: "missing" | "present";
    readonly source: typeof MEDIA_MANIFEST_SOURCE;
  };
  readonly imageCount: number;
  readonly skippedNonImageCount: number;
  readonly derivativeCount: number;
  readonly assets: readonly GeneratedImageAssetSummary[];
  readonly generatedDirectory: typeof GENERATED_IMAGE_WORKSPACE_DIRECTORY;
}

export interface GenerateImagesOptions {
  readonly rootDir?: string;
  readonly concurrency?: number;
}

export interface GenerateImagesCliOptions {
  readonly rootDir?: string;
  readonly log?: (message: string) => void;
  readonly error?: (message: string) => void;
}

export interface RecoverInterruptedImageTransactionsOptions {
  readonly rootDir?: string;
}

export interface RecoverInterruptedImageTransactionsSummary {
  readonly recoveredTransactionCount: number;
}

type ImageTransactionState = "initialized" | "previous-moved" | "installed" | "committed";

interface ImageTransactionJournal {
  readonly version: typeof TRANSACTION_JOURNAL_VERSION;
  readonly transactionId: string;
  readonly state: ImageTransactionState;
  readonly previousExisted: boolean;
  readonly desiredEmpty: boolean;
  readonly expectedFiles: readonly string[];
  readonly previousFiles: readonly string[];
}

interface ImageGenerationLockOwner {
  readonly version: 1;
  readonly token: string;
  readonly pid: number;
  readonly hostname: string;
  readonly createdAt: string;
}

interface ImageGenerationLockReadResult {
  readonly raw: string;
  readonly owner: ImageGenerationLockOwner;
  readonly device: number;
  readonly inode: number;
}

interface AcquiredImageGenerationLock {
  readonly imagesRoot: string;
  readonly lockPath: string;
  readonly token: string;
  readonly device: number;
  readonly inode: number;
}

interface ImageDerivativeDescriptor {
  readonly asset: ImageAsset;
  readonly sourcePath: string;
  readonly format: GeneratedImageFormat;
  readonly width: number;
  readonly height: number;
  readonly publicPath: string;
  readonly fileName: string;
  readonly hasAlpha: boolean;
}

interface ImageMetadataShape {
  readonly format?: string;
  readonly mediaType?: string;
  readonly width?: number;
  readonly height?: number;
  readonly orientation?: number;
  readonly autoOrient?: {
    readonly width?: number;
    readonly height?: number;
  };
  readonly compression?: string;
  readonly hasAlpha?: boolean;
}

interface ValidatedImageSource {
  readonly asset: ImageAsset;
  readonly sourcePath: string;
  readonly widths: readonly number[];
  readonly hasAlpha: boolean;
}

interface DerivativeTask {
  readonly asset: ImageAsset;
  readonly sourcePath: string;
  readonly format: GeneratedImageFormat;
  readonly width: number;
  readonly height: number;
  readonly publicPath: string;
  readonly targetPath: string;
  readonly hasAlpha: boolean;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isErrnoException(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error;
}

function isErrno(error: unknown, code: string): boolean {
  return isErrnoException(error) && error.code === code;
}

export function isPathInside(parent: string, candidate: string): boolean {
  const relative = path.relative(parent, candidate);
  return (
    relative.length > 0 &&
    relative !== ".." &&
    !relative.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(relative)
  );
}

function formatZodIssues(
  issues: readonly { readonly path: readonly PropertyKey[]; readonly message: string }[],
): string {
  return issues
    .map((issue) => {
      const issuePath = issue.path.map((segment) => String(segment)).join(".");
      return issuePath.length > 0 ? `${issuePath}: ${issue.message}` : issue.message;
    })
    .join("; ");
}

function isGeneratedSourcePath(assetPath: string): boolean {
  return assetPath.startsWith(`${GENERATED_IMAGE_PUBLIC_DIRECTORY}/`);
}

function normalizeConcurrency(value: number | undefined): number {
  const concurrency = value ?? DEFAULT_CONCURRENCY;

  if (!Number.isInteger(concurrency) || concurrency < 1) {
    throw new ImagePipelineError("Concurrency must be a positive integer.");
  }

  return concurrency;
}

async function inspectManifestPath(
  rootDir: string,
): Promise<{ readonly status: "missing" } | { readonly status: "present"; readonly path: string }> {
  const workspaceRoot = path.resolve(rootDir);
  const segments = ["src", "content", "media.ts"];
  let current = workspaceRoot;

  for (let index = 0; index < segments.length; index += 1) {
    const segment = segments[index];
    if (segment === undefined) {
      continue;
    }

    current = path.join(current, segment);

    let stats;
    try {
      stats = await lstat(current);
    } catch (error) {
      if (isErrno(error, "ENOENT") || isErrno(error, "ENOTDIR")) {
        return { status: "missing" };
      }

      throw new ImagePipelineError(
        `Unable to inspect media manifest path ${MEDIA_MANIFEST_SOURCE}: ${errorMessage(error)}`,
      );
    }

    if (stats.isSymbolicLink()) {
      throw new ImagePipelineError(
        `Media manifest path must not traverse a symbolic link: ${MEDIA_MANIFEST_SOURCE}`,
      );
    }

    const isFinalSegment = index === segments.length - 1;
    if (!isFinalSegment && !stats.isDirectory()) {
      return { status: "missing" };
    }

    if (isFinalSegment && !stats.isFile()) {
      throw new ImagePipelineError(
        `Media manifest ${MEDIA_MANIFEST_SOURCE} must be a regular file.`,
      );
    }
  }

  try {
    await access(current, constants.R_OK);
  } catch (error) {
    throw new ImagePipelineError(
      `Media manifest ${MEDIA_MANIFEST_SOURCE} is not readable: ${errorMessage(error)}`,
    );
  }

  return { status: "present", path: current };
}

function validateMediaManifestEntries(value: unknown): {
  readonly assets: readonly MediaAsset[];
  readonly imageAssets: readonly ImageAsset[];
  readonly skippedNonImageCount: number;
} {
  if (!Array.isArray(value)) {
    throw new ImagePipelineError(
      `Media manifest ${MEDIA_MANIFEST_SOURCE} must default-export an array of media entries.`,
    );
  }

  const entries: readonly unknown[] = value;
  const errors: string[] = [];
  const assets: MediaAsset[] = [];

  for (let index = 0; index < entries.length; index += 1) {
    if (!(index in entries) || entries[index] === undefined) {
      errors.push(`entry ${index}: missing media entry`);
      continue;
    }

    const parsed = MediaAssetSchema.safeParse(entries[index]);
    if (!parsed.success) {
      errors.push(`entry ${index}: ${formatZodIssues(parsed.error.issues)}`);
      continue;
    }

    assets.push(parsed.data);
  }

  if (errors.length > 0) {
    throw new ImagePipelineError(
      `Invalid media manifest ${MEDIA_MANIFEST_SOURCE}:\n- ${errors.join("\n- ")}`,
    );
  }

  const seenIds = new Map<string, number>();
  const seenPaths = new Map<string, number>();

  for (let index = 0; index < assets.length; index += 1) {
    const asset = assets[index];
    if (asset === undefined) {
      continue;
    }

    const firstIdIndex = seenIds.get(asset.id);
    if (firstIdIndex !== undefined) {
      errors.push(
        `entry ${index}: duplicate media asset id ${JSON.stringify(asset.id)} (already used by entry ${firstIdIndex})`,
      );
    } else {
      seenIds.set(asset.id, index);
    }

    const firstPathIndex = seenPaths.get(asset.path);
    if (firstPathIndex !== undefined) {
      errors.push(
        `entry ${index}: duplicate media asset path ${JSON.stringify(asset.path)} (already used by entry ${firstPathIndex})`,
      );
    } else {
      seenPaths.set(asset.path, index);
    }

    if (asset.kind === "image" && isGeneratedSourcePath(asset.path)) {
      errors.push(
        `entry ${index}: source image path must not point inside ${GENERATED_IMAGE_PUBLIC_DIRECTORY}: ${asset.path}`,
      );
    }
  }

  if (errors.length > 0) {
    throw new ImagePipelineError(
      `Invalid media manifest ${MEDIA_MANIFEST_SOURCE}:\n- ${errors.join("\n- ")}`,
    );
  }

  const imageAssets = assets.filter((asset): asset is ImageAsset => asset.kind === "image");
  return {
    assets,
    imageAssets,
    skippedNonImageCount: assets.length - imageAssets.length,
  };
}

export async function loadMediaManifest(
  rootDir: string = process.cwd(),
): Promise<MediaManifestLoadResult> {
  const manifestPath = await inspectManifestPath(rootDir);

  if (manifestPath.status === "missing") {
    return { status: "missing", source: MEDIA_MANIFEST_SOURCE };
  }

  let loaded: object;
  try {
    const manifestUrl = `${pathToFileURL(manifestPath.path).href}?load=${randomUUID()}`;
    loaded = await import(manifestUrl);
  } catch (error) {
    throw new ImagePipelineError(
      `Unable to import media manifest ${MEDIA_MANIFEST_SOURCE}: ${errorMessage(error)}`,
    );
  }

  if (!Reflect.has(loaded, "default")) {
    throw new ImagePipelineError(
      `Media manifest ${MEDIA_MANIFEST_SOURCE} must default-export an array of media entries.`,
    );
  }

  const value: unknown = Reflect.get(loaded, "default");
  const validated = validateMediaManifestEntries(value);

  return {
    status: "present",
    source: MEDIA_MANIFEST_SOURCE,
    assets: validated.assets,
    imageAssets: validated.imageAssets,
    skippedNonImageCount: validated.skippedNonImageCount,
  };
}

async function inspectImageSourcePath(rootDir: string, asset: ImageAsset): Promise<string> {
  const workspaceRoot = path.resolve(rootDir);
  const publicRoot = path.join(workspaceRoot, "public");
  const imagesRoot = path.join(publicRoot, "media", "images");
  const relativeSegments = asset.path.slice(1).split("/");
  const sourcePath = path.resolve(publicRoot, ...relativeSegments);

  if (!isPathInside(imagesRoot, sourcePath)) {
    throw new ImagePipelineError(
      `Image source path for ${JSON.stringify(asset.id)} is outside /media/images/: ${asset.path}`,
    );
  }

  let current = workspaceRoot;
  let finalStats: Awaited<ReturnType<typeof lstat>> | undefined;
  const pathSegments = ["public", ...relativeSegments];

  for (const segment of pathSegments) {
    current = path.join(current, segment);

    let stats;
    try {
      stats = await lstat(current);
    } catch (error) {
      if (isErrno(error, "ENOENT") || isErrno(error, "ENOTDIR")) {
        throw new ImagePipelineError(
          `Source image for ${JSON.stringify(asset.id)} does not exist at ${asset.path}.`,
        );
      }

      throw new ImagePipelineError(
        `Unable to inspect source image ${asset.path}: ${errorMessage(error)}`,
      );
    }

    if (stats.isSymbolicLink()) {
      throw new ImagePipelineError(`Source image ${asset.path} must not traverse a symbolic link.`);
    }

    finalStats = stats;
  }

  if (finalStats === undefined || !finalStats.isFile()) {
    throw new ImagePipelineError(
      `Source image for ${JSON.stringify(asset.id)} must be a regular file: ${asset.path}`,
    );
  }

  try {
    const realImagesRoot = await realpath(imagesRoot);
    const realSourcePath = await realpath(sourcePath);
    if (!isPathInside(realImagesRoot, realSourcePath)) {
      throw new ImagePipelineError(`Source image ${asset.path} resolves outside /media/images/.`);
    }
  } catch (error) {
    if (error instanceof ImagePipelineError) {
      throw error;
    }

    throw new ImagePipelineError(
      `Unable to resolve source image ${asset.path}: ${errorMessage(error)}`,
    );
  }

  try {
    await access(sourcePath, constants.R_OK);
  } catch (error) {
    throw new ImagePipelineError(
      `Source image ${asset.path} is not readable: ${errorMessage(error)}`,
    );
  }

  return sourcePath;
}

function detectImageMimeType(metadata: ImageMetadataShape): ImageMimeType | undefined {
  switch (metadata.format) {
    case "jpeg":
      return "image/jpeg";
    case "png":
      return "image/png";
    case "webp":
      return "image/webp";
    case "heif":
      return metadata.compression === "av1" ? "image/avif" : undefined;
    default:
      return undefined;
  }
}

function metadataMatchesMimeType(metadata: ImageMetadataShape, mimeType: ImageMimeType): boolean {
  const detectedByFormat = detectImageMimeType(metadata);
  if (detectedByFormat !== mimeType) {
    return false;
  }

  if (metadata.mediaType !== undefined && metadata.mediaType.toLowerCase() !== mimeType) {
    return false;
  }

  return true;
}

function getOrientedDimensions(
  metadata: ImageMetadataShape,
): { readonly width: number; readonly height: number } | undefined {
  const autoOrient = metadata.autoOrient;
  if (
    autoOrient !== undefined &&
    typeof autoOrient.width === "number" &&
    typeof autoOrient.height === "number" &&
    Number.isInteger(autoOrient.width) &&
    Number.isInteger(autoOrient.height) &&
    autoOrient.width > 0 &&
    autoOrient.height > 0
  ) {
    return { width: autoOrient.width, height: autoOrient.height };
  }

  if (
    typeof metadata.width !== "number" ||
    typeof metadata.height !== "number" ||
    !Number.isInteger(metadata.width) ||
    !Number.isInteger(metadata.height) ||
    metadata.width <= 0 ||
    metadata.height <= 0
  ) {
    return undefined;
  }

  const swapsAxes =
    metadata.orientation !== undefined && metadata.orientation >= 5 && metadata.orientation <= 8;

  return swapsAxes
    ? { width: metadata.height, height: metadata.width }
    : { width: metadata.width, height: metadata.height };
}

async function validateImageSource(
  rootDir: string,
  asset: ImageAsset,
): Promise<ValidatedImageSource> {
  if (isGeneratedSourcePath(asset.path)) {
    throw new ImagePipelineError(
      `Source image ${asset.path} must not point inside ${GENERATED_IMAGE_PUBLIC_DIRECTORY}.`,
    );
  }

  const sourcePath = await inspectImageSourcePath(rootDir, asset);

  let metadata: ImageMetadataShape;
  try {
    metadata = await sharp(sourcePath, { failOn: "warning" }).metadata();
  } catch (error) {
    throw new ImagePipelineError(
      `Unable to read image metadata for ${JSON.stringify(asset.id)} at ${asset.path}: ${errorMessage(error)}`,
    );
  }

  if (!metadataMatchesMimeType(metadata, asset.mimeType)) {
    const detected =
      metadata.mediaType ?? detectImageMimeType(metadata) ?? metadata.format ?? "unknown";
    throw new ImagePipelineError(
      `Image MIME mismatch for ${JSON.stringify(asset.id)} at ${asset.path}: manifest declares ${asset.mimeType}, file is ${detected}.`,
    );
  }

  const dimensions = getOrientedDimensions(metadata);
  if (dimensions === undefined) {
    throw new ImagePipelineError(
      `Unable to determine valid image dimensions for ${JSON.stringify(asset.id)} at ${asset.path}.`,
    );
  }

  if (dimensions.width !== asset.width || dimensions.height !== asset.height) {
    throw new ImagePipelineError(
      `Image dimension mismatch for ${JSON.stringify(asset.id)} at ${asset.path}: manifest declares ${asset.width}x${asset.height}, actual oriented dimensions are ${dimensions.width}x${dimensions.height}.`,
    );
  }

  return {
    asset,
    sourcePath,
    widths: getTargetImageWidths(asset.width),
    hasAlpha: metadata.hasAlpha === true,
  };
}

function validateImageAssetEntries(assets: readonly ImageAsset[]): readonly ImageAsset[] {
  if (!Array.isArray(assets)) {
    throw new ImagePipelineError("Image assets must be provided as an array.");
  }

  const errors: string[] = [];
  const validated: ImageAsset[] = [];

  for (let index = 0; index < assets.length; index += 1) {
    const parsed = ImageAssetSchema.safeParse(assets[index]);
    if (!parsed.success) {
      errors.push(`entry ${index}: ${formatZodIssues(parsed.error.issues)}`);
      continue;
    }

    validated.push(parsed.data);
  }

  if (errors.length > 0) {
    throw new ImagePipelineError(`Invalid image assets:\n- ${errors.join("\n- ")}`);
  }

  const seenIds = new Map<string, number>();
  const seenPaths = new Map<string, number>();

  for (let index = 0; index < validated.length; index += 1) {
    const asset = validated[index];
    if (asset === undefined) {
      continue;
    }

    if (isGeneratedSourcePath(asset.path)) {
      errors.push(
        `entry ${index}: source image path must not point inside ${GENERATED_IMAGE_PUBLIC_DIRECTORY}: ${asset.path}`,
      );
    }

    const firstIdIndex = seenIds.get(asset.id);
    if (firstIdIndex !== undefined) {
      errors.push(
        `entry ${index}: duplicate image asset id ${JSON.stringify(asset.id)} (already used by entry ${firstIdIndex})`,
      );
    } else {
      seenIds.set(asset.id, index);
    }

    const firstPathIndex = seenPaths.get(asset.path);
    if (firstPathIndex !== undefined) {
      errors.push(
        `entry ${index}: duplicate image asset path ${JSON.stringify(asset.path)} (already used by entry ${firstPathIndex})`,
      );
    } else {
      seenPaths.set(asset.path, index);
    }
  }

  if (errors.length > 0) {
    throw new ImagePipelineError(`Invalid image assets:\n- ${errors.join("\n- ")}`);
  }

  return validated;
}

async function inspectExistingImagesRoot(rootDir: string): Promise<string | undefined> {
  const workspaceRoot = path.resolve(rootDir);
  let current = workspaceRoot;

  for (const segment of ["public", "media", "images"]) {
    current = path.join(current, segment);

    let stats;
    try {
      stats = await lstat(current);
    } catch (error) {
      if (isErrno(error, "ENOENT") || isErrno(error, "ENOTDIR")) {
        return undefined;
      }

      throw new ImagePipelineError(
        `Unable to inspect image directory ${current}: ${errorMessage(error)}`,
      );
    }

    if (stats.isSymbolicLink()) {
      throw new ImagePipelineError(`Image directory must not traverse a symbolic link: ${current}`);
    }

    if (!stats.isDirectory()) {
      throw new ImagePipelineError(`Image directory path is not a directory: ${current}`);
    }
  }

  try {
    const realWorkspaceRoot = await realpath(workspaceRoot);
    const realImagesRoot = await realpath(current);

    if (!isPathInside(realWorkspaceRoot, realImagesRoot)) {
      throw new ImagePipelineError(`Image directory resolves outside the workspace: ${current}`);
    }
  } catch (error) {
    if (error instanceof ImagePipelineError) {
      throw error;
    }

    throw new ImagePipelineError(
      `Unable to resolve image directory ${current}: ${errorMessage(error)}`,
    );
  }

  return current;
}

async function verifyContainedDirectory(
  imagesRoot: string,
  directoryPath: string,
  label: string,
): Promise<void> {
  if (!isPathInside(imagesRoot, directoryPath)) {
    throw new ImagePipelineError(`${label} is outside /media/images/: ${directoryPath}`);
  }

  let stats;
  try {
    stats = await lstat(directoryPath);
  } catch (error) {
    throw new ImagePipelineError(
      `Unable to inspect ${label.toLowerCase()} ${directoryPath}: ${errorMessage(error)}`,
    );
  }

  if (stats.isSymbolicLink()) {
    throw new ImagePipelineError(`${label} must not traverse a symbolic link: ${directoryPath}`);
  }

  if (!stats.isDirectory()) {
    throw new ImagePipelineError(`${label} path is not a directory: ${directoryPath}`);
  }

  try {
    const realImagesRoot = await realpath(imagesRoot);
    const realDirectory = await realpath(directoryPath);

    if (
      !isPathInside(realImagesRoot, realDirectory) ||
      path.dirname(realDirectory) !== realImagesRoot
    ) {
      throw new ImagePipelineError(`${label} resolves outside /media/images/: ${directoryPath}`);
    }
  } catch (error) {
    if (error instanceof ImagePipelineError) {
      throw error;
    }

    throw new ImagePipelineError(
      `Unable to resolve ${label.toLowerCase()} ${directoryPath}: ${errorMessage(error)}`,
    );
  }
}

async function inspectGeneratedDirectoryState(
  imagesRoot: string,
  generatedDirectory: string,
): Promise<"absent" | "present"> {
  try {
    await lstat(generatedDirectory);
  } catch (error) {
    if (isErrno(error, "ENOENT")) {
      return "absent";
    }

    throw new ImagePipelineError(
      `Unable to inspect generated image directory ${generatedDirectory}: ${errorMessage(error)}`,
    );
  }

  await verifyContainedDirectory(imagesRoot, generatedDirectory, "Generated image directory");
  return "present";
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function assertExactKeys(
  value: Record<string, unknown>,
  expectedKeys: readonly string[],
  label: string,
  filePath: string,
): void {
  const actualKeys = Object.keys(value).sort();
  const sortedExpectedKeys = [...expectedKeys].sort();

  if (
    actualKeys.length !== sortedExpectedKeys.length ||
    actualKeys.some((key, index) => key !== sortedExpectedKeys[index])
  ) {
    throw new ImagePipelineError(
      `${label} at ${filePath} has unexpected or missing fields; preserved for manual inspection.`,
    );
  }
}

async function assertPathAbsent(targetPath: string, label: string): Promise<void> {
  try {
    await lstat(targetPath);
  } catch (error) {
    if (isErrno(error, "ENOENT")) {
      return;
    }

    throw new ImagePipelineError(
      `Unable to inspect ${label.toLowerCase()} ${targetPath}: ${errorMessage(error)}`,
    );
  }

  throw new ImagePipelineError(`${label} already exists; refusing to overwrite: ${targetPath}`);
}

async function verifyRegularFileInsideDirectory(
  directoryPath: string,
  filePath: string,
  label: string,
): Promise<void> {
  if (!isPathInside(directoryPath, filePath) || path.dirname(filePath) !== directoryPath) {
    throw new ImagePipelineError(`${label} is outside its expected directory: ${filePath}`);
  }

  let stats;
  try {
    stats = await lstat(filePath);
  } catch (error) {
    throw new ImagePipelineError(
      `Unable to inspect ${label.toLowerCase()} ${filePath}: ${errorMessage(error)}`,
    );
  }

  if (stats.isSymbolicLink()) {
    throw new ImagePipelineError(`${label} must not be a symbolic link: ${filePath}`);
  }

  if (!stats.isFile()) {
    throw new ImagePipelineError(`${label} must be a regular file: ${filePath}`);
  }

  try {
    const realDirectory = await realpath(directoryPath);
    const realFile = await realpath(filePath);

    if (path.dirname(realFile) !== realDirectory || !isPathInside(realDirectory, realFile)) {
      throw new ImagePipelineError(`${label} resolves outside its expected directory: ${filePath}`);
    }
  } catch (error) {
    if (error instanceof ImagePipelineError) {
      throw error;
    }

    throw new ImagePipelineError(
      `Unable to resolve ${label.toLowerCase()} ${filePath}: ${errorMessage(error)}`,
    );
  }
}

async function verifyTransactionChildDirectory(
  imagesRoot: string,
  transactionDirectory: string,
  childName: string,
  label: string,
): Promise<string> {
  await verifyContainedDirectory(imagesRoot, transactionDirectory, "Image transaction directory");

  const childPath = path.join(transactionDirectory, childName);
  let stats;
  try {
    stats = await lstat(childPath);
  } catch (error) {
    throw new ImagePipelineError(
      `Unable to inspect ${label.toLowerCase()} ${childPath}: ${errorMessage(error)}`,
    );
  }

  if (stats.isSymbolicLink()) {
    throw new ImagePipelineError(`${label} must not traverse a symbolic link: ${childPath}`);
  }

  if (!stats.isDirectory()) {
    throw new ImagePipelineError(`${label} path is not a directory: ${childPath}`);
  }

  try {
    const realImagesRoot = await realpath(imagesRoot);
    const realTransaction = await realpath(transactionDirectory);
    const realChild = await realpath(childPath);

    if (
      !isPathInside(realImagesRoot, realTransaction) ||
      path.dirname(realChild) !== realTransaction ||
      !isPathInside(realTransaction, realChild)
    ) {
      throw new ImagePipelineError(`${label} resolves outside its transaction: ${childPath}`);
    }
  } catch (error) {
    if (error instanceof ImagePipelineError) {
      throw error;
    }

    throw new ImagePipelineError(
      `Unable to resolve ${label.toLowerCase()} ${childPath}: ${errorMessage(error)}`,
    );
  }

  return childPath;
}

async function listFlatRegularFiles(
  directoryPath: string,
  label: string,
): Promise<readonly string[]> {
  const names = (await readdir(directoryPath)).sort();
  const realDirectory = await realpath(directoryPath);

  for (const name of names) {
    const childPath = path.join(directoryPath, name);
    const stats = await lstat(childPath);

    if (stats.isSymbolicLink()) {
      throw new ImagePipelineError(
        `${label} must not contain a symbolic link; preserved for inspection: ${childPath}`,
      );
    }

    if (!stats.isFile()) {
      throw new ImagePipelineError(
        `${label} contains an unexpected non-regular entry; preserved for inspection: ${childPath}`,
      );
    }

    const realChild = await realpath(childPath);
    if (path.dirname(realChild) !== realDirectory || !isPathInside(realDirectory, realChild)) {
      throw new ImagePipelineError(
        `${label} contains an entry resolving outside the directory; preserved for inspection: ${childPath}`,
      );
    }
  }

  return names;
}

function parseImageGenerationLockOwner(value: unknown, lockPath: string): ImageGenerationLockOwner {
  if (!isPlainRecord(value)) {
    throw new ImagePipelineError(
      `Image generation lock ${lockPath} has invalid ownership metadata; preserved for manual inspection.`,
    );
  }

  assertExactKeys(
    value,
    ["version", "token", "pid", "hostname", "createdAt"],
    "Image generation lock",
    lockPath,
  );

  const { version, token, pid, hostname: ownerHostname, createdAt } = value;

  if (
    version !== 1 ||
    typeof token !== "string" ||
    !TRANSACTION_ID_PATTERN.test(token) ||
    typeof pid !== "number" ||
    !Number.isInteger(pid) ||
    pid <= 0 ||
    typeof ownerHostname !== "string" ||
    ownerHostname.length === 0 ||
    typeof createdAt !== "string" ||
    createdAt.length === 0 ||
    Number.isNaN(Date.parse(createdAt))
  ) {
    throw new ImagePipelineError(
      `Image generation lock ${lockPath} has unsupported or malformed ownership metadata; preserved for manual inspection.`,
    );
  }

  return {
    version: 1,
    token,
    pid,
    hostname: ownerHostname,
    createdAt,
  };
}

async function readImageGenerationLock(
  imagesRoot: string,
  lockPath: string,
): Promise<ImageGenerationLockReadResult> {
  const stats = await lstat(lockPath);
  await verifyRegularFileInsideDirectory(imagesRoot, lockPath, "Image generation lock");

  if (stats.size > MAXIMUM_LOCK_BYTES) {
    throw new ImagePipelineError(
      `Image generation lock ${lockPath} is unexpectedly large; preserved for manual inspection.`,
    );
  }

  const raw = await readFile(lockPath, "utf8");
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new ImagePipelineError(
      `Image generation lock ${lockPath} could not be parsed; automatic removal is disabled and it is preserved for manual inspection.`,
    );
  }

  return {
    raw,
    owner: parseImageGenerationLockOwner(parsed, lockPath),
    device: stats.dev,
    inode: stats.ino,
  };
}

function formatImageGenerationLockOwner(owner: ImageGenerationLockOwner): string {
  return `${JSON.stringify(owner, null, 2)}\n`;
}

function isProcessAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    if (isErrno(error, "ESRCH")) {
      return false;
    }

    if (isErrno(error, "EPERM")) {
      return true;
    }

    return true;
  }
}

function describeExistingImageGenerationLock(
  owner: ImageGenerationLockOwner,
  lockPath: string,
  currentHostname: string,
  currentPid: number,
): ImagePipelineError {
  if (owner.hostname !== currentHostname) {
    return new ImagePipelineError(
      `Image generation lock ${lockPath} is owned by host ${owner.hostname}; cross-host lock ownership cannot be verified. Automatic removal is disabled; preserved for manual inspection.`,
    );
  }

  if (owner.pid === currentPid || isProcessAlive(owner.pid)) {
    return new ImagePipelineError(
      `Another responsive image generation process (pid ${owner.pid}) holds the lock ${lockPath}.`,
    );
  }

  return new ImagePipelineError(
    `Stale image generation lock at ${lockPath} belongs to terminated process pid ${owner.pid} on host ${owner.hostname} (created ${owner.createdAt}). Automatic stale-lock reclamation is disabled to preserve mutual exclusion. Confirm no responsive image generation process is running, inspect the recorded owner, remove ${lockPath} manually, and retry. Leftover ${IMAGE_GENERATION_LOCK_CANDIDATE_PREFIX}* candidate files are harmless and ignored by recovery.`,
  );
}

async function cleanupLockCandidateAfterError(
  imagesRoot: string,
  candidatePath: string,
  primaryError: ImagePipelineError,
): Promise<never> {
  try {
    await removeRegularFileIfExists(imagesRoot, candidatePath, "Image generation lock candidate");
  } catch (cleanupError) {
    throw new ImagePipelineError(
      `${primaryError.message} Additionally, temporary image generation lock candidate cleanup failed: ${errorMessage(cleanupError)}`,
    );
  }

  throw primaryError;
}

// Lock protocol: complete owner metadata is written to a unique candidate file in
// `public/media/images/`, then atomically published at `.t016-images-lock` using an
// exclusive hard-link creation (`link` fails with EEXIST rather than replacing an
// existing path). There is no automatic stale-lock reclamation: removing a pathname
// based only on a prior PID or content check is unsafe because another process could
// replace it before `unlink`. A dead-owner lock is reported for manual removal after
// inspection. Candidate files left by interruption before publication are harmless
// and ignored by recovery. Only the owner removes the published lock, after verifying
// both its token and filesystem identity. Cooperating generators never remove or
// replace an existing lock, so no other process can swap the lock between release
// verification and unlink; protection against hostile or external writers is outside
// this local-host advisory protocol. No fsync is used, so this provides
// process-termination safety, not power-loss durability.
async function acquireImageGenerationLock(
  imagesRoot: string,
): Promise<AcquiredImageGenerationLock> {
  const lockPath = path.join(imagesRoot, IMAGE_GENERATION_LOCK_FILE_NAME);
  const currentHostname = hostname();

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const token = randomUUID();
    const candidatePath = path.join(
      imagesRoot,
      `${IMAGE_GENERATION_LOCK_CANDIDATE_PREFIX}${token}`,
    );
    const owner: ImageGenerationLockOwner = {
      version: 1,
      token,
      pid: process.pid,
      hostname: currentHostname,
      createdAt: new Date().toISOString(),
    };

    try {
      await writeFile(candidatePath, formatImageGenerationLockOwner(owner), {
        encoding: "utf8",
        flag: "wx",
      });
    } catch (error) {
      if (isErrno(error, "EEXIST")) {
        continue;
      }

      return cleanupLockCandidateAfterError(
        imagesRoot,
        candidatePath,
        new ImagePipelineError(
          `Unable to write image generation lock candidate ${candidatePath}: ${errorMessage(error)}`,
        ),
      );
    }

    let publishedLock: AcquiredImageGenerationLock | undefined;
    let primaryError: unknown;
    let retryAfterCleanup = false;

    try {
      await verifyRegularFileInsideDirectory(
        imagesRoot,
        candidatePath,
        "Image generation lock candidate",
      );
      const candidate = await readImageGenerationLock(imagesRoot, candidatePath);
      if (candidate.owner.token !== token) {
        throw new ImagePipelineError(
          `Image generation lock candidate ${candidatePath} ownership could not be verified; preserved for manual inspection.`,
        );
      }

      try {
        await link(candidatePath, lockPath);
      } catch (error) {
        if (isErrno(error, "EEXIST")) {
          let existing: ImageGenerationLockReadResult | undefined;
          try {
            existing = await readImageGenerationLock(imagesRoot, lockPath);
          } catch (readError) {
            if (isErrno(readError, "ENOENT")) {
              retryAfterCleanup = true;
            } else {
              throw readError;
            }
          }

          if (!retryAfterCleanup && existing !== undefined) {
            throw describeExistingImageGenerationLock(
              existing.owner,
              lockPath,
              currentHostname,
              process.pid,
            );
          }
        } else {
          throw new ImagePipelineError(
            `Unable to atomically publish image generation lock ${lockPath} using exclusive hard-link creation: ${errorMessage(error)}. Refusing to fall back to an unsafe non-atomic lock protocol.`,
          );
        }
      }

      if (!retryAfterCleanup) {
        let written: ImageGenerationLockReadResult;
        try {
          written = await readImageGenerationLock(imagesRoot, lockPath);
        } catch (error) {
          throw new ImagePipelineError(
            `Image generation lock ${lockPath} was published but could not be verified: ${errorMessage(error)}; preserved for manual inspection.`,
          );
        }

        if (written.owner.token !== token) {
          throw new ImagePipelineError(
            `Image generation lock ${lockPath} ownership could not be verified after publication; preserved for manual inspection.`,
          );
        }

        publishedLock = {
          imagesRoot,
          lockPath,
          token,
          device: written.device,
          inode: written.inode,
        };
      }
    } catch (error) {
      primaryError = error;
    }

    let candidateCleanupError: unknown;
    try {
      await removeRegularFileIfExists(imagesRoot, candidatePath, "Image generation lock candidate");
    } catch (error) {
      candidateCleanupError = error;
    }

    if (retryAfterCleanup) {
      if (candidateCleanupError !== undefined) {
        throw new ImagePipelineError(
          `Image generation lock appeared to be released during acquisition, but temporary candidate cleanup failed: ${errorMessage(candidateCleanupError)}`,
        );
      }

      continue;
    }

    if (publishedLock !== undefined) {
      if (candidateCleanupError === undefined) {
        return publishedLock;
      }

      let releaseOutcome: string;
      try {
        await releaseImageGenerationLock(publishedLock);
        releaseOutcome = "the published lock was released.";
      } catch (releaseError) {
        releaseOutcome = `lock release also failed: ${errorMessage(releaseError)}`;
      }

      throw new ImagePipelineError(
        `Unable to remove temporary image generation lock candidate ${candidatePath}: ${errorMessage(candidateCleanupError)}; ${releaseOutcome}`,
      );
    }

    if (primaryError !== undefined) {
      if (candidateCleanupError !== undefined) {
        throw new ImagePipelineError(
          `${errorMessage(primaryError)} Additionally, temporary image generation lock candidate cleanup failed: ${errorMessage(candidateCleanupError)}`,
        );
      }

      if (primaryError instanceof ImagePipelineError) {
        throw primaryError;
      }

      throw new ImagePipelineError(errorMessage(primaryError));
    }
  }

  throw new ImagePipelineError(
    `Unable to acquire the responsive image generation lock at ${lockPath} after repeated contention.`,
  );
}

async function releaseImageGenerationLock(lock: AcquiredImageGenerationLock): Promise<void> {
  let existing;
  try {
    existing = await readImageGenerationLock(lock.imagesRoot, lock.lockPath);
  } catch (error) {
    if (isErrno(error, "ENOENT")) {
      throw new ImagePipelineError(
        `Responsive image generation lock disappeared before release: ${lock.lockPath}`,
      );
    }

    throw error;
  }

  if (
    existing.owner.token !== lock.token ||
    existing.device !== lock.device ||
    existing.inode !== lock.inode
  ) {
    throw new ImagePipelineError(
      `Responsive image generation lock ownership changed; refusing to remove ${lock.lockPath}.`,
    );
  }

  try {
    await unlink(lock.lockPath);
  } catch (error) {
    throw new ImagePipelineError(
      `Unable to release responsive image generation lock ${lock.lockPath}: ${errorMessage(error)}`,
    );
  }
}

function parseSafeFileNameList(
  value: unknown,
  fieldName: string,
  journalPath: string,
): readonly string[] {
  if (!Array.isArray(value)) {
    throw new ImagePipelineError(
      `Image transaction journal ${journalPath} field ${fieldName} must be an array; preserved for manual inspection.`,
    );
  }

  const names: string[] = [];
  const seen = new Set<string>();

  for (const entry of value) {
    if (
      typeof entry !== "string" ||
      !SAFE_GENERATED_FILE_NAME_PATTERN.test(entry) ||
      seen.has(entry)
    ) {
      throw new ImagePipelineError(
        `Image transaction journal ${journalPath} field ${fieldName} contains an invalid or duplicate filename; preserved for manual inspection.`,
      );
    }

    seen.add(entry);
    names.push(entry);
  }

  return names.sort();
}

function parseImageTransactionJournal(
  value: unknown,
  expectedTransactionId: string,
  journalPath: string,
): ImageTransactionJournal {
  if (!isPlainRecord(value)) {
    throw new ImagePipelineError(
      `Image transaction journal ${journalPath} is not a JSON object; preserved for manual inspection.`,
    );
  }

  assertExactKeys(
    value,
    [
      "version",
      "transactionId",
      "state",
      "previousExisted",
      "desiredEmpty",
      "expectedFiles",
      "previousFiles",
    ],
    "Image transaction journal",
    journalPath,
  );

  const {
    version,
    transactionId,
    state,
    previousExisted,
    desiredEmpty,
    expectedFiles: rawExpectedFiles,
    previousFiles: rawPreviousFiles,
  } = value;

  if (version !== TRANSACTION_JOURNAL_VERSION) {
    throw new ImagePipelineError(
      `Image transaction journal ${journalPath} has unsupported version ${String(version)}; preserved for manual inspection.`,
    );
  }

  if (
    typeof transactionId !== "string" ||
    !TRANSACTION_ID_PATTERN.test(transactionId) ||
    transactionId !== expectedTransactionId
  ) {
    throw new ImagePipelineError(
      `Image transaction journal ${journalPath} transaction id does not match its directory name; preserved for manual inspection.`,
    );
  }

  if (
    state !== "initialized" &&
    state !== "previous-moved" &&
    state !== "installed" &&
    state !== "committed"
  ) {
    throw new ImagePipelineError(
      `Image transaction journal ${journalPath} has unsupported state ${String(state)}; preserved for manual inspection.`,
    );
  }

  if (typeof previousExisted !== "boolean" || typeof desiredEmpty !== "boolean") {
    throw new ImagePipelineError(
      `Image transaction journal ${journalPath} has invalid lifecycle flags; preserved for manual inspection.`,
    );
  }

  const expectedFiles = parseSafeFileNameList(rawExpectedFiles, "expectedFiles", journalPath);
  const previousFiles = parseSafeFileNameList(rawPreviousFiles, "previousFiles", journalPath);

  if (desiredEmpty && expectedFiles.length > 0) {
    throw new ImagePipelineError(
      `Image transaction journal ${journalPath} describes an empty output with expected files; preserved for manual inspection.`,
    );
  }

  if (!desiredEmpty && expectedFiles.length === 0) {
    throw new ImagePipelineError(
      `Image transaction journal ${journalPath} describes a non-empty output without expected files; preserved for manual inspection.`,
    );
  }

  if (!previousExisted && previousFiles.length > 0) {
    throw new ImagePipelineError(
      `Image transaction journal ${journalPath} lists previous files without a previous output; preserved for manual inspection.`,
    );
  }

  if (!previousExisted && state === "previous-moved") {
    throw new ImagePipelineError(
      `Image transaction journal ${journalPath} records a previous-output move without a previous output; preserved for manual inspection.`,
    );
  }

  return {
    version: TRANSACTION_JOURNAL_VERSION,
    transactionId,
    state,
    previousExisted,
    desiredEmpty,
    expectedFiles,
    previousFiles,
  };
}

function formatImageTransactionJournal(journal: ImageTransactionJournal): string {
  return `${JSON.stringify(journal, null, 2)}\n`;
}

async function removeRegularFileIfExists(
  directoryPath: string,
  filePath: string,
  label: string,
): Promise<void> {
  try {
    await lstat(filePath);
  } catch (error) {
    if (isErrno(error, "ENOENT")) {
      return;
    }

    throw new ImagePipelineError(
      `Unable to inspect ${label.toLowerCase()} ${filePath}: ${errorMessage(error)}`,
    );
  }

  await verifyRegularFileInsideDirectory(directoryPath, filePath, label);

  try {
    await unlink(filePath);
  } catch (error) {
    if (!isErrno(error, "ENOENT")) {
      throw new ImagePipelineError(
        `Unable to remove ${label.toLowerCase()} ${filePath}: ${errorMessage(error)}`,
      );
    }
  }
}

async function writeImageTransactionJournal(
  imagesRoot: string,
  transactionDirectory: string,
  journal: ImageTransactionJournal,
): Promise<void> {
  await verifyContainedDirectory(imagesRoot, transactionDirectory, "Image transaction directory");

  const journalPath = path.join(transactionDirectory, TRANSACTION_JOURNAL_FILE_NAME);
  const tempPath = path.join(transactionDirectory, TRANSACTION_JOURNAL_TEMP_FILE_NAME);

  try {
    await lstat(journalPath);
    await verifyRegularFileInsideDirectory(
      transactionDirectory,
      journalPath,
      "Image transaction journal",
    );
  } catch (error) {
    if (!isErrno(error, "ENOENT")) {
      throw error;
    }
  }

  try {
    await lstat(tempPath);
    throw new ImagePipelineError(
      `Temporary journal path already exists inside transaction ${transactionDirectory}: ${tempPath}. Preserved for manual inspection.`,
    );
  } catch (error) {
    if (!isErrno(error, "ENOENT")) {
      throw error;
    }
  }

  try {
    await writeFile(tempPath, formatImageTransactionJournal(journal), {
      encoding: "utf8",
      flag: "wx",
    });
    await verifyRegularFileInsideDirectory(
      transactionDirectory,
      tempPath,
      "Temporary image transaction journal",
    );
    await rename(tempPath, journalPath);
  } catch (error) {
    try {
      const tempStats = await lstat(tempPath);
      if (!tempStats.isSymbolicLink() && tempStats.isFile()) {
        await verifyRegularFileInsideDirectory(
          transactionDirectory,
          tempPath,
          "Temporary image transaction journal",
        );
        await unlink(tempPath);
      }
    } catch {
      // The original journal write error is more useful; preserve anything uncertain.
    }

    if (error instanceof ImagePipelineError) {
      throw error;
    }

    throw new ImagePipelineError(
      `Unable to write image transaction journal ${journalPath}: ${errorMessage(error)}`,
    );
  }

  await verifyRegularFileInsideDirectory(
    transactionDirectory,
    journalPath,
    "Image transaction journal",
  );
}

async function readImageTransactionJournal(
  transactionDirectory: string,
  transactionId: string,
): Promise<ImageTransactionJournal> {
  const journalPath = path.join(transactionDirectory, TRANSACTION_JOURNAL_FILE_NAME);
  const stats = await lstat(journalPath);

  await verifyRegularFileInsideDirectory(
    transactionDirectory,
    journalPath,
    "Image transaction journal",
  );

  if (stats.size > MAXIMUM_JOURNAL_BYTES) {
    throw new ImagePipelineError(
      `Image transaction journal ${journalPath} is unexpectedly large; preserved for manual inspection.`,
    );
  }

  const raw = await readFile(journalPath, "utf8");
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new ImagePipelineError(
      `Image transaction journal ${journalPath} could not be parsed; preserved for manual inspection.`,
    );
  }

  return parseImageTransactionJournal(parsed, transactionId, journalPath);
}

interface InspectedTransactionContents {
  readonly journal: ImageTransactionJournal | undefined;
  readonly journalPath: string;
  readonly hasStaging: boolean;
  readonly hasBackup: boolean;
  readonly hasJournalTemp: boolean;
}

async function inspectTransactionContents(
  imagesRoot: string,
  transactionDirectory: string,
  transactionId: string,
): Promise<InspectedTransactionContents> {
  await verifyContainedDirectory(imagesRoot, transactionDirectory, "Image transaction directory");

  const entries = (await readdir(transactionDirectory)).sort();
  const allowedEntries = new Set([
    TRANSACTION_JOURNAL_FILE_NAME,
    TRANSACTION_JOURNAL_TEMP_FILE_NAME,
    TRANSACTION_STAGING_DIRECTORY_NAME,
    TRANSACTION_BACKUP_DIRECTORY_NAME,
  ]);
  const unexpectedEntries = entries.filter((entry) => !allowedEntries.has(entry));

  if (unexpectedEntries.length > 0) {
    throw new ImagePipelineError(
      `Image transaction ${transactionDirectory} contains unexpected entries: ${unexpectedEntries.map((entry) => path.join(transactionDirectory, entry)).join(", ")}. Preserved for manual inspection.`,
    );
  }

  const hasStaging = entries.includes(TRANSACTION_STAGING_DIRECTORY_NAME);
  const hasBackup = entries.includes(TRANSACTION_BACKUP_DIRECTORY_NAME);
  const hasJournalTemp = entries.includes(TRANSACTION_JOURNAL_TEMP_FILE_NAME);
  const hasJournal = entries.includes(TRANSACTION_JOURNAL_FILE_NAME);

  if (hasStaging) {
    await verifyTransactionChildDirectory(
      imagesRoot,
      transactionDirectory,
      TRANSACTION_STAGING_DIRECTORY_NAME,
      "Temporary generated image staging directory",
    );
  }

  if (hasBackup) {
    await verifyTransactionChildDirectory(
      imagesRoot,
      transactionDirectory,
      TRANSACTION_BACKUP_DIRECTORY_NAME,
      "Temporary generated image backup directory",
    );
  }

  if (hasJournalTemp) {
    await verifyRegularFileInsideDirectory(
      transactionDirectory,
      path.join(transactionDirectory, TRANSACTION_JOURNAL_TEMP_FILE_NAME),
      "Temporary image transaction journal",
    );
  }

  const journalPath = path.join(transactionDirectory, TRANSACTION_JOURNAL_FILE_NAME);
  if (!hasJournal) {
    if (hasStaging || hasBackup) {
      throw new ImagePipelineError(
        `Image transaction ${transactionDirectory} is missing its journal while containing staging or backup data; preserved for manual inspection.`,
      );
    }

    return { journal: undefined, journalPath, hasStaging, hasBackup, hasJournalTemp };
  }

  const journal = await readImageTransactionJournal(transactionDirectory, transactionId);
  return { journal, journalPath, hasStaging, hasBackup, hasJournalTemp };
}

function recoveryError(transactionDirectory: string, detail: string): ImagePipelineError {
  return new ImagePipelineError(
    `Responsive image transaction recovery failed for ${transactionDirectory}: ${detail} All candidate data has been preserved for inspection.`,
  );
}

function sameFileNameSet(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

async function removeFlatTransactionChildDirectory(
  imagesRoot: string,
  transactionDirectory: string,
  childName: string,
  label: string,
  allowedFileNames?: ReadonlySet<string>,
): Promise<void> {
  const childPath = await verifyTransactionChildDirectory(
    imagesRoot,
    transactionDirectory,
    childName,
    label,
  );
  const names = await listFlatRegularFiles(childPath, label);

  if (allowedFileNames !== undefined) {
    const unexpected = names.filter((name) => !allowedFileNames.has(name));
    if (unexpected.length > 0) {
      throw recoveryError(
        transactionDirectory,
        `${label} contains entries not recorded by the transaction journal: ${unexpected.map((name) => path.join(childPath, name)).join(", ")}.`,
      );
    }
  }

  for (const name of names) {
    const filePath = path.join(childPath, name);
    await verifyRegularFileInsideDirectory(childPath, filePath, label);
    try {
      await unlink(filePath);
    } catch (error) {
      throw recoveryError(
        transactionDirectory,
        `unable to remove ${filePath}: ${errorMessage(error)}.`,
      );
    }
  }

  try {
    await rmdir(childPath);
  } catch (error) {
    throw recoveryError(
      transactionDirectory,
      `unable to remove ${childPath}: ${errorMessage(error)}.`,
    );
  }
}

async function removeTransactionJournalAndDirectory(
  imagesRoot: string,
  transactionDirectory: string,
): Promise<void> {
  await verifyContainedDirectory(imagesRoot, transactionDirectory, "Image transaction directory");

  const entries = (await readdir(transactionDirectory)).sort();
  const unexpected = entries.filter(
    (entry) =>
      entry !== TRANSACTION_JOURNAL_FILE_NAME && entry !== TRANSACTION_JOURNAL_TEMP_FILE_NAME,
  );

  if (unexpected.length > 0) {
    throw recoveryError(
      transactionDirectory,
      `refusing to remove the journal while recovery data remains: ${unexpected.map((entry) => path.join(transactionDirectory, entry)).join(", ")}.`,
    );
  }

  if (entries.includes(TRANSACTION_JOURNAL_TEMP_FILE_NAME)) {
    await removeRegularFileIfExists(
      transactionDirectory,
      path.join(transactionDirectory, TRANSACTION_JOURNAL_TEMP_FILE_NAME),
      "Temporary image transaction journal",
    );
  }

  if (entries.includes(TRANSACTION_JOURNAL_FILE_NAME)) {
    await removeRegularFileIfExists(
      transactionDirectory,
      path.join(transactionDirectory, TRANSACTION_JOURNAL_FILE_NAME),
      "Image transaction journal",
    );
  }

  const remaining = await readdir(transactionDirectory);
  if (remaining.length > 0) {
    throw recoveryError(
      transactionDirectory,
      `transaction directory is not empty after journal removal: ${remaining.map((entry) => path.join(transactionDirectory, entry)).join(", ")}.`,
    );
  }

  try {
    await rmdir(transactionDirectory);
  } catch (error) {
    throw recoveryError(
      transactionDirectory,
      `unable to remove empty transaction directory: ${errorMessage(error)}.`,
    );
  }
}

async function removeJournalMissingTransactionDirectory(
  imagesRoot: string,
  transactionDirectory: string,
): Promise<void> {
  await verifyContainedDirectory(imagesRoot, transactionDirectory, "Image transaction directory");
  const entries = (await readdir(transactionDirectory)).sort();
  const unexpected = entries.filter((entry) => entry !== TRANSACTION_JOURNAL_TEMP_FILE_NAME);

  if (unexpected.length > 0) {
    throw recoveryError(
      transactionDirectory,
      `journal is missing while transaction data exists: ${unexpected.map((entry) => path.join(transactionDirectory, entry)).join(", ")}.`,
    );
  }

  if (entries.includes(TRANSACTION_JOURNAL_TEMP_FILE_NAME)) {
    await removeRegularFileIfExists(
      transactionDirectory,
      path.join(transactionDirectory, TRANSACTION_JOURNAL_TEMP_FILE_NAME),
      "Temporary image transaction journal",
    );
  }

  const remaining = await readdir(transactionDirectory);
  if (remaining.length > 0) {
    throw recoveryError(
      transactionDirectory,
      `transaction directory is not empty: ${remaining.map((entry) => path.join(transactionDirectory, entry)).join(", ")}.`,
    );
  }

  try {
    await rmdir(transactionDirectory);
  } catch (error) {
    throw recoveryError(
      transactionDirectory,
      `unable to remove empty transaction directory: ${errorMessage(error)}.`,
    );
  }
}

async function cleanupUncommittedTransactionRemainder(
  imagesRoot: string,
  transactionDirectory: string,
  hasStaging: boolean,
): Promise<void> {
  if (hasStaging) {
    await removeFlatTransactionChildDirectory(
      imagesRoot,
      transactionDirectory,
      TRANSACTION_STAGING_DIRECTORY_NAME,
      "Temporary generated image staging directory",
    );
  }

  await removeTransactionJournalAndDirectory(imagesRoot, transactionDirectory);
}

async function cleanupCommittedTransaction(
  imagesRoot: string,
  transactionDirectory: string,
  journal: ImageTransactionJournal,
  hasStaging: boolean,
  hasBackup: boolean,
): Promise<void> {
  if (hasBackup) {
    if (!journal.previousExisted) {
      throw recoveryError(
        transactionDirectory,
        `an unexpected backup directory exists at ${path.join(transactionDirectory, TRANSACTION_BACKUP_DIRECTORY_NAME)}.`,
      );
    }

    await removeFlatTransactionChildDirectory(
      imagesRoot,
      transactionDirectory,
      TRANSACTION_BACKUP_DIRECTORY_NAME,
      "Temporary generated image backup directory",
      new Set(journal.previousFiles),
    );
  }

  if (hasStaging) {
    await removeFlatTransactionChildDirectory(
      imagesRoot,
      transactionDirectory,
      TRANSACTION_STAGING_DIRECTORY_NAME,
      "Temporary generated image staging directory",
    );
  }

  await removeTransactionJournalAndDirectory(imagesRoot, transactionDirectory);
}

async function restorePreviousGeneratedOutput(
  imagesRoot: string,
  transactionDirectory: string,
  journal: ImageTransactionJournal,
  backupNames: readonly string[],
  generatedDirectory: string,
  hasStaging: boolean,
): Promise<void> {
  if (!journal.previousExisted) {
    throw recoveryError(
      transactionDirectory,
      "cannot restore a previous output because the journal records none.",
    );
  }

  if (!sameFileNameSet(backupNames, journal.previousFiles)) {
    throw recoveryError(
      transactionDirectory,
      `backup ${path.join(transactionDirectory, TRANSACTION_BACKUP_DIRECTORY_NAME)} does not match the recorded previous output files.`,
    );
  }

  const backupPath = path.join(transactionDirectory, TRANSACTION_BACKUP_DIRECTORY_NAME);
  try {
    await verifyTransactionChildDirectory(
      imagesRoot,
      transactionDirectory,
      TRANSACTION_BACKUP_DIRECTORY_NAME,
      "Temporary generated image backup directory",
    );
    await assertPathAbsent(generatedDirectory, "Generated image directory");
    await rename(backupPath, generatedDirectory);
  } catch (error) {
    throw recoveryError(
      transactionDirectory,
      `unable to restore ${backupPath} to ${generatedDirectory}: ${errorMessage(error)}.`,
    );
  }

  const restoredState = await inspectGeneratedDirectoryState(imagesRoot, generatedDirectory);
  if (restoredState === "absent") {
    throw recoveryError(
      transactionDirectory,
      `previous output restoration could not be confirmed at ${generatedDirectory}.`,
    );
  }

  const restoredNames = await listFlatRegularFiles(generatedDirectory, "Generated image directory");
  if (!sameFileNameSet(restoredNames, journal.previousFiles)) {
    throw recoveryError(
      transactionDirectory,
      `restored output at ${generatedDirectory} does not match the recorded previous file set.`,
    );
  }

  await cleanupUncommittedTransactionRemainder(imagesRoot, transactionDirectory, hasStaging);
}

async function recoverImageTransaction(
  imagesRoot: string,
  transactionDirectory: string,
  transactionId: string,
): Promise<void> {
  const contents = await inspectTransactionContents(
    imagesRoot,
    transactionDirectory,
    transactionId,
  );

  if (contents.journal === undefined) {
    await removeJournalMissingTransactionDirectory(imagesRoot, transactionDirectory);
    return;
  }

  const journal = contents.journal;

  if (journal.desiredEmpty && contents.hasStaging) {
    throw recoveryError(
      transactionDirectory,
      `an unexpected staging directory exists at ${path.join(transactionDirectory, TRANSACTION_STAGING_DIRECTORY_NAME)} for an empty replacement.`,
    );
  }

  const generatedDirectory = path.join(imagesRoot, "generated");
  const generatedState = await inspectGeneratedDirectoryState(imagesRoot, generatedDirectory);
  let generatedNames: readonly string[] | undefined;
  if (generatedState === "present") {
    generatedNames = await listFlatRegularFiles(generatedDirectory, "Generated image directory");
  }

  let backupNames: readonly string[] | undefined;
  if (contents.hasBackup) {
    const backupPath = await verifyTransactionChildDirectory(
      imagesRoot,
      transactionDirectory,
      TRANSACTION_BACKUP_DIRECTORY_NAME,
      "Temporary generated image backup directory",
    );
    backupNames = await listFlatRegularFiles(
      backupPath,
      "Temporary generated image backup directory",
    );
  }

  if (contents.hasStaging) {
    const stagingPath = await verifyTransactionChildDirectory(
      imagesRoot,
      transactionDirectory,
      TRANSACTION_STAGING_DIRECTORY_NAME,
      "Temporary generated image staging directory",
    );
    await listFlatRegularFiles(stagingPath, "Temporary generated image staging directory");
  }

  const generatedMatchesExpected =
    generatedNames !== undefined && sameFileNameSet(generatedNames, journal.expectedFiles);
  const generatedMatchesPrevious =
    generatedNames !== undefined && sameFileNameSet(generatedNames, journal.previousFiles);

  if (journal.desiredEmpty && journal.state !== "committed") {
    if (generatedState === "present") {
      if (contents.hasBackup) {
        throw recoveryError(
          transactionDirectory,
          `both generated output ${generatedDirectory} and backup ${path.join(transactionDirectory, TRANSACTION_BACKUP_DIRECTORY_NAME)} exist.`,
        );
      }

      if (!journal.previousExisted || !generatedMatchesPrevious) {
        throw recoveryError(
          transactionDirectory,
          `generated output ${generatedDirectory} does not match the recorded previous output.`,
        );
      }

      // The previous output was never moved (initialized), or an interrupted
      // rollback restored it before cleanup completed (previous-moved/installed).
      // In both cases the exact recorded previous file set is present and no
      // backup remains, so finishing transaction cleanup preserves rollback
      // idempotently without touching the restored generated directory.
      await cleanupUncommittedTransactionRemainder(
        imagesRoot,
        transactionDirectory,
        contents.hasStaging,
      );
      return;
    }

    if (journal.previousExisted) {
      if (!contents.hasBackup || backupNames === undefined) {
        throw recoveryError(
          transactionDirectory,
          `required previous-output backup is missing at ${path.join(transactionDirectory, TRANSACTION_BACKUP_DIRECTORY_NAME)}.`,
        );
      }

      await restorePreviousGeneratedOutput(
        imagesRoot,
        transactionDirectory,
        journal,
        backupNames,
        generatedDirectory,
        contents.hasStaging,
      );
      return;
    }

    if (contents.hasBackup) {
      throw recoveryError(
        transactionDirectory,
        `an unexpected backup exists at ${path.join(transactionDirectory, TRANSACTION_BACKUP_DIRECTORY_NAME)}.`,
      );
    }

    await cleanupUncommittedTransactionRemainder(
      imagesRoot,
      transactionDirectory,
      contents.hasStaging,
    );
    return;
  }

  if (journal.desiredEmpty) {
    if (generatedState === "present") {
      throw recoveryError(
        transactionDirectory,
        `generated output ${generatedDirectory} exists for a committed empty output.`,
      );
    }

    await cleanupCommittedTransaction(
      imagesRoot,
      transactionDirectory,
      journal,
      contents.hasStaging,
      contents.hasBackup,
    );
    return;
  }

  if (journal.state === "committed") {
    if (generatedState !== "present" || !generatedMatchesExpected) {
      throw recoveryError(
        transactionDirectory,
        `generated output ${generatedDirectory} is missing or does not match the committed expected file set.`,
      );
    }

    await cleanupCommittedTransaction(
      imagesRoot,
      transactionDirectory,
      journal,
      contents.hasStaging,
      contents.hasBackup,
    );
    return;
  }

  if (journal.state === "installed") {
    if (generatedState !== "present" || !generatedMatchesExpected) {
      throw recoveryError(
        transactionDirectory,
        `installed generated output ${generatedDirectory} is missing or incomplete.`,
      );
    }

    if (contents.hasStaging) {
      throw recoveryError(
        transactionDirectory,
        `both installed output ${generatedDirectory} and staging ${path.join(transactionDirectory, TRANSACTION_STAGING_DIRECTORY_NAME)} exist.`,
      );
    }

    if (journal.previousExisted) {
      if (!contents.hasBackup || backupNames === undefined) {
        throw recoveryError(
          transactionDirectory,
          `required previous-output backup is missing at ${path.join(transactionDirectory, TRANSACTION_BACKUP_DIRECTORY_NAME)}.`,
        );
      }

      if (!sameFileNameSet(backupNames, journal.previousFiles)) {
        throw recoveryError(
          transactionDirectory,
          `backup ${path.join(transactionDirectory, TRANSACTION_BACKUP_DIRECTORY_NAME)} does not match the recorded previous output.`,
        );
      }
    } else if (contents.hasBackup) {
      throw recoveryError(
        transactionDirectory,
        `an unexpected backup exists at ${path.join(transactionDirectory, TRANSACTION_BACKUP_DIRECTORY_NAME)}.`,
      );
    }

    await cleanupCommittedTransaction(
      imagesRoot,
      transactionDirectory,
      journal,
      false,
      contents.hasBackup,
    );
    return;
  }

  if (journal.state === "previous-moved") {
    if (generatedState === "present") {
      if (contents.hasStaging) {
        throw recoveryError(
          transactionDirectory,
          `staging ${path.join(transactionDirectory, TRANSACTION_STAGING_DIRECTORY_NAME)} and generated output ${generatedDirectory} both exist.`,
        );
      }

      if (generatedMatchesExpected) {
        if (contents.hasBackup) {
          if (!journal.previousExisted) {
            throw recoveryError(
              transactionDirectory,
              `an unexpected backup exists at ${path.join(transactionDirectory, TRANSACTION_BACKUP_DIRECTORY_NAME)}.`,
            );
          }

          if (backupNames === undefined || !sameFileNameSet(backupNames, journal.previousFiles)) {
            throw recoveryError(
              transactionDirectory,
              `backup ${path.join(transactionDirectory, TRANSACTION_BACKUP_DIRECTORY_NAME)} does not match the recorded previous output.`,
            );
          }
        }

        await cleanupCommittedTransaction(
          imagesRoot,
          transactionDirectory,
          journal,
          false,
          contents.hasBackup,
        );
        return;
      }

      if (journal.previousExisted && generatedMatchesPrevious && !contents.hasBackup) {
        await cleanupUncommittedTransactionRemainder(
          imagesRoot,
          transactionDirectory,
          contents.hasStaging,
        );
        return;
      }

      throw recoveryError(
        transactionDirectory,
        `generated output ${generatedDirectory} does not match the expected or recorded previous file set.`,
      );
    }

    if (!journal.previousExisted) {
      throw recoveryError(
        transactionDirectory,
        "previous output was moved but the journal records no previous output.",
      );
    }

    if (!contents.hasBackup || backupNames === undefined) {
      throw recoveryError(
        transactionDirectory,
        `required previous-output backup is missing at ${path.join(transactionDirectory, TRANSACTION_BACKUP_DIRECTORY_NAME)}.`,
      );
    }

    await restorePreviousGeneratedOutput(
      imagesRoot,
      transactionDirectory,
      journal,
      backupNames,
      generatedDirectory,
      contents.hasStaging,
    );
    return;
  }

  if (journal.previousExisted) {
    if (generatedState === "present") {
      if (contents.hasBackup) {
        throw recoveryError(
          transactionDirectory,
          `both generated output ${generatedDirectory} and backup ${path.join(transactionDirectory, TRANSACTION_BACKUP_DIRECTORY_NAME)} exist.`,
        );
      }

      if (!generatedMatchesPrevious) {
        throw recoveryError(
          transactionDirectory,
          `generated output ${generatedDirectory} does not match the recorded previous output.`,
        );
      }

      await cleanupUncommittedTransactionRemainder(
        imagesRoot,
        transactionDirectory,
        contents.hasStaging,
      );
      return;
    }

    if (contents.hasBackup && backupNames !== undefined) {
      await restorePreviousGeneratedOutput(
        imagesRoot,
        transactionDirectory,
        journal,
        backupNames,
        generatedDirectory,
        contents.hasStaging,
      );
      return;
    }

    throw recoveryError(
      transactionDirectory,
      `previous-output backup is missing at ${path.join(transactionDirectory, TRANSACTION_BACKUP_DIRECTORY_NAME)} while generated output is absent.`,
    );
  }

  if (contents.hasBackup) {
    throw recoveryError(
      transactionDirectory,
      `an unexpected backup exists at ${path.join(transactionDirectory, TRANSACTION_BACKUP_DIRECTORY_NAME)}.`,
    );
  }

  if (generatedState === "present") {
    if (contents.hasStaging) {
      throw recoveryError(
        transactionDirectory,
        `staging ${path.join(transactionDirectory, TRANSACTION_STAGING_DIRECTORY_NAME)} and generated output ${generatedDirectory} both exist.`,
      );
    }

    if (!generatedMatchesExpected) {
      throw recoveryError(
        transactionDirectory,
        `generated output ${generatedDirectory} does not match the expected staged file set.`,
      );
    }

    await cleanupCommittedTransaction(imagesRoot, transactionDirectory, journal, false, false);
    return;
  }

  await cleanupUncommittedTransactionRemainder(
    imagesRoot,
    transactionDirectory,
    contents.hasStaging,
  );
}

function isImageGenerationLockCandidateName(entry: string): boolean {
  if (!entry.startsWith(IMAGE_GENERATION_LOCK_CANDIDATE_PREFIX)) {
    return false;
  }

  return TRANSACTION_ID_PATTERN.test(entry.slice(IMAGE_GENERATION_LOCK_CANDIDATE_PREFIX.length));
}

async function recoverInterruptedTransactionsUnderLock(imagesRoot: string): Promise<number> {
  const entries = (await readdir(imagesRoot)).sort();
  const matchingEntries = entries.filter((entry) => entry.startsWith(".t016-images-"));
  const transactions: { readonly transactionId: string; readonly path: string }[] = [];
  const unrecognizedPaths: string[] = [];

  for (const entry of matchingEntries) {
    if (entry === IMAGE_GENERATION_LOCK_FILE_NAME || isImageGenerationLockCandidateName(entry)) {
      continue;
    }

    const fullPath = path.join(imagesRoot, entry);
    if (!entry.startsWith(IMAGE_TRANSACTION_PREFIX)) {
      unrecognizedPaths.push(fullPath);
      continue;
    }

    const transactionId = entry.slice(IMAGE_TRANSACTION_PREFIX.length);
    if (!TRANSACTION_ID_PATTERN.test(transactionId)) {
      unrecognizedPaths.push(fullPath);
      continue;
    }

    await verifyContainedDirectory(imagesRoot, fullPath, "Image transaction directory");
    transactions.push({ transactionId, path: fullPath });
  }

  if (unrecognizedPaths.length > 0) {
    throw new ImagePipelineError(
      `Unjournaled or unrecognized responsive image temporary artifacts cannot be recovered automatically; preserved for manual inspection: ${unrecognizedPaths.join(", ")}.`,
    );
  }

  if (transactions.length > 1) {
    throw new ImagePipelineError(
      `Multiple responsive image transactions require manual inspection: ${transactions.map((transaction) => transaction.path).join(", ")}. Preserved without modification.`,
    );
  }

  const transaction = transactions[0];
  if (transaction === undefined) {
    return 0;
  }

  await recoverImageTransaction(imagesRoot, transaction.path, transaction.transactionId);
  return 1;
}

function encodeImage(
  pipeline: ReturnType<typeof sharp>,
  format: GeneratedImageFormat,
): ReturnType<typeof sharp> {
  switch (format) {
    case "avif":
      return pipeline.avif({ quality: 55, effort: 4, chromaSubsampling: "4:2:0" });
    case "webp":
      return pipeline.webp({ quality: 82, alphaQuality: 100, effort: 4 });
    case "jpeg":
      return pipeline.jpeg({ quality: 82, progressive: true });
    case "png":
      return pipeline.png({ compressionLevel: 9, adaptiveFiltering: false, palette: false });
    default: {
      const unsupported: never = format;
      throw new ImagePipelineError(`Unsupported output image format: ${String(unsupported)}`);
    }
  }
}

async function writeAtomically(
  targetPath: string,
  writeTemporary: (temporaryPath: string) => Promise<void>,
): Promise<void> {
  const temporaryPath = path.join(
    path.dirname(targetPath),
    `.${path.basename(targetPath)}.${process.pid}-${randomUUID()}.tmp`,
  );

  try {
    await writeTemporary(temporaryPath);
    await rename(temporaryPath, targetPath);
  } catch (error) {
    try {
      const stats = await lstat(temporaryPath);
      if (!stats.isSymbolicLink() && stats.isFile()) {
        await unlink(temporaryPath);
      }
    } catch {
      // Preserve cleanup uncertainty; the staging directory remains recoverable by journal.
    }
    throw error;
  }
}

async function generateDerivative(task: DerivativeTask): Promise<void> {
  const expectedMimeType = OUTPUT_MIME_TYPES[task.format];

  try {
    await writeAtomically(task.targetPath, async (temporaryPath) => {
      const pipeline = sharp(task.sourcePath, { failOn: "warning" }).autoOrient().resize({
        width: task.width,
        withoutEnlargement: true,
        fit: "inside",
      });
      const encoded = encodeImage(pipeline, task.format);
      const info = await encoded.toFile(temporaryPath);

      if (info.width !== task.width || info.height !== task.height) {
        throw new ImagePipelineError(
          `Unexpected dimensions for ${task.publicPath}: expected ${task.width}x${task.height}, received ${info.width}x${info.height}.`,
        );
      }

      const outputMetadata: ImageMetadataShape = await sharp(temporaryPath, {
        failOn: "warning",
      }).metadata();

      if (!metadataMatchesMimeType(outputMetadata, expectedMimeType)) {
        throw new ImagePipelineError(
          `Unexpected encoded MIME type for ${task.publicPath}: expected ${expectedMimeType}.`,
        );
      }

      if (outputMetadata.width !== task.width || outputMetadata.height !== task.height) {
        throw new ImagePipelineError(
          `Encoded file ${task.publicPath} has unexpected dimensions after writing.`,
        );
      }

      if (outputMetadata.orientation !== undefined) {
        throw new ImagePipelineError(
          `Encoded file ${task.publicPath} retained EXIF orientation metadata.`,
        );
      }

      if (task.hasAlpha && outputMetadata.hasAlpha !== true) {
        throw new ImagePipelineError(
          `Encoded file ${task.publicPath} did not preserve the source alpha channel.`,
        );
      }
    });
  } catch (error) {
    if (error instanceof ImagePipelineError) {
      throw error;
    }

    throw new ImagePipelineError(
      `Failed to generate ${task.publicPath} from ${task.asset.path}: ${errorMessage(error)}`,
    );
  }
}

async function runBounded<T>(
  tasks: readonly (() => Promise<T>)[],
  concurrency: number,
): Promise<readonly T[]> {
  if (tasks.length === 0) {
    return [];
  }

  const results = new Array<T>(tasks.length);
  const errors = new Array<{ readonly error: unknown } | undefined>(tasks.length);
  let nextIndex = 0;

  const workerCount = Math.min(concurrency, tasks.length);
  const workers = Array.from({ length: workerCount }, async () => {
    while (nextIndex < tasks.length) {
      const index = nextIndex;
      nextIndex += 1;

      const task = tasks[index];
      if (task === undefined) {
        continue;
      }

      try {
        results[index] = await task();
      } catch (error) {
        errors[index] = { error };
      }
    }
  });

  await Promise.all(workers);

  const firstError = errors.find((error) => error !== undefined);
  if (firstError !== undefined) {
    throw firstError.error;
  }

  return results;
}

async function verifyStagedOutputFiles(
  imagesRoot: string,
  transactionDirectory: string,
  expectedFiles: readonly string[],
): Promise<void> {
  const stagingDirectory = await verifyTransactionChildDirectory(
    imagesRoot,
    transactionDirectory,
    TRANSACTION_STAGING_DIRECTORY_NAME,
    "Temporary generated image staging directory",
  );
  const stagedNames = await listFlatRegularFiles(
    stagingDirectory,
    "Temporary generated image staging directory",
  );

  if (!sameFileNameSet(stagedNames, expectedFiles)) {
    throw new ImagePipelineError(
      "The staged responsive image directory is incomplete or contains unexpected files.",
    );
  }
}

async function createImageTransaction(
  imagesRoot: string,
  fields: {
    readonly previousExisted: boolean;
    readonly desiredEmpty: boolean;
    readonly expectedFiles: readonly string[];
    readonly previousFiles: readonly string[];
  },
): Promise<{
  readonly directory: string;
  readonly transactionId: string;
  readonly journal: ImageTransactionJournal;
}> {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const transactionId = randomUUID();
    const directory = path.join(imagesRoot, `${IMAGE_TRANSACTION_PREFIX}${transactionId}`);

    try {
      await mkdir(directory);
    } catch (error) {
      if (isErrno(error, "EEXIST")) {
        continue;
      }

      throw new ImagePipelineError(
        `Unable to create image transaction directory ${directory}: ${errorMessage(error)}`,
      );
    }

    await verifyContainedDirectory(imagesRoot, directory, "Image transaction directory");
    const journal: ImageTransactionJournal = {
      version: TRANSACTION_JOURNAL_VERSION,
      transactionId,
      state: "initialized",
      previousExisted: fields.previousExisted,
      desiredEmpty: fields.desiredEmpty,
      expectedFiles: [...fields.expectedFiles].sort(),
      previousFiles: [...fields.previousFiles].sort(),
    };

    try {
      await writeImageTransactionJournal(imagesRoot, directory, journal);
    } catch (error) {
      try {
        const entries = await readdir(directory);
        if (entries.every((entry) => entry === TRANSACTION_JOURNAL_TEMP_FILE_NAME)) {
          await removeJournalMissingTransactionDirectory(imagesRoot, directory);
        }
      } catch {
        // Preserve anything that cannot be proven empty; the journal error is primary.
      }

      throw error;
    }

    return { directory, transactionId, journal };
  }

  throw new ImagePipelineError("Unable to create a unique image transaction directory.");
}

async function updateImageTransactionState(
  imagesRoot: string,
  transactionDirectory: string,
  journal: ImageTransactionJournal,
  state: ImageTransactionState,
): Promise<ImageTransactionJournal> {
  const updated: ImageTransactionJournal = { ...journal, state };
  await writeImageTransactionJournal(imagesRoot, transactionDirectory, updated);
  return updated;
}

async function cleanupFailedUncommittedTransaction(
  imagesRoot: string,
  transactionDirectory: string,
): Promise<void> {
  await verifyContainedDirectory(imagesRoot, transactionDirectory, "Image transaction directory");
  const entries = (await readdir(transactionDirectory)).sort();
  const unexpected = entries.filter(
    (entry) =>
      entry !== TRANSACTION_JOURNAL_FILE_NAME &&
      entry !== TRANSACTION_JOURNAL_TEMP_FILE_NAME &&
      entry !== TRANSACTION_STAGING_DIRECTORY_NAME,
  );

  if (unexpected.length > 0) {
    throw recoveryError(
      transactionDirectory,
      `refusing cleanup with unexpected or backup entries present: ${unexpected.map((entry) => path.join(transactionDirectory, entry)).join(", ")}.`,
    );
  }

  if (entries.includes(TRANSACTION_STAGING_DIRECTORY_NAME)) {
    await removeFlatTransactionChildDirectory(
      imagesRoot,
      transactionDirectory,
      TRANSACTION_STAGING_DIRECTORY_NAME,
      "Temporary generated image staging directory",
    );
  }

  await removeTransactionJournalAndDirectory(imagesRoot, transactionDirectory);
}

async function installPreparedTransaction(
  imagesRoot: string,
  transactionDirectory: string,
  journal: ImageTransactionJournal,
  generatedDirectory: string,
): Promise<void> {
  const stagingDirectory = path.join(transactionDirectory, TRANSACTION_STAGING_DIRECTORY_NAME);

  if (!journal.previousExisted) {
    try {
      await verifyTransactionChildDirectory(
        imagesRoot,
        transactionDirectory,
        TRANSACTION_STAGING_DIRECTORY_NAME,
        "Temporary generated image staging directory",
      );
      await assertPathAbsent(generatedDirectory, "Generated image directory");
      await rename(stagingDirectory, generatedDirectory);
    } catch (error) {
      throw new ImagePipelineError(
        `Unable to install generated image directory ${generatedDirectory}: ${errorMessage(error)}`,
      );
    }

    let activeJournal = journal;
    try {
      activeJournal = await updateImageTransactionState(
        imagesRoot,
        transactionDirectory,
        activeJournal,
        "installed",
      );
      activeJournal = await updateImageTransactionState(
        imagesRoot,
        transactionDirectory,
        activeJournal,
        "committed",
      );
      await cleanupCommittedTransaction(
        imagesRoot,
        transactionDirectory,
        activeJournal,
        false,
        false,
      );
    } catch (error) {
      throw new TransactionRecoveryRequiredError(
        `Generated images were installed at ${generatedDirectory}, but the image transaction could not be finalized: ${errorMessage(error)}. Transaction data remains at ${transactionDirectory} for automatic recovery on the next invocation.`,
      );
    }

    return;
  }

  const backupDirectory = path.join(transactionDirectory, TRANSACTION_BACKUP_DIRECTORY_NAME);

  try {
    await verifyContainedDirectory(imagesRoot, generatedDirectory, "Generated image directory");
    await assertPathAbsent(backupDirectory, "Temporary generated image backup directory");
    await rename(generatedDirectory, backupDirectory);
  } catch (error) {
    throw new ImagePipelineError(
      `Unable to move the previous generated image directory aside: ${errorMessage(error)}`,
    );
  }

  let activeJournal = journal;
  try {
    await verifyTransactionChildDirectory(
      imagesRoot,
      transactionDirectory,
      TRANSACTION_BACKUP_DIRECTORY_NAME,
      "Temporary generated image backup directory",
    );
    activeJournal = await updateImageTransactionState(
      imagesRoot,
      transactionDirectory,
      activeJournal,
      "previous-moved",
    );
    await verifyTransactionChildDirectory(
      imagesRoot,
      transactionDirectory,
      TRANSACTION_STAGING_DIRECTORY_NAME,
      "Temporary generated image staging directory",
    );
    await assertPathAbsent(generatedDirectory, "Generated image directory");
    await rename(stagingDirectory, generatedDirectory);
  } catch (replacementError) {
    let rollbackSucceeded = false;
    let rollbackFailure: unknown;

    try {
      await verifyTransactionChildDirectory(
        imagesRoot,
        transactionDirectory,
        TRANSACTION_BACKUP_DIRECTORY_NAME,
        "Temporary generated image backup directory",
      );
      await assertPathAbsent(generatedDirectory, "Generated image directory");
      await rename(backupDirectory, generatedDirectory);
      const restoredState = await inspectGeneratedDirectoryState(imagesRoot, generatedDirectory);
      if (restoredState === "absent") {
        throw new ImagePipelineError("Restored generated output could not be confirmed.");
      }
      const restoredNames = await listFlatRegularFiles(
        generatedDirectory,
        "Generated image directory",
      );
      if (!sameFileNameSet(restoredNames, journal.previousFiles)) {
        throw new ImagePipelineError(
          "Restored generated output does not match the recorded previous file set.",
        );
      }
      rollbackSucceeded = true;
    } catch (rollbackError) {
      rollbackFailure = rollbackError;
    }

    if (rollbackSucceeded) {
      throw new ImagePipelineError(
        `Unable to install generated images at ${generatedDirectory}: ${errorMessage(replacementError)}; previous generated output was restored.`,
      );
    }

    throw new TransactionRecoveryRequiredError(
      `Unable to install generated images at ${generatedDirectory}: ${errorMessage(replacementError)}; rollback failed: ${errorMessage(rollbackFailure)}. Previous output remains at ${backupDirectory}; transaction recovery is required and will run on the next invocation.`,
    );
  }

  try {
    activeJournal = await updateImageTransactionState(
      imagesRoot,
      transactionDirectory,
      activeJournal,
      "installed",
    );
    activeJournal = await updateImageTransactionState(
      imagesRoot,
      transactionDirectory,
      activeJournal,
      "committed",
    );
    await cleanupCommittedTransaction(imagesRoot, transactionDirectory, activeJournal, false, true);
  } catch (error) {
    throw new TransactionRecoveryRequiredError(
      `Generated images were replaced at ${generatedDirectory}, but the image transaction could not be finalized: ${errorMessage(error)}. Transaction data remains at ${transactionDirectory} for automatic recovery on the next invocation.`,
    );
  }
}

async function replaceGeneratedOutputWithEmpty(imagesRoot: string): Promise<void> {
  const generatedDirectory = path.join(imagesRoot, "generated");
  const state = await inspectGeneratedDirectoryState(imagesRoot, generatedDirectory);
  if (state === "absent") {
    return;
  }

  const previousFiles = await listFlatRegularFiles(generatedDirectory, "Generated image directory");
  const transaction = await createImageTransaction(imagesRoot, {
    previousExisted: true,
    desiredEmpty: true,
    expectedFiles: [],
    previousFiles,
  });
  const backupDirectory = path.join(transaction.directory, TRANSACTION_BACKUP_DIRECTORY_NAME);
  let backupMoved = false;
  let committed = false;

  try {
    await verifyContainedDirectory(imagesRoot, generatedDirectory, "Generated image directory");
    try {
      await assertPathAbsent(backupDirectory, "Temporary generated image backup directory");
      await rename(generatedDirectory, backupDirectory);
      backupMoved = true;
    } catch (error) {
      throw new ImagePipelineError(
        `Unable to move the previous generated image directory aside: ${errorMessage(error)}`,
      );
    }

    await verifyTransactionChildDirectory(
      imagesRoot,
      transaction.directory,
      TRANSACTION_BACKUP_DIRECTORY_NAME,
      "Temporary generated image backup directory",
    );
    let activeJournal = await updateImageTransactionState(
      imagesRoot,
      transaction.directory,
      transaction.journal,
      "previous-moved",
    );
    activeJournal = await updateImageTransactionState(
      imagesRoot,
      transaction.directory,
      activeJournal,
      "installed",
    );
    activeJournal = await updateImageTransactionState(
      imagesRoot,
      transaction.directory,
      activeJournal,
      "committed",
    );
    committed = true;
    await cleanupCommittedTransaction(
      imagesRoot,
      transaction.directory,
      activeJournal,
      false,
      true,
    );
  } catch (error) {
    if (committed) {
      throw new TransactionRecoveryRequiredError(
        `Generated output was removed for an empty manifest, but the image transaction could not be finalized: ${errorMessage(error)}. Transaction data remains at ${transaction.directory} for automatic recovery on the next invocation.`,
      );
    }

    if (backupMoved) {
      let rollbackSucceeded = false;
      let rollbackFailure: unknown;
      try {
        await verifyTransactionChildDirectory(
          imagesRoot,
          transaction.directory,
          TRANSACTION_BACKUP_DIRECTORY_NAME,
          "Temporary generated image backup directory",
        );
        await assertPathAbsent(generatedDirectory, "Generated image directory");
        await rename(backupDirectory, generatedDirectory);
        const restoredState = await inspectGeneratedDirectoryState(imagesRoot, generatedDirectory);
        if (restoredState === "absent") {
          throw new ImagePipelineError("Restored generated output could not be confirmed.");
        }
        const restoredNames = await listFlatRegularFiles(
          generatedDirectory,
          "Generated image directory",
        );
        if (!sameFileNameSet(restoredNames, previousFiles)) {
          throw new ImagePipelineError(
            "Restored generated output does not match the recorded previous file set.",
          );
        }
        rollbackSucceeded = true;
      } catch (rollbackError) {
        rollbackFailure = rollbackError;
      }

      if (!rollbackSucceeded) {
        throw new TransactionRecoveryRequiredError(
          `Unable to complete the empty-manifest replacement: ${errorMessage(error)}; rollback failed: ${errorMessage(rollbackFailure)}. Previous output remains at ${backupDirectory}; transaction recovery is required and will run on the next invocation.`,
        );
      }

      try {
        await cleanupUncommittedTransactionRemainder(imagesRoot, transaction.directory, false);
      } catch (cleanupError) {
        throw new ImagePipelineError(
          `${errorMessage(error)} Previous generated output was restored, but transaction cleanup also failed: ${errorMessage(cleanupError)}`,
        );
      }

      throw new ImagePipelineError(
        `Unable to replace generated images with an empty set: ${errorMessage(error)}; previous generated output was restored.`,
      );
    }

    try {
      await cleanupFailedUncommittedTransaction(imagesRoot, transaction.directory);
    } catch (cleanupError) {
      throw new ImagePipelineError(
        `${errorMessage(error)} Temporary transaction cleanup also failed: ${errorMessage(cleanupError)}`,
      );
    }

    throw error;
  }
}

export async function withImageGenerationLock<T>(
  rootDir: string,
  callback: (imagesRoot: string | undefined) => Promise<T>,
): Promise<T> {
  const imagesRoot = await inspectExistingImagesRoot(rootDir);
  if (imagesRoot === undefined) {
    return callback(undefined);
  }

  const lock = await acquireImageGenerationLock(imagesRoot);
  let result: T | undefined;
  let primaryError: unknown;
  let hasPrimaryError = false;

  try {
    result = await callback(imagesRoot);
  } catch (error) {
    primaryError = error;
    hasPrimaryError = true;
  }

  try {
    await releaseImageGenerationLock(lock);
  } catch (releaseError) {
    if (hasPrimaryError) {
      throw new ImagePipelineError(
        `${errorMessage(primaryError)} Additionally, the responsive image generation lock could not be released: ${errorMessage(releaseError)}`,
      );
    }

    throw releaseError;
  }

  if (hasPrimaryError) {
    throw primaryError;
  }

  return result as T;
}

async function generateResponsiveImagesUnderLock(options: {
  readonly rootDir: string;
  readonly concurrency: number;
  readonly assets: readonly ImageAsset[];
  readonly imagesRoot: string | undefined;
}): Promise<GenerateResponsiveImagesSummary> {
  const { rootDir, concurrency, assets, imagesRoot } = options;

  if (assets.length === 0) {
    if (imagesRoot !== undefined) {
      await replaceGeneratedOutputWithEmpty(imagesRoot);
    }

    return {
      imageCount: 0,
      derivativeCount: 0,
      assets: [],
      generatedDirectory: GENERATED_IMAGE_WORKSPACE_DIRECTORY,
    };
  }

  const validatedSources: ValidatedImageSource[] = [];
  for (const asset of assets) {
    validatedSources.push(await validateImageSource(rootDir, asset));
  }

  if (imagesRoot === undefined) {
    throw new ImagePipelineError(
      "Image directory public/media/images is missing; responsive derivatives cannot be generated.",
    );
  }

  const descriptors: ImageDerivativeDescriptor[] = [];
  const assetSummaries: GeneratedImageAssetSummary[] = [];
  const seenTargetFileNames = new Set<string>();

  for (const source of validatedSources) {
    const files: string[] = [];
    const formats = getOutputFormatsForMimeType(source.asset.mimeType);

    for (const width of source.widths) {
      const height = getScaledImageHeight(source.asset.width, source.asset.height, width);

      for (const format of formats) {
        const fileName = getGeneratedImageFileName(source.asset.id, width, format);
        const publicPath = getGeneratedImagePublicPath(source.asset.id, width, format);

        if (seenTargetFileNames.has(fileName)) {
          throw new ImagePipelineError(`Duplicate generated image path: ${publicPath}`);
        }
        seenTargetFileNames.add(fileName);

        descriptors.push({
          asset: source.asset,
          sourcePath: source.sourcePath,
          format,
          width,
          height,
          publicPath,
          fileName,
          hasAlpha: source.hasAlpha,
        });
        files.push(publicPath);
      }
    }

    assetSummaries.push({
      id: source.asset.id,
      sourcePath: source.asset.path,
      widths: source.widths,
      files,
    });
  }

  const expectedFiles = descriptors.map((descriptor) => descriptor.fileName).sort();
  const generatedDirectory = path.join(imagesRoot, "generated");
  const hadExistingGeneratedDirectory =
    (await inspectGeneratedDirectoryState(imagesRoot, generatedDirectory)) === "present";
  const previousFiles = hadExistingGeneratedDirectory
    ? await listFlatRegularFiles(generatedDirectory, "Generated image directory")
    : [];

  const transaction = await createImageTransaction(imagesRoot, {
    previousExisted: hadExistingGeneratedDirectory,
    desiredEmpty: false,
    expectedFiles,
    previousFiles,
  });

  try {
    const stagingDirectory = path.join(transaction.directory, TRANSACTION_STAGING_DIRECTORY_NAME);
    try {
      await mkdir(stagingDirectory);
    } catch (error) {
      throw new ImagePipelineError(
        `Unable to create temporary generated image staging directory ${stagingDirectory}: ${errorMessage(error)}`,
      );
    }
    await verifyTransactionChildDirectory(
      imagesRoot,
      transaction.directory,
      TRANSACTION_STAGING_DIRECTORY_NAME,
      "Temporary generated image staging directory",
    );

    const tasks: DerivativeTask[] = descriptors.map((descriptor) => ({
      asset: descriptor.asset,
      sourcePath: descriptor.sourcePath,
      format: descriptor.format,
      width: descriptor.width,
      height: descriptor.height,
      publicPath: descriptor.publicPath,
      targetPath: path.join(stagingDirectory, descriptor.fileName),
      hasAlpha: descriptor.hasAlpha,
    }));

    await runBounded(
      tasks.map((task) => () => generateDerivative(task)),
      concurrency,
    );
    await verifyStagedOutputFiles(imagesRoot, transaction.directory, expectedFiles);
    await installPreparedTransaction(
      imagesRoot,
      transaction.directory,
      transaction.journal,
      generatedDirectory,
    );
  } catch (error) {
    if (error instanceof TransactionRecoveryRequiredError) {
      throw error;
    }

    try {
      await cleanupFailedUncommittedTransaction(imagesRoot, transaction.directory);
    } catch (cleanupError) {
      throw new ImagePipelineError(
        `${errorMessage(error)} Temporary staging cleanup also failed: ${errorMessage(cleanupError)}`,
      );
    }

    throw error;
  }

  return {
    imageCount: validatedSources.length,
    derivativeCount: assetSummaries.reduce((count, asset) => count + asset.files.length, 0),
    assets: assetSummaries,
    generatedDirectory: GENERATED_IMAGE_WORKSPACE_DIRECTORY,
  };
}

export async function recoverInterruptedImageTransactions(
  options: RecoverInterruptedImageTransactionsOptions = {},
): Promise<RecoverInterruptedImageTransactionsSummary> {
  const rootDir = path.resolve(options.rootDir ?? process.cwd());

  return withImageGenerationLock(rootDir, async (imagesRoot) => {
    const recoveredTransactionCount =
      imagesRoot === undefined ? 0 : await recoverInterruptedTransactionsUnderLock(imagesRoot);
    return { recoveredTransactionCount };
  });
}

export async function generateResponsiveImages(
  options: GenerateResponsiveImagesOptions,
): Promise<GenerateResponsiveImagesSummary> {
  const rootDir = path.resolve(options.rootDir ?? process.cwd());
  const concurrency = normalizeConcurrency(options.concurrency);
  const assets = validateImageAssetEntries(options.assets);

  return withImageGenerationLock(rootDir, async (imagesRoot) => {
    if (imagesRoot !== undefined) {
      await recoverInterruptedTransactionsUnderLock(imagesRoot);
    }

    return generateResponsiveImagesUnderLock({ rootDir, concurrency, assets, imagesRoot });
  });
}

export async function generateImagesFromWorkspace(
  options: GenerateImagesOptions = {},
): Promise<GenerateImagesSummary> {
  const rootDir = path.resolve(options.rootDir ?? process.cwd());
  const concurrency = normalizeConcurrency(options.concurrency);

  return withImageGenerationLock(rootDir, async (imagesRoot) => {
    if (imagesRoot !== undefined) {
      await recoverInterruptedTransactionsUnderLock(imagesRoot);
    }

    const manifest = await loadMediaManifest(rootDir);
    if (manifest.status === "missing") {
      throw new ImagePipelineError(
        `The required media manifest ${manifest.source} is missing. T021 must author it before responsive images can be generated.`,
      );
    }

    const summary = await generateResponsiveImagesUnderLock({
      rootDir,
      concurrency,
      assets: manifest.imageAssets,
      imagesRoot,
    });

    return {
      manifest: { status: "present", source: manifest.source },
      imageCount: summary.imageCount,
      skippedNonImageCount: manifest.skippedNonImageCount,
      derivativeCount: summary.derivativeCount,
      assets: summary.assets,
      generatedDirectory: summary.generatedDirectory,
    };
  });
}

export function formatGenerateImagesSummary(summary: GenerateImagesSummary): string {
  const lines: string[] = [];

  if (summary.manifest.status === "missing") {
    lines.push(
      `Media manifest: ${summary.manifest.source} is missing (T021 has not authored it yet).`,
    );
  } else {
    lines.push(`Media manifest: ${summary.manifest.source}`);
  }

  lines.push(`Image assets processed: ${summary.imageCount}`);
  lines.push(`Non-image media assets skipped: ${summary.skippedNonImageCount}`);
  lines.push(`Derivatives generated: ${summary.derivativeCount}`);

  if (summary.imageCount === 0) {
    lines.push(`Generated directory: ${summary.generatedDirectory} (not created)`);
  } else {
    lines.push(`Generated directory: ${summary.generatedDirectory}`);
  }

  return lines.join("\n");
}

export async function runGenerateImagesCli(
  argv: readonly string[] = process.argv.slice(2),
  options: GenerateImagesCliOptions = {},
): Promise<number> {
  const log = options.log ?? ((message: string) => console.log(message));
  const error = options.error ?? ((message: string) => console.error(message));

  if (argv.length > 0) {
    error("Unexpected arguments.");
    error(CLI_USAGE);
    return 2;
  }

  try {
    const summary = await generateImagesFromWorkspace({ rootDir: options.rootDir });
    log(formatGenerateImagesSummary(summary));
    return 0;
  } catch (caught) {
    error(`Image generation failed: ${errorMessage(caught)}`);
    return 1;
  }
}

function isMainModule(): boolean {
  const entry = process.argv[1];
  return entry !== undefined && import.meta.url === pathToFileURL(entry).href;
}

if (isMainModule()) {
  process.exitCode = await runGenerateImagesCli();
}
