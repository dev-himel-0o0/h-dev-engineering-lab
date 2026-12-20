# ESLint Toolchain Decision

- **Status:** Implemented for owner review (2026-12-20)
- **Scope:** Exact `eslint` and `eslint-config-next` pins for the scaffold
- **Runtime/tooling baseline preserved:** Node.js 26.x (`26.14.0`), npm `12.2.3`, `lockfileVersion: 3`

## Context

ESLint 9.x reached end of life on 2026-08-06 according to the [official ESLint version-support page](https://eslint.org/version-support/), and ESLint `10.17.0` is the current stable release line. The [official Next.js 16 upgrade guide](https://nextjs.org/docs/app/guides/upgrading/version-16) states that `eslint-config-next@16` requires ESLint 9 or later and that `eslint-config-next@16.4.0` or later supports ESLint 10. The project pins [`eslint-config-next@16.5.3`](https://www.npmjs.com/package/eslint-config-next/v/16.5.3), whose published peer range is `eslint: ">=9.0.0"`. Sources were accessed on 2026-12-20.

Three transitive ESLint plugins bundled under `eslint-config-next@16.5.3` still publish peer ranges that stop at ESLint 9:

- [`eslint-plugin-import@2.32.0`](https://www.npmjs.com/package/eslint-plugin-import/v/2.32.0): `eslint: "^2 || ^3 || ^4 || ^5 || ^6 || ^7.2.0 || ^8 || ^9"`
- [`eslint-plugin-jsx-a11y@6.10.2`](https://www.npmjs.com/package/eslint-plugin-jsx-a11y/v/6.10.2): `eslint: "^3 || ^4 || ^5 || ^6 || ^7 || ^8 || ^9"`
- [`eslint-plugin-react@7.37.5`](https://www.npmjs.com/package/eslint-plugin-react/v/7.37.5): `eslint: "^3 || ^4 || ^5 || ^6 || ^7 || ^8 || ^9.7"`

These were the latest published versions of those plugins checked through npm registry metadata on 2026-12-20. Other relevant peers already include ESLint 10 support, including [`eslint-plugin-react-hooks@7.1.1`](https://www.npmjs.com/package/eslint-plugin-react-hooks/v/7.1.1) and [`typescript-eslint@8.76.0`](https://www.npmjs.com/package/typescript-eslint/v/8.76.0).

## Decision

Keep the exact pins `eslint@10.17.0` and `eslint-config-next@16.5.3`.

Do not downgrade ESLint to the end-of-life 9.x line merely to silence metadata warnings. Do not add `--force`, `--legacy-peer-deps`, or package `overrides` workarounds.

`npm ci` succeeds with the pinned versions and emits three `ERESOLVE overriding peer dependency` warnings, one for each stale plugin peer range above. The warning text displays `Conflicting peer dependency: eslint@9.39.5`, but the installed and locked ESLint binary remains `10.17.0`; the warning reflects npm's peer-resolution fallback calculation, not a downgraded installation.

## Trade-off and accepted risk

- **Accepted:** Peer-metadata warnings during installation and an expected non-zero `npm ls --all` result caused by the three stale plugin peer declarations. These are tracked in this record rather than treated as resolved warnings.
- **Rejected:** Moving to an unsupported ESLint line (ESLint 9.39.5) to obtain a warning-free install, or suppressing peer checks with `--force`, `--legacy-peer-deps`, or overrides.
- **Residual risk:** The three plugins do not declare ESLint 10 compatibility in their published peer-dependency ranges. This does not establish that they are runtime-incompatible, but their full compatibility is not guaranteed by those declarations. Next.js explicitly acknowledges this peer-metadata limitation. Current installation and lint checks pass against the minimal Phase 1 scaffold; however, these checks do not establish compatibility across every affected plugin rule or future code path. Continue exercising linting as React components, imports, and application features are added. Treat any plugin runtime exception, unexpected lint behavior, or CI installation failure as a reason to reassess this decision.
- **Follow-up:** Monitor upstream plugin releases for peer ranges that include ESLint 10. Upgrade within the approved exact-pin workflow once supported, and reassess immediately if lint behavior changes, plugin APIs break, or a security concern arises.

## Verification (2026-12-20)

Commands ran with Node.js `v26.14.0` and npm `12.2.3` on the final pinned dependency state:

| Command | Result |
| --- | --- |
| `npm ci` | Exit `0`; 3 expected transitive peer-metadata warnings; 0 vulnerabilities |
| `npm run lint` | Exit `0` |
| `npm run typecheck` | Exit `0` |
| `npm run format:check` | Exit `0` |
| `npm run build` | Exit `0`; static export produced in `out/` |
| `./node_modules/.bin/eslint --version` | `v10.17.0` |

`npm ls --all` exits `1` with `ELSPROBLEMS` for `eslint@10.17.0` because of the same three stale transitive peer declarations. No product scope, approved specs, plan, tasks, or runtime behavior was changed by this decision.
