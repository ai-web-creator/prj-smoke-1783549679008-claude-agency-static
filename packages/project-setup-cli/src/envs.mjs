import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";

export const DB_PLACEHOLDER =
  "postgresql://user:password@host/db?sslmode=require";

export function generateAuthSecret() {
  return randomBytes(32).toString("base64");
}

/**
 * Write the three local env files. Values must already be resolved by the
 * caller; existing files are skipped unless `force` (the wizard confirms
 * before passing force=true).
 *
 * Returns the list of files written (repo-relative).
 */
export function writeEnvFiles(repoRoot, { name, databaseUrl, databaseUrlDirect, authSecret, force = false }) {
  const storagePlaceholders = [
    `STORAGE_BUCKET="${name}-storage"`,
    `STORAGE_REGION="auto"`,
    `STORAGE_ENDPOINT="https://placeholder.r2.cloudflarestorage.com"`,
    `STORAGE_ACCESS_KEY_ID="placeholder"`,
    `STORAGE_SECRET_ACCESS_KEY="placeholder"`,
  ].join("\n");

  const files = {
    "apps/web/.env": [
      "# Read by the Drizzle CLI (`pnpm db:*`), NOT by the Worker.",
      `DATABASE_URL="${databaseUrl}"`,
      databaseUrlDirect ? `DATABASE_URL_DIRECT="${databaseUrlDirect}"` : null,
    ]
      .filter(Boolean)
      .join("\n"),

    "apps/web/.dev.vars": [
      "# Local-only secret bindings for the Worker runtime (`vite dev`). Never commit.",
      `DATABASE_URL="${databaseUrl}"`,
      `BETTER_AUTH_SECRET="${authSecret}"`,
      "",
      "# R2 / S3 storage — replace the placeholders when you wire up storage.",
      storagePlaceholders,
    ].join("\n"),

    "apps/native/.env": [
      "# Expo app. Only EXPO_PUBLIC_* vars reach the bundle.",
      `EXPO_PUBLIC_SERVER_URL="http://localhost:3001"`,
    ].join("\n"),
  };

  const written = [];
  for (const [relPath, content] of Object.entries(files)) {
    const path = `${repoRoot}/${relPath}`;
    if (existsSync(path) && !force) continue;
    writeFileSync(path, `${content}\n`);
    written.push(relPath);
  }
  return written;
}
