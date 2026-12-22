# Content Validation Contract

This document defines the T013 content-module contract and validation gates used by the CLI, validated Next.js wrappers, and future static-generation consumers. Validation uses the strict T010 schemas and T011 integrity helpers without adding an aggregate bundle schema.

## Content-module contract

Every authored content module must default-export its content value. Named exports are not treated as authored content.

| Module path | Default export | T010 schema |
|---|---|---|
| `src/content/site.ts` | One site configuration | `SiteConfigSchema` |
| `src/content/media.ts` | An array of media entries | Each entry validated by `MediaAssetSchema`; every index must contain an entry |
| `src/content/profile.ts` | One profile | `ProfileSchema` |
| `src/content/contact.ts` | One contact configuration | `ContactSchema` |
| `src/content/about.ts` | One About value | `AboutSchema` |
| `src/content/skills.ts` | An array of skill categories | `SkillsSchema` |
| `src/content/education.ts` | An array of education entries | `EducationSchema` |
| `src/content/experience.ts` | An array of experience entries | `ExperienceSchema` |
| `src/content/lab.ts` | One Engineering Lab value | `EngineeringLabSchema` |
| `src/content/video.ts` | One Video Résumé | `VideoResumeSchema` |
| `src/content/projects/**/*.ts` | One `Project` | `ProjectSchema` |
| `src/content/stories/**/*.ts` | One `Story` | `StorySchema` |

The `media.ts` array does not have an invented aggregate schema. Every index from `0` through `length - 1` must contain an actual entry, parsed independently with `MediaAssetSchema`; sparse holes are blocking module errors. Project and story files may be nested below their collection directories and are ordered by repository-relative POSIX path.

## Discovery and loading

- Discovery scans `src/content` recursively and sorts recognized modules by their repository-relative POSIX path.
- `src/content/schema.ts` is schema infrastructure and is explicitly excluded.
- `.gitkeep` files are ignored.
- Every symbolic link encountered under `src/content/`, whether to a file or directory, is rejected with a blocking `content-module-symlink` issue at its relative source path. Symlinked directories are never followed.
- The content root `src/content` is inspected with `lstat()` before walking. A symlinked content root is rejected with `content-module-symlink` at `src/content` and is never read through; missing and unreadable roots preserve their existing errors.
- Recursive `.ts` files under `src/content/projects/` and `src/content/stories/` are project and story modules respectively.
- Other `.ts` files directly under `src/content/` are accepted only when they match the ten approved top-level module paths.
- Unknown `.ts` files, including files in nested directories outside the two collections, fail closed.
- Source-like files with `.tsx`, `.mts`, `.cts`, `.js`, `.jsx`, `.mjs`, or `.cjs` extensions fail closed and are never treated as unvalidated content.
- Non-source files other than `.gitkeep` are not content modules.
- An unavailable content directory, import failure, undefined or missing default export, malformed media container, or unknown source file is an error. Discovery and import failures are collected and prevent bundle validation; a partial collection is never treated as complete.
- When discovery or import fails for some modules, successfully imported modules still receive per-module schema validation. Combined diagnostics are deterministic and include both loader failures and schema failures from the successfully imported modules, while no trusted bundle is assembled and no bundle-level integrity or production-completeness checks run against the incomplete workspace.
- Loading runs through the locally pinned `tsx@4.23.16` development dependency, which resolves the project's `@/` TypeScript path alias and extensionless TypeScript imports. No globally installed TypeScript runner is required.

## Validation sequence

1. Discover and load modules with source paths.
2. Validate each module with its corresponding T010 schema. For media, validate every index from `0` through `length - 1` with `MediaAssetSchema`, reporting missing entries as blocking module errors while continuing to validate present entries.
3. If any discovery or loading issue exists, return a failure combining those issues with per-module schema issues from successfully imported modules in deterministic order. Do not assemble a bundle, run T011 integrity checks, or run production-completeness checks against the incomplete workspace.
4. Otherwise, collect module-shape, duplicate-module, and schema issues. If any blocking issue exists, return the failure result without assembling a bundle.
5. Assemble an internal unbranded bundle only from successful `.safeParse().data` values, preserving project and story input order.
6. Reuse T011 helpers against the complete internal bundle:
   - `validateEventHiveExclusion(bundle, [])`
   - `validateSlugCollection` for projects and stories
   - `validateFeaturedProject` for eligible featured projects, including metric evidence checks
   - `validateContactApproval` when contact content is present
   - `validatePlaceholders(bundle, mode, [])`
7. Apply production-release completeness checks only in `production-release` mode.
8. If any blocking issue exists, return only the failure result. Attach the private runtime symbol and construct the `ValidatedContentBundle` only in the final successful return path. Warnings remain non-blocking.

