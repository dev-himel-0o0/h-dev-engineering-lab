# Vercel Static Preview and Release Policy

This policy records the owner-controlled deployment boundaries for the static export. It does not add serverless functions, edge middleware, request-time Next.js headers, databases, or runtime services.

## Deployment model

- Vercel builds the repository with Node.js 26.x as declared in `package.json` and `.nvmrc`. Vercel's package-manager documentation (last updated 2026-12-15) lists npm 8–11 as supported and maps Node.js 26 builds to npm 11; in the default non-Corepack path, Vercel does not select npm from the `packageManager` field.
- `vercel.json` therefore provisions the pinned npm 12.2.3 through Vercel's supported `installCommand` and `buildCommand` overrides: `npx --yes npm@12.2.3 ci` installs from the committed lockfile, and `npx --yes npm@12.2.3 run build` runs the static export build. Verify the build log shows both pinned commands completing successfully, and re-evaluate this override when Vercel supports npm 12 or changes the Node.js 26 build image.
- Local development and GitHub Actions use the same exact npm version. CI installs npm 12.2.3 globally and verifies `npm --version` before `npm ci`.
- The publish artifact is the static `out/` directory produced by `next build` with `output: "export"`.
- `vercel.json` supplies security response headers (including `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options`, and `Content-Security-Policy`), trailing-slash behavior, and safe redirects. Next.js `headers()`, `redirects()`, `rewrites()`, Proxy, and middleware are not used.
- The current Content Security Policy allows same-origin resources only, with `script-src 'self' 'unsafe-inline'` required for the inline Next.js static bootstrap and RSC payload scripts emitted into exported HTML. Request-time nonces are unavailable in a static export, and the experimental build-time SRI mechanism does not remove the inline-script allowance. `script-src-attr 'none'` blocks inline event-handler attributes, and `style-src 'self'` is kept strict because the generated output has no inline style elements or attributes. Re-evaluate these allowances whenever Next.js output changes or a supported static hash mechanism removes the need for inline scripts.
- Verify the configured headers on deployed preview and production URLs, including HTML routes, hashed assets, `404.html`, `sitemap.xml`, `robots.txt`, and media.

## Preview deployments

- Pull-request and branch deployments are preview-only, clearly labelled placeholders are permitted for owner review, and baseline content/schema validation applies.
- The Vercel build command invokes the validated wrapper in `package.json`. A preview build must complete the preview content-validation mode before `next build` starts: the wrapper maps `VERCEL=1` with `VERCEL_ENV=preview` to `preview`, fails closed on a missing, partial, unknown, or conflicting Vercel/CLI context, and sets `CONTENT_VALIDATION_MODE` for the Next.js child process. Vercel project settings must enable System Environment Variables so this context is available.
- Preview deployments are never production evidence and must never be promoted or aliased to production automatically.
- Placeholder stories remain non-routable in every environment.
- The module contract, discovery rules, and static-generation consumer contract are documented in `docs/engineering/CONTENT-VALIDATION.md`.

## Production releases

- Production promotion is owner-controlled and blocked until the fail-closed production release-validation mode passes, automated checks pass, manual accessibility/link/smoke and performance verification is recorded, and the owner explicitly approves deployment.
- The validated wrapper maps `VERCEL=1` with `VERCEL_ENV=production` to `production-release`; local release checks use the explicit `production-release` CLI mode. Missing, unknown, or conflicting modes abort before Next.js starts. Production-release validation fails closed unless all ten required top-level content modules are present and schema-valid, at least three eligible featured projects and two eligible published stories exist, the Video Résumé is published, and blocking placeholders and integrity failures are resolved as defined in `docs/engineering/CONTENT-VALIDATION.md`.
- Physical asset existence and format checks, field-data performance verification, and deployment promotion are not implemented by the content-validation gate; they remain separate release-verification work.
- The temporary `--passWithNoTests` / `--pass-with-no-tests` flags in the scaffold test scripts are setup allowances, not release evidence. T022 and T023 must add the first real tests, and those flags must be removed before the production release checks above are accepted.
- Canonical production URL configuration is supplied through the approved non-secret build environment variable; no production domain is assumed or guessed in this repository.
- Until those approvals and release checks are complete, the production branch must not be configured for automatic production promotion in Vercel.
