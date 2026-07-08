#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { basename } from "node:path";
import { parseArgs } from "node:util";

import * as p from "@clack/prompts";

import { createNeonDatabase } from "./db.mjs";
import { DB_PLACEHOLDER, generateAuthSecret, writeEnvFiles } from "./envs.mjs";
import { renameProject } from "./rename.mjs";
import {
  githubRepoReady,
  readOnePasswordItem,
  setGithubSecrets,
  WORKFLOW_SECRETS,
} from "./secrets.mjs";

const NAME_PATTERN = /^[a-z][a-z0-9-]*$/;

function bail(message) {
  p.cancel(message);
  process.exit(1);
}

function exitOnCancel(value) {
  if (p.isCancel(value)) bail("Setup cancelled.");
  return value;
}

function getRepoRoot() {
  try {
    return execFileSync("git", ["rev-parse", "--show-toplevel"], {
      encoding: "utf8",
    }).trim();
  } catch {
    return null;
  }
}

function defaultProjectName(repoRoot) {
  try {
    const remote = execFileSync("git", ["remote", "get-url", "origin"], {
      cwd: repoRoot,
      encoding: "utf8",
    }).trim();
    const repo = remote.split("/").pop()?.replace(/\.git$/, "");
    if (repo) return repo.toLowerCase();
  } catch {
    // no remote yet — fall through to folder name
  }
  return basename(repoRoot).toLowerCase();
}

const { values: flags } = parseArgs({
  options: {
    name: { type: "string" },
    yes: { type: "boolean", default: false },
    neon: { type: "boolean", default: false },
    "db-url": { type: "string" },
    "skip-db": { type: "boolean", default: false },
    "skip-secrets": { type: "boolean", default: false },
    "op-item": { type: "string" },
    "force-env": { type: "boolean", default: false },
  },
});

const repoRoot = getRepoRoot();
if (!repoRoot || !existsSync(`${repoRoot}/pnpm-workspace.yaml`)) {
  bail("Run this inside a clone of the template (git repo with pnpm-workspace.yaml).");
}

const rootPkg = JSON.parse(readFileSync(`${repoRoot}/package.json`, "utf8"));
const currentName = rootPkg.name;

p.intro("project-setup — template-cloudflare");

// ---- 1. Project name & global rename -------------------------------------

let name = flags.name;
if (!name) {
  name = flags.yes
    ? defaultProjectName(repoRoot)
    : exitOnCancel(
        await p.text({
          message: "Project name (kebab-case — also names the Cloudflare Worker)",
          initialValue: defaultProjectName(repoRoot),
          validate: (value) =>
            NAME_PATTERN.test(value)
              ? undefined
              : "Use kebab-case: lowercase letters, digits and dashes",
        }),
      );
}
if (!NAME_PATTERN.test(name)) bail(`Invalid project name "${name}" (kebab-case required).`);

if (name === currentName) {
  p.log.info(`Project is already named "${name}" — skipping rename.`);
} else {
  const { changedFiles, occurrences } = renameProject(repoRoot, name, currentName);
  p.log.success(
    `Renamed "${currentName}" → "${name}" (${occurrences} occurrences in ${changedFiles} files, lockfile included).`,
  );
  p.log.info(`Cloudflare Worker will deploy as "${name}-web" — nothing gets overwritten.`);
}

// ---- 2. Database -----------------------------------------------------------

let databaseUrl = flags["db-url"] ?? DB_PLACEHOLDER;
let databaseUrlDirect;
let claimUrl;

let dbChoice = "skip";
if (flags["db-url"]) dbChoice = "manual";
else if (flags["skip-db"]) dbChoice = "skip";
else if (flags.neon) dbChoice = "neon";
else if (!flags.yes) {
  dbChoice = exitOnCancel(
    await p.select({
      message: "Dev database",
      options: [
        {
          value: "neon",
          label: "Create instant Neon Postgres (no login, claim within 72h)",
        },
        { value: "manual", label: "Paste my own DATABASE_URL" },
        { value: "skip", label: "Skip — keep placeholder" },
      ],
    }),
  );
}

if (dbChoice === "neon") {
  const s = p.spinner();
  s.start("Creating Neon database via Launchpad (neon-new SDK)…");
  try {
    const db = await createNeonDatabase(`${name}-setup`);
    databaseUrl = db.databaseUrl;
    databaseUrlDirect = db.databaseUrlDirect;
    claimUrl = db.claimUrl;
    s.stop("Neon database created.");
    if (claimUrl) {
      const expires = db.claimExpiresAt
        ? ` (expires ${new Date(db.claimExpiresAt).toLocaleString()})`
        : " (expires in 72h)";
      p.note(`${claimUrl}${expires}`, "Claim your database");
    }
  } catch (error) {
    s.stop("Neon creation failed — keeping placeholder.");
    const firstLine = String(error.message ?? error).split("\n")[0];
    p.log.warn(
      `${firstLine}\nThe Launchpad (neon.new) may be temporarily down — retry later with: npx neon-new --env apps/web/.env`,
    );
  }
} else if (dbChoice === "manual" && !flags["db-url"]) {
  databaseUrl = exitOnCancel(
    await p.text({
      message: "DATABASE_URL",
      placeholder: DB_PLACEHOLDER,
      validate: (value) =>
        value.startsWith("postgres") ? undefined : "Expected a postgres:// URL",
    }),
  );
}

