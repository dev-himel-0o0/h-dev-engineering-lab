# Phase 2 — Engineering Foundation Setup

> **Status:** Phase 2 setup completed on 2026-12-18. The constitution is ratified at version 1.0.0. Verified tool versions at completion: OpenCode 2.5.1 and Spec Kit CLI 1.5.1. This document is retained as the setup and verification record; do not re-run initialization unless intentionally rebuilding the integration.

> This guide prepares the repository for controlled AI-assisted development. It does not scaffold the website or choose the final application architecture.

## Prerequisites

- Git installed and the local `himel-engineering-lab` clone up to date.
- OpenCode installed (`opencode --version`). The verified version at Phase 2 completion is OpenCode `v2.5.1`; re-confirm the local version before applying configuration.
- `uv` available (`uv --version`). Spec Kit's current CLI installation requires Python 3.11+ and `uv` (or another supported installation method).

## 1. Preserve a clean baseline

From the repository root:

```bash
git status --short --branch
```

If there are uncommitted changes, inspect and preserve them; do not discard them. If the worktree is clean, create a dedicated foundation branch:

```bash
git switch -c chore/engineering-foundation
```

If that branch already exists, inspect it before reusing it. Do not overwrite or abandon existing work.

## 2. Add and commit the reviewed foundation documents

Copy the prepared foundation bundle into the repository root, then inspect the changes:

```bash
git status --short
git diff --check
git diff -- README.md
```

Review all new files, especially `AGENTS.md`, `.opencode/agents/reviewer.md`, and `docs/engineering/`. Once satisfied, make a local checkpoint commit **before running Spec Kit initialization**:

```bash
git add README.md PRODUCT.md REQUIREMENTS.md CONTENT-INVENTORY.md OPEN-QUESTIONS.md AGENTS.md .opencode docs
git diff --cached --check
git diff --cached --stat
git commit -m "docs: establish portfolio and engineering foundation"
```

Do not push yet. This commit is the reviewable baseline required before initializing Spec Kit in an existing repository.

## 3. Install the Specify CLI

Check whether it is already installed:

```bash
specify --version
```

If the command is not found and `uv` is installed:

```bash
uv tool install specify-cli
```

Then verify:

```bash
specify --version
```

If you do not have Python 3.11+ or `uv`, stop and install a supported prerequisite using the official Spec Kit installation guide before continuing.

## 4. Initialize the OpenCode integration

This repository already exists and contains project files. The Spec Kit existing-project guide documents initialization in place with `--here --force`; `--force` can replace files at conflicting managed paths. The Git baseline above is therefore required.

Run from the repository root:

```bash
specify init --here --force --integration opencode
```

Review the output. The official OpenCode integration installs command files under `.opencode/commands/`; the documented invocation uses dotted command names such as `/speckit.specify`.

Do not add optional event handlers, community extensions, or the `.ignore` workaround at this stage. First verify that the core workflow works in this repository.

## 5. Inspect the generated files

```bash
git status --short
find .specify .opencode -maxdepth 4 -type f -print | sort
```

Review every generated or modified file. `git diff` shows changes to already tracked files; `git status --short` lists newly generated files, which should be opened and inspected directly before staging.

```bash
git diff -- .
git status --short
```

Do not accept unexpected replacements or unrelated changes. Confirm that these manually prepared files remain intact:

- `AGENTS.md`
- `docs/engineering/ENGINEERING-CONSTITUTION-DRAFT.md`
- `docs/engineering/AGENT-WORKFLOW.md`
- `.opencode/agents/reviewer.md`
- `PRODUCT.md`, `REQUIREMENTS.md`, `CONTENT-INVENTORY.md`, `OPEN-QUESTIONS.md`

If a file was changed unexpectedly, stop and reconcile the diff before proceeding.

## 6. Create the Spec Kit constitution

Start OpenCode from the repository root:

```bash
opencode
```

In the OpenCode session, invoke the generated constitution command using the syntax the installed integration provides. The current OpenCode integration documents `/speckit.constitution`.

Use this request:

> Read `docs/engineering/ENGINEERING-CONSTITUTION-DRAFT.md`, `AGENTS.md`, `PRODUCT.md`, and `REQUIREMENTS.md`. Create the project's Spec Kit constitution from these principles. Preserve the intent and constraints; do not invent additional product scope. Show the resulting constitution and summarize any interpretation choices before we accept it.

> **Completed on 2026-12-18:** the constitution was created and ratified as version 1.0.0. The prompt above is retained as the original setup instruction.

Review the result. Do not proceed to feature implementation yet.

## 7. Verify agent discovery

In a fresh OpenCode session:

- Confirm project instructions from `AGENTS.md` are loaded.
- Confirm built-in Build, Plan, and Explore agents are available.
- Confirm the custom `reviewer` subagent is discoverable (for example, invoke `@reviewer` to review the foundation documents and generated Spec Kit artifacts; provide the exact files to inspect).
- Confirm the reviewer cannot edit files and reports findings rather than changing the repository.
- Confirm the Spec Kit commands appear and can read the generated specifications.

If an agent or command is missing, inspect the OpenCode version and generated files; do not create duplicate agents or manually invent config keys.

## 8. Review and commit the Spec Kit integration

The Phase 1 documents have already been committed as a baseline. After the Spec Kit integration and constitution have been reviewed:

```bash
git status --short
```

Stage only the generated Spec Kit files and any deliberate edits made during constitution adoption. Inspect the staged contents before committing:

```bash
git add .specify
[ ! -d .opencode/commands ] || git add .opencode/commands
[ ! -f opencode.json ] || git add opencode.json
[ ! -f opencode.jsonc ] || git add opencode.jsonc
[ ! -f .ignore ] || git add .ignore
git diff --cached --check
git diff --cached --stat
```

Add any deliberate constitution edits if needed. Do not stage unrelated local files or secrets. Review the full staged diff, then commit locally:

```bash
git commit -m "chore: initialize spec-driven engineering workflow"
```

Do not push or merge until Himel explicitly approves.

## Official references

- OpenCode instructions: https://opencode.ai/docs/instructions/
- OpenCode agents: https://opencode.ai/docs/agents/
- Spec Kit OpenCode integration: https://github.github.io/spec-kit/integrations/opencode.html
- Spec Kit existing projects: https://github.github.io/spec-kit/how-to/existing-projects.html
- Spec Kit quick start: https://github.github.io/spec-kit/quickstart.html