No aggregate `ContentBundleSchema` exists. The bundle is assembled only from schema-produced values.

Placeholder validation runs once against the complete bundle with `rootPath: []`. The T011 rules preserve the non-rendered `About.unresolvedAnecdotes` metadata exception, permitted chronology placeholders, and production rejection of all other unapproved placeholders. If About is validated independently with T011, use `rootPath: ["about"]`; do not also run a separate About pass during complete-bundle validation.

## Issue source provenance

Every issue preserves its code, severity, original message, source, and nested path. For schema and T011 issues, bundle paths are mapped back to the originating module and its relative path:

- `projects[2].metrics[0].label` maps to the third sorted project file with path `metrics.0.label`.
- `about.unresolvedAnecdotes[0]` maps to `src/content/about.ts` with path `unresolvedAnecdotes.0`.
- A duplicate slug maps to the later project or story file.
- Cross-module completeness issues use `(content bundle)` and a bundle path such as `projects` or `stories`.

## Validation modes

| Mode | Behavior |
|---|---|
| `local-development` | Schema and bundle integrity checks; labelled placeholders permitted; missing future modules permitted. |
| `preview` | Same baseline as local development; labelled placeholders permitted for owner review. |
| `production-release` | Same baseline plus blocking-placeholder rejection and the completeness requirements below. |

There is no implicit default mode. Missing or unknown modes fail closed.

## Production-release completeness

Production-release requires all ten top-level modules listed above at their approved paths. A missing module is reported at its expected source path with `production-required-module-missing`.

It also requires:

- At least three eligible featured projects, using the T012 `selectFeaturedProjects` eligibility rule.
- At least two eligible published stories, using the T012 `selectPublishedStories` eligibility rule.
- A published Video Résumé satisfying the existing T010 `VideoResumeSchema`, including owner approval, required coverage and transcript/caption content, and the 120-second duration limit.

Duplicate reporting is limited to distinct useful failures:

- If a placeholder Video Résumé already produces T011's blocking `placeholder` issue, no separate unpublished-video issue is added.
- If `video.ts` is missing, only the required-module issue is reported.
- If any module fails its schema, completeness checks do not run, including for duration violations.
- Placeholder-story errors and the aggregate published-story count error are distinct: one identifies an invalid entry, while the other states that the release lacks enough eligible stories.

Physical media-file existence, image dimensions or derivatives, actual video-file inspection, performance checks, and deployment promotion remain outside T013.

## CLI

```text
npm run validate:content:local-development
npm run validate:content:preview
npm run validate:content:production-release
```

Each script invokes `tsx scripts/validate-content.ts --mode <mode>`. The CLI requires exactly one `--mode` argument with one of the three approved values. It has no environment fallback or default.

Exit codes:

- `0`: validation succeeded; warnings may be present.
- `1`: discovery, loading, module-shape, schema, integrity, placeholder, or production-completeness failure.
- `2`: invalid CLI arguments.

Output reports the selected mode, discovered module count, and each issue with severity, code, source, nested path, and message. In an empty repository, local-development and preview pass with zero modules, while production-release fails closed because required production content is absent.

## Shared in-memory validation API

`src/lib/content-validation.ts` is pure and does not read the filesystem, spawn processes, or read `process.env`. It exports:

- `validateContentModules(modules, mode)`
- `validateContentModuleSchemas(modules)`
- `validateInMemoryContent(candidate, mode)`
- `requireValidatedContentForGeneration(candidate, mode)`
- `parseContentValidationMode(value)`
- `ContentValidationError`
- supporting content-module, issue, result, and `ValidatedContentBundle` types.

Each candidate module is a `ContentModuleInput` with `{ kind, source, value }`, where `value` remains `unknown` until the relevant schema succeeds.

Runtime module metadata is rejected before source identity or schema processing. Each candidate must be a non-null, non-array object with a recognized string `kind` and a non-empty string `source`; malformed entries produce deterministic `content-module-invalid` or `content-module-unknown` issues, use `(content module)` when no valid source string is available, are skipped by source and schema checks, and prevent bundle success. Source string methods are never called on unvalidated metadata, and `requireValidatedContentForGeneration` reports these structured issues through `ContentValidationError`.

Source identity is validated before bundle assembly:

- Every candidate `source` must be unique across all content kinds. A duplicate source produces `content-module-duplicate-source` and prevents a validated bundle and production-completeness success.
- Each of the ten top-level kinds must use its exact approved source path from the content-module contract table; a mismatch produces `content-module-source-mismatch`.
- Project sources must be repository-relative `.ts` paths under `src/content/projects/`, and story sources must be repository-relative `.ts` paths under `src/content/stories/`. Nested directories are supported. Absolute paths, backslashes, empty segments, and `.` or `..` traversal segments are rejected with `content-module-invalid-source`.
- The pure in-memory API does not check filesystem existence; the loader remains responsible for filesystem discovery.
- Source checks run before T011 integrity or production completeness. Any failure returns only a failure result with no bundle, preserving deterministic source order and provenance mapping.

Internal bundle assembly uses unbranded schema-produced values through all T011 and production-completeness checks. Only the final successful return path attaches the private runtime `Symbol("validated-content")` and constructs the nominally typed `ValidatedContentBundle`. A failed result contains no bundle or branded object. `requireValidatedContentForGeneration` throws `ContentValidationError` rather than returning an empty or partial bundle.

The API has no cache. Calling it again after content values change revalidates the new values.

## Static-generation consumer contract

Future static-generation consumers must:

1. Import the complete current set of authored modules.
2. Construct a `ContentModuleInput` candidate at invocation time, preserving each module's source label.
3. Read and parse the explicit `CONTENT_VALIDATION_MODE` supplied by the validated wrapper using `parseContentValidationMode`.
4. Call `requireValidatedContentForGeneration(candidate, mode)`.
5. Derive `generateStaticParams()` or sitemap output only from the returned validated bundle and T012 selectors.
6. Let validation errors propagate; never return an empty or partial route list as a fallback.

Example pattern for a future consumer:

```ts
const mode = parseContentValidationMode(process.env.CONTENT_VALIDATION_MODE);
const bundle = requireValidatedContentForGeneration(currentContentModules, mode);
const eligibleProjects = selectFeaturedProjects(bundle.projects);
```

Do not place a validated bundle in module-level cache or derive static output from a stale earlier validation. Do not put validation side effects inside T012 selectors.

The following future tasks must implement this contract where they own routes or sitemap generation:

- T018 — initial sitemap generation.
- T042 — project detail `generateStaticParams()`.
- T043 — project sitemap integration.
- T079 — story detail `generateStaticParams()`.
- T080 — story sitemap integration.
- T093 — final sitemap and route metadata consistency.

The in-memory API cannot discover files that were never imported. The CLI and startup wrappers remain the authoritative filesystem completeness checks. Future consumers must import the full current content set when constructing their candidate.

## Next.js development and build behavior

`npm run dev` runs `scripts/dev.ts`, which always validates the workspace in `local-development` mode before starting `next dev` and sets `CONTENT_VALIDATION_MODE=local-development` for the child process. Ordinary Next.js development arguments such as `--port 3001` or `--hostname 0.0.0.0` are forwarded to `next dev` after successful validation. Arguments cannot change the validation mode: any `--mode` or `--mode=<value>` attempt is rejected with exit code `2` before Next.js starts.

Next.js calls `generateStaticParams()` during `next dev` when a route is navigated to. Startup validation alone therefore does not protect later edits. Because every static-generation consumer invokes the in-memory gate without caching, an edited imported module is revalidated when Next.js invokes that consumer again. Newly added or removed files may require a dev-server restart so the static import graph includes them. Developers should also run the explicit local-development validation command after editing content.

`npm run build` runs `scripts/build.ts`. It resolves the explicit mode, validates the workspace, and starts `next build` only after validation succeeds. It passes the same mode to the child process through `CONTENT_VALIDATION_MODE`. A validation failure prevents Next.js from starting. The child's exit code or signal outcome is propagated.

The supported build entrypoints are the package scripts. Normal project, CI, and deployment workflows must not call `next build` or `next dev` directly and thereby bypass wrapper validation.

## CI and Vercel mode mapping

GitHub Actions runs:

```text
npm run build -- --mode preview
```

Local static builds must pass `--mode local-development`, `--mode preview`, or `--mode production-release` explicitly.

Vercel keeps `npx --yes npm@12.2.3 run build`, which invokes the validated wrapper. The wrapper requires:

- `VERCEL=1` and `VERCEL_ENV=preview` → `preview`.
- `VERCEL=1` and `VERCEL_ENV=production` → `production-release`.

Missing, partial, unknown, or conflicting Vercel and CLI modes fail before Next.js starts. An inherited `CONTENT_VALIDATION_MODE` is never an input to mode selection; the wrapper overwrites it for the child.

Vercel project configuration must enable System Environment Variables and select Node.js `26.x`, matching `.nvmrc` and `package.json`. If system environment variables are disabled, the wrapper fails closed instead of guessing preview or production. Confirm the Node version, pinned npm commands, selected validation mode, and resulting build outcome in deployment logs.