// ---- 3. Env files ----------------------------------------------------------

const authSecret = generateAuthSecret();
const envTargets = ["apps/web/.env", "apps/web/.dev.vars", "apps/native/.env"];
const existing = envTargets.filter((f) => existsSync(`${repoRoot}/${f}`));

let force = flags["force-env"];
if (existing.length > 0 && !force && !flags.yes) {
  force = exitOnCancel(
    await p.confirm({
      message: `Overwrite existing ${existing.join(", ")}?`,
      initialValue: false,
    }),
  );
}

const written = writeEnvFiles(repoRoot, {
  name,
  databaseUrl,
  databaseUrlDirect,
  authSecret,
  force,
});
p.log.success(
  written.length > 0
    ? `Env files written: ${written.join(", ")} (BETTER_AUTH_SECRET generated).`
    : "Env files already present — left untouched.",
);

// ---- 4. GitHub Actions secrets ----------------------------------------------

let secretsSummary = "skipped";
const wantSecrets = !flags["skip-secrets"] && (!flags.yes || flags["op-item"]);

if (wantSecrets && !githubRepoReady(repoRoot)) {
  p.log.warn("gh CLI not ready (install + `gh auth login`) or no GitHub remote — skipping secrets.");
} else if (wantSecrets) {
  const proceed =
    flags.yes ||
    exitOnCancel(
      await p.confirm({
        message: "Set GitHub Actions secrets now (Cloudflare creds via 1Password)?",
        initialValue: true,
      }),
    );

  if (proceed) {
    const opItem =
      flags["op-item"] ??
      (flags.yes
        ? "Cloudflare"
        : exitOnCancel(
            await p.text({
              message: "1Password item with Cloudflare fields (CF_API_TOKEN, ACCOUNT_ID, STORAGE_*)",
              initialValue: "Cloudflare",
            }),
          ));

    const fromOp = readOnePasswordItem(opItem);
    if (Object.keys(fromOp).length > 0) {
      p.log.success(`1Password: found ${Object.keys(fromOp).join(", ")}.`);
    } else {
      p.log.warn(`1Password item "${opItem}" not found or op CLI unavailable.`);
    }

    const values = {
      DATABASE_URL: databaseUrl,
      BETTER_AUTH_SECRET: authSecret,
      STORAGE_BUCKET: `${name}-storage`,
      STORAGE_ENDPOINT: "https://placeholder.r2.cloudflarestorage.com",
      STORAGE_ACCESS_KEY_ID: "placeholder",
      STORAGE_SECRET_ACCESS_KEY: "placeholder",
      ...fromOp,
    };

    // Cloudflare creds have no useful placeholder — ask if 1Password didn't have them.
    for (const key of ["CF_API_TOKEN", "ACCOUNT_ID"]) {
      if (!values[key] && !flags.yes) {
        const input = exitOnCancel(
          await p.password({
            message: `${key} (leave empty to skip)`,
          }),
        );
        if (input) values[key] = input;
      }
    }

    const { set, failed } = setGithubSecrets(repoRoot, values);
    const missing = WORKFLOW_SECRETS.filter((secret) => !set.includes(secret));
    secretsSummary = `set: ${set.join(", ") || "none"}`;
    if (set.length > 0) p.log.success(`GitHub secrets set: ${set.join(", ")}`);
    if (failed.length > 0) p.log.error(`Failed to set: ${failed.join(", ")}`);
    if (missing.length > 0) {
      p.log.warn(`Still missing (add with \`gh secret set <NAME>\`): ${missing.join(", ")}`);
    }
  }
}

// ---- Summary ----------------------------------------------------------------

p.note(
  [
    `Project:   ${name}  (Worker: ${name}-web)`,
    `Database:  ${databaseUrl === DB_PLACEHOLDER ? "placeholder — edit apps/web/.env" : "configured"}`,
    claimUrl ? `Claim DB:  ${claimUrl}` : null,
    `Secrets:   ${secretsSummary}`,
    "",
    "Next steps:",
    "  pnpm install   # refresh lockfile after the rename",
    "  pnpm db:push   # create the schema (if DB configured)",
    "  pnpm dev:web   # http://localhost:3001",
    "  git add -A && git commit && git push   # first deploy",
  ]
    .filter(Boolean)
    .join("\n"),
  "Setup complete",
);

p.outro("Happy shipping! ✨");
