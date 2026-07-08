# Project Setup CLI — design

**Date:** 2026-06-10
**Status:** approved (user pre-authorized end-to-end implementation)

## Problem

This repo is used as a GitHub template. After "Use this template" + clone, every new
project needs the same manual chores, and forgetting one of them has bitten us already:

- The Cloudflare Worker is still named `template-cloudflare-web`, so the first push to
  `main` **overwrites the template's production Worker** (this happened with rec-now).
- The workspace scope `@template-cloudflare/*` appears in 10 package.jsons, turbo
  filters, imports and ~27 times in `pnpm-lock.yaml`; renaming partially breaks
  `pnpm install --frozen-lockfile` in CI.
- `.env` / `.dev.vars` must be hand-copied from examples and filled (incl. the
  `STORAGE_*` vars the zod schema requires).
- A dev database must be provisioned and the 8 GitHub Actions secrets
  (`CF_API_TOKEN`, `ACCOUNT_ID`, `DATABASE_URL`, `BETTER_AUTH_SECRET`,
  `STORAGE_BUCKET`, `STORAGE_ENDPOINT`, `STORAGE_ACCESS_KEY_ID`,
  `STORAGE_SECRET_ACCESS_KEY`) must be copy-pasted into the repo.

## Goal

`git clone` → `pnpm install` → `pnpm setup` → answer 2–4 prompts → project renamed,
envs created, dev DB live, CI secrets set. As close to zero copy-paste as possible.

## Approaches considered

1. **Workspace package + `pnpm setup` wizard (chosen).** Runs locally after install,
   can touch files, spawn `neondb`, `op` and `gh`. One-time cost per clone, no
   publishing overhead.
2. Published `create-*` npm package. Adds publish/version overhead for a personal
   template; the wizard would still need the cloned repo checkout. YAGNI.
3. GitHub "template cleanup" workflow that renames on repo creation. Server-side
   only: cannot create local `.env`, provision the DB interactively, or read
   1Password. Could complement (1) later; not now.

## Design

New workspace package **`packages/project-setup-cli`** (`@template-cloudflare/project-setup-cli`),
plain ESM JavaScript (`.mjs`, runs on any Node ≥ 20 — no build step), using
`@clack/prompts` for the shadcn-style UX. Root script: `"setup": "node packages/project-setup-cli/src/index.mjs"`.

Small modules, one responsibility each:

| Module | Responsibility |
| --- | --- |
| `src/index.mjs` | CLI entry: flag parsing, wizard orchestration, summary |
| `src/rename.mjs` | Global `template-cloudflare` → `<name>` replace over `git ls-files` text files (binary extensions skipped, lockfile included) |
| `src/envs.mjs` | Write `apps/web/.env`, `apps/web/.dev.vars`, `apps/native/.env`; generate `BETTER_AUTH_SECRET`; schema-valid `STORAGE_*` placeholders |
| `src/db.mjs` | Database step: Neon Launchpad (`npx -y neondb`, no login, claimable 72 h), paste-your-own URL, or skip |
| `src/secrets.mjs` | Resolve Cloudflare/storage creds from 1Password (`op item get <item>`), then `gh secret set` for all 8 workflow secrets |

### Wizard flow

1. **Name** — default derived from the git remote (repo name) or folder name;
   validated `^[a-z][a-z0-9-]*$`. Replaces every occurrence of
   `template-cloudflare`, which atomically renames the Worker
   (`<name>-web`), preview workers (`<name>-web-pr-N`), package scope
   (`@<name>/*`), root package, turbo filters, lockfile and docs.
2. **Env files** — created from scratch (not copies of the examples) with the
   generated auth secret and a shared `DATABASE_URL`. Existing files are never
   overwritten without confirmation.
3. **Database** — select: `neon` (instant, anonymous, prints claim URL),
   `manual` (paste URL), `skip` (keep placeholder). The resulting URL is written
   to both `.env` and `.dev.vars`.
4. **GitHub secrets** — only offered when `gh` is installed, authenticated and the
   repo has a GitHub remote. Cloudflare values come from a 1Password item
   (default name `Cloudflare`, configurable) whose field labels match the secret
   names; anything `op` can't provide falls back to a masked prompt or is skipped.
   `DATABASE_URL`/`BETTER_AUTH_SECRET` reuse the values from steps 2–3.

### Non-interactive flags

`--name <kebab>`, `--yes` (accept defaults / skip optional steps), `--neon`
(opt into DB creation with `--yes`), `--db-url <url>`, `--skip-db`,
`--skip-secrets`, `--op-item <name>`. Used by CI smoke tests and power users.

### Error handling

- Refuses to run outside a git repo / repo root.
- Rename is idempotent: if the marker string is absent, the step reports
  "already renamed" and continues.
- `neondb`, `op` and `gh` are all optional: each failure degrades to
  placeholder/skip with a clear warning, never aborts the wizard.

### Testing

Smoke test on a temp copy of the repo:
`node …/index.mjs --name acme-app --yes --skip-db --skip-secrets` then assert no
`template-cloudflare` occurrences remain in tracked text files, env files exist,
and the lockfile stays installable (`pnpm install --lockfile-only`).

### 1Password convention (documented in README)

One item (e.g. vault `Private`, item `Cloudflare`) with fields labeled exactly:
`CF_API_TOKEN`, `ACCOUNT_ID`, `STORAGE_BUCKET`, `STORAGE_ENDPOINT`,
`STORAGE_ACCESS_KEY_ID`, `STORAGE_SECRET_ACCESS_KEY`. Set it up once; every new
project reads it via `op` (biometric unlock), no copy-paste.
