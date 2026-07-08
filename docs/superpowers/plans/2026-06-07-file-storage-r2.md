# File Storage (R2 via files-sdk) + Upload UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add R2-backed file storage to the backend behind a swappable façade, a protected `files` oRPC API (upload/list/download-url/delete), and a `/files` page using the reui "Table Upload" pattern wired to that API.

**Architecture:** A new `@template-cloudflare/storage` package is the only code that imports `files-sdk`; it exposes `createStorage()` returning a configured `Files` (S3/HTTP adapter pointed at R2), so swapping providers later is a one-file change. Metadata lives in a Postgres `file` table (Drizzle). The web app adds a protected route rendering a `FileUploadTable` component (adapted from reui `c-file-upload-6`) that calls the oRPC `files` router.

**Tech Stack:** files-sdk + `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`, oRPC (`@orpc/server`), Drizzle + Neon Postgres, TanStack Start/Router/Query, `@template-cloudflare/ui` (`useFileUpload` hook + table/button/badge/alert), Vitest, i18n (`@template-cloudflare/intl`).

**Spec:** `docs/superpowers/specs/2026-06-07-file-storage-r2-design.md`

**Conventions:**
- oRPC procedures follow `packages/api/src/routers/todo.ts` (per-handler `createDb()`); the new router also uses `createStorage()` and `protectedProcedure`.
- App-internal imports use `@/` alias; UI library via subpaths (`@template-cloudflare/ui/components/*`, `@template-cloudflare/ui/hooks/use-file-upload`).
- New user-visible strings use i18n `t()` with keys added to BOTH `apps/web/src/locales/en.ts` and `de.ts` (`de` is typed `Record<keyof typeof en, string>`, so parity is enforced by `tsc`).
- Do NOT stage/commit/modify `apps/web/.env`-style secrets beyond the documented placeholders, and NEVER touch `pnpm-workspace.yaml` (it has a pre-existing user modification — leave it unstaged).
- Commit messages use Conventional Commits and end with:
  ```

  Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>
  ```
- Work on a branch (not `main`). Before Task 1:
  ```bash
  git checkout -b feat/file-storage-r2
  ```

---

## File Structure

```
packages/storage/                       # NEW package @template-cloudflare/storage
├── package.json
├── tsconfig.json
├── vitest.config.ts
└── src/
    ├── config.ts                       # MAX_FILE_SIZE, ALLOWED_MIME_TYPES, validateUpload()
    ├── keys.ts                         # sanitizeFileName(), buildObjectKey()
    ├── keys.test.ts                    # vitest unit tests (pure: keys + validateUpload)
    └── index.ts                        # createStorage() façade + re-exports

packages/env/src/server.ts              # + STORAGE_* env vars (modify)
apps/web/.env                           # + STORAGE_* placeholders (modify; secrets — see Task 4)

packages/db/src/schema/files.ts         # NEW `file` table
packages/db/src/schema/index.ts         # export ./files (modify)
packages/db/src/migrations/*            # generated (db:generate)

packages/api/package.json               # + @template-cloudflare/storage dep (modify)
packages/api/src/routers/files.ts       # NEW files router
packages/api/src/routers/index.ts       # register files (modify)

apps/web/src/components/file-upload-table.tsx  # NEW Table Upload UI wired to oRPC
apps/web/src/routes/_auth/files.tsx            # NEW protected page
apps/web/src/components/header.tsx             # + nav link /files (modify)
apps/web/src/locales/en.ts                     # + NAV_FILES, FILES_* (modify)
apps/web/src/locales/de.ts                     # + NAV_FILES, FILES_* (modify)
```

---

## Task 1: Scaffold `@template-cloudflare/storage` package

**Files:**
- Create: `packages/storage/package.json`
- Create: `packages/storage/tsconfig.json`
- Create: `packages/storage/vitest.config.ts`

- [ ] **Step 1: Create the package manifest**

Create `packages/storage/package.json`:

```json
{
  "name": "@template-cloudflare/storage",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "exports": {
    ".": "./src/index.ts",
    "./config": "./src/config.ts",
    "./keys": "./src/keys.ts"
  },
  "scripts": {
    "check-types": "tsc --noEmit",
    "test": "vitest run"
  },
  "dependencies": {
    "@template-cloudflare/env": "workspace:*"
  },
  "devDependencies": {
    "@template-cloudflare/config": "workspace:*",
    "typescript": "catalog:",
    "vitest": "3.2.6"
  }
}
```

(Runtime deps `files-sdk` + AWS SDK are added in Step 4 so pnpm records exact resolved versions.)

- [ ] **Step 2: Create the tsconfig**

Create `packages/storage/tsconfig.json`:

```json
{
  "extends": "@template-cloudflare/config/tsconfig.base.json",
  "compilerOptions": {
    "moduleResolution": "bundler",
    "noEmit": true
  },
  "include": ["src/**/*.ts"]
}
```

- [ ] **Step 3: Create the vitest config**

Create `packages/storage/vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
```

- [ ] **Step 4: Install dependencies**

Run:
```bash
pnpm --filter @template-cloudflare/storage add files-sdk@1.8.0 @aws-sdk/client-s3 @aws-sdk/s3-request-presigner
pnpm install
```
Expected: pnpm adds `files-sdk` (1.8.0), `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner` to `packages/storage/package.json` dependencies and links the package. If `minimumReleaseAge` blocks a just-published AWS SDK patch, install the latest version that is allowed and record it (report which). Do NOT modify `pnpm-workspace.yaml`.

- [ ] **Step 5: Commit**

```bash
git add packages/storage/package.json packages/storage/tsconfig.json packages/storage/vitest.config.ts pnpm-lock.yaml
git commit -m "feat(storage): scaffold storage package"
```

---

## Task 2: Storage config + key helpers (TDD)

**Files:**
- Create: `packages/storage/src/config.ts`
- Create: `packages/storage/src/keys.ts`
- Create: `packages/storage/src/keys.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `packages/storage/src/keys.test.ts`:

```ts
import { describe, expect, it } from "vitest";

import { validateUpload } from "./config";
import { buildObjectKey, sanitizeFileName } from "./keys";

describe("sanitizeFileName", () => {
  it("keeps a safe name and extension", () => {
    expect(sanitizeFileName("report.pdf")).toBe("report.pdf");
  });

  it("strips path separators and unsafe characters", () => {
    expect(sanitizeFileName("../../etc/pa ss wd.txt")).toBe("pa-ss-wd.txt");
  });

  it("lowercases and collapses spaces to single hyphens", () => {
    expect(sanitizeFileName("My  Cool   File.PNG")).toBe("my-cool-file.png");
  });

  it("falls back to 'file' when the name is empty after sanitizing", () => {
    expect(sanitizeFileName("///")).toBe("file");
  });
});

describe("buildObjectKey", () => {
  it("namespaces by owner and includes the sanitized name", () => {
    const key = buildObjectKey("user_123", "Photo Final.JPG");
    expect(key.startsWith("user_123/")).toBe(true);
    expect(key.endsWith("-photo-final.jpg")).toBe(true);
  });

  it("produces unique keys for the same input", () => {
    const a = buildObjectKey("u", "a.txt");
    const b = buildObjectKey("u", "a.txt");
    expect(a).not.toBe(b);
  });
});

describe("validateUpload", () => {
  it("accepts an allowed type within the size limit", () => {
    expect(validateUpload({ size: 1000, mimeType: "image/png" })).toEqual({
      ok: true,
    });
  });

  it("rejects files over the size limit", () => {
    expect(
      validateUpload({ size: 50 * 1024 * 1024, mimeType: "image/png" }),
    ).toEqual({ ok: false, reason: "TOO_LARGE" });
  });

  it("rejects disallowed mime types", () => {
    expect(
      validateUpload({ size: 1000, mimeType: "application/x-msdownload" }),
    ).toEqual({ ok: false, reason: "TYPE_NOT_ALLOWED" });
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm --filter @template-cloudflare/storage test`
Expected: FAIL — cannot resolve `./config` / `./keys` (modules not created yet).

- [ ] **Step 3: Implement config.ts**

Create `packages/storage/src/config.ts`:

```ts
export const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

// Permissive starter allowlist. Widen here as needed.
export const ALLOWED_MIME_TYPES: readonly string[] = [
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "image/svg+xml",
  "application/pdf",
  "text/plain",
  "text/csv",
  "application/json",
  "application/zip",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
];

export type UploadValidation =
  | { ok: true }
  | { ok: false; reason: "TOO_LARGE" | "TYPE_NOT_ALLOWED" };

export function validateUpload(input: {
  size: number;
  mimeType: string;
}): UploadValidation {
  if (input.size > MAX_FILE_SIZE) {
    return { ok: false, reason: "TOO_LARGE" };
  }
  if (!ALLOWED_MIME_TYPES.includes(input.mimeType)) {
    return { ok: false, reason: "TYPE_NOT_ALLOWED" };
  }
  return { ok: true };
}
```

- [ ] **Step 4: Implement keys.ts**

Create `packages/storage/src/keys.ts`:

```ts
/**
 * Make a filename safe for use as an object-key segment: drop any path, lowercase,
 * replace runs of unsafe characters/whitespace with a single hyphen, and preserve
 * a single extension. Falls back to "file" if nothing usable remains.
 */
export function sanitizeFileName(name: string): string {
  const base = name.split(/[/\\]/).pop() ?? "";
  const dot = base.lastIndexOf(".");
  const rawName = dot > 0 ? base.slice(0, dot) : base;
  const rawExt = dot > 0 ? base.slice(dot + 1) : "";

  const clean = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");

  const cleanName = clean(rawName) || "file";
  const cleanExt = clean(rawExt);

  return cleanExt ? `${cleanName}.${cleanExt}` : cleanName;
}

/**
 * Build a collision-safe, owner-namespaced object key:
 * `<ownerId>/<uuid>-<sanitized-name>`.
 */
export function buildObjectKey(ownerId: string, name: string): string {
  return `${ownerId}/${crypto.randomUUID()}-${sanitizeFileName(name)}`;
}
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `pnpm --filter @template-cloudflare/storage test`
Expected: PASS (all tests green).

- [ ] **Step 6: Commit**

```bash
git add packages/storage/src/config.ts packages/storage/src/keys.ts packages/storage/src/keys.test.ts
git commit -m "feat(storage): add config, key helpers, and tests"
```

---

## Task 3: Storage façade (`createStorage`)

**Files:**
- Create: `packages/storage/src/index.ts`

- [ ] **Step 1: Implement the façade**

Create `packages/storage/src/index.ts`:

```ts
import { env } from "@template-cloudflare/env/server";
import { Files } from "files-sdk";
import { s3 } from "files-sdk/s3";

/**
 * Per-request storage factory (mirrors createDb()/createAuth()).
 *
 * Uses the S3/HTTP adapter pointed at Cloudflare R2 so behaviour is identical in
 * Node (dev) and Workers (prod). This is the ONLY place that knows about files-sdk
 * and the adapter — to switch to R2 binding mode or another provider later, change
 * only this function; consumers depend solely on the returned `Files` API.
 */
export function createStorage() {
  return new Files({
    adapter: s3({
      bucket: env.STORAGE_BUCKET,
      region: env.STORAGE_REGION,
      endpoint: env.STORAGE_ENDPOINT,
      forcePathStyle: true,
      credentials: {
        accessKeyId: env.STORAGE_ACCESS_KEY_ID,
        secretAccessKey: env.STORAGE_SECRET_ACCESS_KEY,
      },
      publicBaseUrl: env.STORAGE_PUBLIC_BASE_URL,
    }),
  });
}

export type { StoredFile } from "files-sdk";
export { FilesError } from "files-sdk";
export { MAX_FILE_SIZE, ALLOWED_MIME_TYPES, validateUpload } from "./config";
export { buildObjectKey, sanitizeFileName } from "./keys";
```

- [ ] **Step 2: Verify it type-checks**

This task depends on the `STORAGE_*` env vars (Task 4). Run check-types AFTER Task 4. For now, just confirm the file has no syntax errors by running:

Run: `pnpm --filter @template-cloudflare/storage test`
Expected: PASS (the pure tests still pass; `index.ts` isn't imported by them).

- [ ] **Step 3: Commit**

```bash
git add packages/storage/src/index.ts
git commit -m "feat(storage): add createStorage facade (S3/HTTP against R2)"
```

---

## Task 4: Storage env vars

**Files:**
- Modify: `packages/env/src/server.ts`
- Modify: `apps/web/.env`

- [ ] **Step 1: Add STORAGE_* to the env schema**

In `packages/env/src/server.ts`, add the storage vars inside the `server: { ... }` object (after `CORS_ORIGIN`):

```ts
    CORS_ORIGIN: z.string().optional(),
    STORAGE_BUCKET: z.string().min(1),
    STORAGE_REGION: z.string().default("auto"),
    STORAGE_ENDPOINT: z.url(),
    STORAGE_ACCESS_KEY_ID: z.string().min(1),
    STORAGE_SECRET_ACCESS_KEY: z.string().min(1),
    STORAGE_PUBLIC_BASE_URL: z.url().optional(),
```

- [ ] **Step 2: Add placeholders to the dev .env so the app still boots**

Append to `apps/web/.env` (these are placeholders — env validation runs at boot and requires them; real R2 credentials are only needed for the manual smoke test in Task 9):

```
STORAGE_BUCKET=template-cloudflare-dev
STORAGE_REGION=auto
STORAGE_ENDPOINT=https://example.r2.cloudflarestorage.com
STORAGE_ACCESS_KEY_ID=placeholder
STORAGE_SECRET_ACCESS_KEY=placeholder
```

(Production: set these with `wrangler secret put STORAGE_BUCKET` etc. No `wrangler.jsonc` change — S3/HTTP mode needs no R2 binding and `nodejs_compat` is already enabled.)

- [ ] **Step 3: Verify storage package type-checks now**

Run: `pnpm --filter @template-cloudflare/storage check-types`
Expected: PASS (clean). `createStorage()` now resolves all `env.STORAGE_*` fields. If `files-sdk/s3`'s `s3(...)` options reject `forcePathStyle` or `publicBaseUrl` (type mismatch), open `node_modules/files-sdk/dist/s3/index.d.ts`, confirm the real option names, and adjust the call minimally to match; report any change.

- [ ] **Step 4: Commit**

```bash
git add packages/env/src/server.ts apps/web/.env
git commit -m "feat(env): add STORAGE_* configuration for file storage"
```

---

## Task 5: Database `file` table

**Files:**
- Create: `packages/db/src/schema/files.ts`
- Modify: `packages/db/src/schema/index.ts`
- Create: migration under `packages/db/src/migrations/` (generated)

- [ ] **Step 1: Create the schema**

Create `packages/db/src/schema/files.ts`:

```ts
import { integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { user } from "./auth";

export const file = pgTable("file", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: text("owner_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  key: text("key").notNull().unique(),
  name: text("name").notNull(),
  size: integer("size").notNull(),
  mimeType: text("mime_type").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
```

(`user` is exported from `packages/db/src/schema/auth.ts`; its `id` column is `text`, so `ownerId` is `text`.)

- [ ] **Step 2: Export it**

In `packages/db/src/schema/index.ts`, add the export (keep the existing lines):

```ts
export * from "./auth";
export * from "./todo";
export * from "./files";
export {};
```

- [ ] **Step 3: Generate the migration**

Run:
```bash
pnpm --filter @template-cloudflare/db db:generate
```
Expected: a new SQL migration file is created under `packages/db/src/migrations/` adding the `file` table with the FK to `user`. (This reads `apps/web/.env` for `DATABASE_URL` via `drizzle.config.ts`; generation does not need a live DB connection.)

- [ ] **Step 4: Apply the migration to the dev database**

Run:
```bash
pnpm --filter @template-cloudflare/db db:push
```
Expected: the `file` table is created in the Neon dev database. If no reachable `DATABASE_URL` is configured in this environment, SKIP this step and note it — the migration file from Step 3 is still committed and can be applied later. (Do not block on DB connectivity.)

- [ ] **Step 5: Type-check**

Run: `pnpm --filter @template-cloudflare/db check-types`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add packages/db/src/schema/files.ts packages/db/src/schema/index.ts packages/db/src/migrations
git commit -m "feat(db): add file metadata table"
```

---

## Task 6: `files` oRPC router

**Files:**
- Modify: `packages/api/package.json`
- Create: `packages/api/src/routers/files.ts`
- Modify: `packages/api/src/routers/index.ts`

- [ ] **Step 1: Add the storage dependency to the api package**

Run:
```bash
pnpm --filter @template-cloudflare/api add @template-cloudflare/storage@workspace:*
```
Expected: `@template-cloudflare/api/package.json` gains `"@template-cloudflare/storage": "workspace:*"`.

- [ ] **Step 2: Implement the router**

Create `packages/api/src/routers/files.ts`:

```ts
import { ORPCError } from "@orpc/server";
import { createDb } from "@template-cloudflare/db";
import { file } from "@template-cloudflare/db/schema/files";
import { buildObjectKey, createStorage, validateUpload } from "@template-cloudflare/storage";
import { and, desc, eq } from "drizzle-orm";
import z from "zod";

import { protectedProcedure } from "../index";

export const filesRouter = {
  list: protectedProcedure.handler(async ({ context }) => {
    const db = createDb();
    return await db
      .select()
      .from(file)
      .where(eq(file.ownerId, context.session.user.id))
      .orderBy(desc(file.createdAt));
  }),

  upload: protectedProcedure
    .input(z.object({ file: z.instanceof(File) }))
    .handler(async ({ context, input }) => {
      const validation = validateUpload({
        size: input.file.size,
        mimeType: input.file.type,
      });
      if (!validation.ok) {
        throw new ORPCError("BAD_REQUEST", { message: validation.reason });
      }

      const ownerId = context.session.user.id;
      const key = buildObjectKey(ownerId, input.file.name);

      const storage = createStorage();
      await storage.upload(key, input.file);

      const db = createDb();
      const [record] = await db
        .insert(file)
        .values({
          ownerId,
          key,
          name: input.file.name,
          size: input.file.size,
          mimeType: input.file.type,
        })
        .returning();

      return record;
    }),

  getDownloadUrl: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .handler(async ({ context, input }) => {
      const db = createDb();
      const [record] = await db
        .select()
        .from(file)
        .where(
          and(eq(file.id, input.id), eq(file.ownerId, context.session.user.id)),
        );
      if (!record) {
        throw new ORPCError("NOT_FOUND");
      }

      const storage = createStorage();
      const url = await storage.url(record.key, {
        expiresIn: 300,
        responseContentDisposition: "attachment",
      });
      return { url };
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .handler(async ({ context, input }) => {
      const db = createDb();
      const [record] = await db
        .select()
        .from(file)
        .where(
          and(eq(file.id, input.id), eq(file.ownerId, context.session.user.id)),
        );
      if (!record) {
        throw new ORPCError("NOT_FOUND");
      }

      const storage = createStorage();
      await storage.delete(record.key);
      await db.delete(file).where(eq(file.id, record.id));

      return { id: record.id };
    }),
};
```

Note: `protectedProcedure` guarantees `context.session.user` (the `requireAuth` middleware throws `UNAUTHORIZED` otherwise), so `context.session.user.id` is safe.

- [ ] **Step 3: Register the router**

In `packages/api/src/routers/index.ts`, import and add `files`:

```ts
import type { RouterClient } from "@orpc/server";

import { protectedProcedure, publicProcedure } from "../index";
import { filesRouter } from "./files";
import { todoRouter } from "./todo";

export const appRouter = {
  healthCheck: publicProcedure.handler(() => {
    return "OK";
  }),
  privateData: protectedProcedure.handler(({ context }) => {
    return {
      message: "This is private",
      user: context.session?.user,
    };
  }),
  todo: todoRouter,
  files: filesRouter,
};
export type AppRouter = typeof appRouter;
export type AppRouterClient = RouterClient<typeof appRouter>;
```

- [ ] **Step 4: Type-check**

Run: `pnpm --filter @template-cloudflare/api check-types` (if the api package has no `check-types` script, run `pnpm check-types` and confirm the api package passes).
Expected: PASS. If `storage.url(...)`'s option names differ (e.g. `responseContentDisposition`), open `node_modules/files-sdk/dist/index.d.ts`, confirm the real `url()` options, and adjust minimally; report any change. If `z.instanceof(File)` errors because `File` isn't in the api package's TS lib, confirm the api tsconfig includes DOM/Workers types (the base config includes `@cloudflare/workers-types`, which provides `File`); if not, use `import { z } from "zod"` with `z.instanceof(File)` and report.

- [ ] **Step 5: Commit**

```bash
git add packages/api/package.json packages/api/src/routers/files.ts packages/api/src/routers/index.ts pnpm-lock.yaml
git commit -m "feat(api): add files router (upload, list, download-url, delete)"
```

---

## Task 7: `FileUploadTable` component (Table Upload, wired to oRPC)

**Files:**
- Modify: `apps/web/package.json` (add storage dependency)
- Create: `apps/web/src/components/file-upload-table.tsx`
- Create: `apps/web/src/components/file-upload-config.ts`

- [ ] **Step 0: Add the storage package as a web dependency**

The component imports the pure constants from `@template-cloudflare/storage/config`, so the web app must declare the package.

Run:
```bash
pnpm --filter web add @template-cloudflare/storage@workspace:*
```
Expected: `apps/web/package.json` gains `"@template-cloudflare/storage": "workspace:*"`. (Only the pure `./config` subpath is imported by client code — no `files-sdk`/AWS/server code reaches the browser bundle.)

- [ ] **Step 1: Implement the component**

Create `apps/web/src/components/file-upload-table.tsx`. This adapts the reui "Table Upload" example: it uses the UI package's `useFileUpload` hook for the dropzone/file-picker, runs real uploads through `client.files.upload`, and renders both server-stored files (from `orpc.files.list`) and in-flight/local uploads in a table. lucide icons replace reui's `IconPlaceholder`; an uploading row shows a spinner (oRPC has no granular upload progress).

```tsx
import { useTranslation } from "@template-cloudflare/intl";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@template-cloudflare/ui/components/alert";
import { Badge } from "@template-cloudflare/ui/components/badge";
import { Button } from "@template-cloudflare/ui/components/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@template-cloudflare/ui/components/table";
import {
  formatBytes,
  useFileUpload,
  type FileWithPreview,
} from "@template-cloudflare/ui/hooks/use-file-upload";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CircleAlert,
  Download,
  FileText,
  Loader2,
  RefreshCw,
  Trash2,
  Upload,
} from "lucide-react";
import { useState } from "react";

import { client, orpc } from "@/utils/orpc";

import { MAX_FILE_SIZE_BYTES, ALLOWED_ACCEPT } from "./file-upload-config";

type LocalUpload = {
  id: string;
  name: string;
  size: number;
  status: "uploading" | "error";
  error?: string;
  fileRef: File;
};

export default function FileUploadTable() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const filesQuery = useQuery(orpc.files.list.queryOptions());
  const [localUploads, setLocalUploads] = useState<LocalUpload[]>([]);

  const invalidateList = () =>
    queryClient.invalidateQueries({ queryKey: orpc.files.list.key() });

  const uploadOne = async (id: string, file: File) => {
    try {
      await client.files.upload({ file });
      setLocalUploads((prev) => prev.filter((u) => u.id !== id));
      await invalidateList();
    } catch {
      setLocalUploads((prev) =>
        prev.map((u) =>
          u.id === id
            ? { ...u, status: "error", error: t("FILES_ERROR_GENERIC") }
            : u,
        ),
      );
    }
  };

  const onFilesAdded = (added: FileWithPreview[]) => {
    for (const item of added) {
      if (!(item.file instanceof File)) continue;
      const file = item.file;
      const id = item.id;
      setLocalUploads((prev) => [
        ...prev,
        { id, name: file.name, size: file.size, status: "uploading", fileRef: file },
      ]);
      void uploadOne(id, file);
    }
  };

  const [{ isDragging, errors }, actions] = useFileUpload({
    multiple: true,
    maxSize: MAX_FILE_SIZE_BYTES,
    accept: ALLOWED_ACCEPT,
    onFilesAdded,
  });

  const retry = (u: LocalUpload) => {
    setLocalUploads((prev) =>
      prev.map((x) =>
        x.id === u.id ? { ...x, status: "uploading", error: undefined } : x,
      ),
    );
    void uploadOne(u.id, u.fileRef);
  };

  const downloadMutation = useMutation({
    mutationFn: (id: string) => client.files.getDownloadUrl({ id }),
    onSuccess: ({ url }) => {
      window.open(url, "_blank", "noopener,noreferrer");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => client.files.delete({ id }),
    onSuccess: () => invalidateList(),
  });

  const serverFiles = filesQuery.data ?? [];
  const hasRows = serverFiles.length > 0 || localUploads.length > 0;

  return (
    <div className="w-full space-y-4">
      <div
        className={`relative rounded-lg border border-dashed p-6 text-center transition-colors ${
          isDragging
            ? "border-primary bg-primary/5"
            : "border-muted-foreground/25 hover:border-muted-foreground/50"
        }`}
        onDragEnter={actions.handleDragEnter}
        onDragLeave={actions.handleDragLeave}
        onDragOver={actions.handleDragOver}
        onDrop={actions.handleDrop}
      >
        <input {...actions.getInputProps()} className="sr-only" />
        <div className="flex flex-col items-center gap-4">
          <div className="bg-muted flex h-12 w-12 items-center justify-center rounded-full">
            <Upload className="text-muted-foreground h-5 w-5" />
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium">
              {t("FILES_DROPZONE_HINT")}{" "}
              <button
                type="button"
                onClick={actions.openFileDialog}
                className="text-primary cursor-pointer underline-offset-4 hover:underline"
              >
                {t("FILES_BROWSE")}
              </button>
            </p>
            <p className="text-muted-foreground text-xs">
              {t("FILES_DROPZONE_LIMITS", { size: formatBytes(MAX_FILE_SIZE_BYTES) })}
            </p>
          </div>
        </div>
      </div>

      {hasRows && (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow className="text-xs">
                <TableHead className="h-9 ps-4">{t("FILES_COL_NAME")}</TableHead>
                <TableHead className="h-9">{t("FILES_COL_SIZE")}</TableHead>
                <TableHead className="h-9 w-[120px] ps-4">
                  {t("FILES_COL_ACTIONS")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {localUploads.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="py-2 ps-4">
                    <div className="flex items-center gap-2">
                      {u.status === "uploading" ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <FileText className="size-4" />
                      )}
                      <span className="truncate text-sm font-medium">{u.name}</span>
                      {u.status === "error" && (
                        <Badge variant="destructive">
                          {t("FILES_STATUS_ERROR")}
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground py-2 text-sm">
                    {formatBytes(u.size)}
                  </TableCell>
                  <TableCell className="py-2">
                    {u.status === "error" && (
                      <Button
                        onClick={() => retry(u)}
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        aria-label={t("FILES_ACTION_RETRY")}
                      >
                        <RefreshCw className="size-3.5" />
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}

              {serverFiles.map((f) => (
                <TableRow key={f.id}>
                  <TableCell className="py-2 ps-4">
                    <div className="flex items-center gap-2">
                      <FileText className="size-4" />
                      <span className="truncate text-sm font-medium">{f.name}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground py-2 text-sm">
                    {formatBytes(f.size)}
                  </TableCell>
                  <TableCell className="py-2">
                    <div className="flex items-center gap-1">
                      <Button
                        onClick={() => downloadMutation.mutate(f.id)}
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        aria-label={t("FILES_ACTION_DOWNLOAD")}
                      >
                        <Download className="size-3.5" />
                      </Button>
                      <Button
                        onClick={() => deleteMutation.mutate(f.id)}
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        aria-label={t("FILES_ACTION_DELETE")}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {!hasRows && !filesQuery.isLoading && (
        <p className="text-muted-foreground py-4 text-center text-sm">
          {t("FILES_EMPTY")}
        </p>
      )}

      {errors.length > 0 && (
        <Alert variant="destructive">
          <CircleAlert />
          <AlertTitle>{t("FILES_UPLOAD_ERROR_TITLE")}</AlertTitle>
          <AlertDescription>
            {errors.map((error) => (
              <p key={error}>{error}</p>
            ))}
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Create the shared frontend config constants**

The component imports limits from a small local module so the client mirrors the backend. Create `apps/web/src/components/file-upload-config.ts`:

```ts
import { ALLOWED_MIME_TYPES, MAX_FILE_SIZE } from "@template-cloudflare/storage/config";

export const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE;
export const ALLOWED_ACCEPT = ALLOWED_MIME_TYPES.join(",");
```

(Importing from `@template-cloudflare/storage/config` is safe for the client: `config.ts` is pure constants with NO `files-sdk`/env/AWS imports, so nothing server-only is pulled into the browser bundle.)

- [ ] **Step 3: Type-check and adapt UI variants if needed**

Run: `pnpm --filter web check-types`
Expected: PASS. Likely adaptation points — fix minimally against the real component APIs and report any change:
- `Badge` `variant="destructive"`: open `packages/ui/src/components/badge.tsx` and confirm a destructive-style variant exists; if the variant name differs, use the closest available (e.g. `"destructive"` or `"secondary"`).
- `Alert` `variant="destructive"` and the `AlertTitle`/`AlertDescription` exports: confirm in `packages/ui/src/components/alert.tsx`.
- `orpc.files.list.key()`: confirm the `@orpc/tanstack-query` util exposes `.key()` for invalidation; if it's named differently (e.g. `.queryKey()`), use that. As a fallback, invalidate via `queryClient.invalidateQueries(orpc.files.list.queryOptions())`'s `queryKey`.
- `client.files.upload({ file })`: confirm `client` is exported from `@/utils/orpc` (it is) and that calling it with a `File` compiles.

- [ ] **Step 4: Commit**

```bash
git add apps/web/package.json apps/web/src/components/file-upload-table.tsx apps/web/src/components/file-upload-config.ts pnpm-lock.yaml
git commit -m "feat(web): add FileUploadTable wired to files API"
```

---

## Task 8: Files route, nav link, and i18n keys

**Files:**
- Create: `apps/web/src/routes/_auth/files.tsx`
- Modify: `apps/web/src/components/header.tsx`
- Modify: `apps/web/src/locales/en.ts`
- Modify: `apps/web/src/locales/de.ts`

- [ ] **Step 1: Add the English keys**

In `apps/web/src/locales/en.ts`, add these entries (place them logically, e.g. a `NAV_FILES` next to the other `NAV_*` and a `// Files` block before the closing `} as const;`):

```ts
  NAV_FILES: "Files",

  // Files
  FILES_PAGE_TITLE: "Files",
  FILES_DROPZONE_HINT: "Drop files here or",
  FILES_BROWSE: "browse files",
  FILES_DROPZONE_LIMITS: "Maximum file size: {{size}}",
  FILES_COL_NAME: "Name",
  FILES_COL_SIZE: "Size",
  FILES_COL_ACTIONS: "Actions",
  FILES_STATUS_ERROR: "Error",
  FILES_ACTION_DOWNLOAD: "Download",
  FILES_ACTION_DELETE: "Delete",
  FILES_ACTION_RETRY: "Retry",
  FILES_EMPTY: "No files yet.",
  FILES_UPLOAD_ERROR_TITLE: "File upload error(s)",
  FILES_ERROR_GENERIC: "Upload failed. Please try again.",
```

- [ ] **Step 2: Add the German keys**

In `apps/web/src/locales/de.ts`, add the matching entries (same keys — `de` is `Record<keyof typeof en, string>`, so every key in `en` MUST exist here):

```ts
  NAV_FILES: "Dateien",

  // Files
  FILES_PAGE_TITLE: "Dateien",
  FILES_DROPZONE_HINT: "Dateien hier ablegen oder",
  FILES_BROWSE: "Dateien durchsuchen",
  FILES_DROPZONE_LIMITS: "Maximale Dateigröße: {{size}}",
  FILES_COL_NAME: "Name",
  FILES_COL_SIZE: "Größe",
  FILES_COL_ACTIONS: "Aktionen",
  FILES_STATUS_ERROR: "Fehler",
  FILES_ACTION_DOWNLOAD: "Herunterladen",
  FILES_ACTION_DELETE: "Löschen",
  FILES_ACTION_RETRY: "Erneut versuchen",
  FILES_EMPTY: "Noch keine Dateien.",
  FILES_UPLOAD_ERROR_TITLE: "Fehler beim Datei-Upload",
  FILES_ERROR_GENERIC: "Upload fehlgeschlagen. Bitte erneut versuchen.",
```

- [ ] **Step 3: Create the protected route**

Create `apps/web/src/routes/_auth/files.tsx`:

```tsx
import { useTranslation } from "@template-cloudflare/intl";
import { createFileRoute } from "@tanstack/react-router";

import FileUploadTable from "@/components/file-upload-table";

export const Route = createFileRoute("/_auth/files")({
  component: RouteComponent,
});

function RouteComponent() {
  const { t } = useTranslation();

  return (
    <div className="container mx-auto max-w-3xl px-4 py-6">
      <h1 className="mb-4 text-2xl font-bold">{t("FILES_PAGE_TITLE")}</h1>
      <FileUploadTable />
    </div>
  );
}
```

(The `_auth` group route already guards authentication — matching the `protectedProcedure` backend.)

- [ ] **Step 4: Add the nav link**

In `apps/web/src/components/header.tsx`, add the Files link to the `links` array (after `todos`):

```tsx
  const links = [
    { to: "/", label: t("NAV_HOME") },
    { to: "/dashboard", label: t("NAV_DASHBOARD") },
    { to: "/todos", label: t("NAV_TODOS") },
    { to: "/files", label: t("NAV_FILES") },
  ] as const;
```

- [ ] **Step 5: Generate the route tree and type-check**

Run:
```bash
pnpm --filter web check-types
```
Expected: PASS. TanStack Router regenerates `routeTree.gen.ts` (via the vite plugin on dev/build); if `check-types` fails because `/files` isn't yet in the generated tree, run `pnpm --filter web build` once (or start `pnpm --filter web dev` briefly) to regenerate `routeTree.gen.ts`, then re-run check-types. If a `t("...")` key errors, it's a typo vs the keys added in Steps 1–2 — fix to match.

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/routes/_auth/files.tsx apps/web/src/components/header.tsx apps/web/src/locales/en.ts apps/web/src/locales/de.ts apps/web/src/routeTree.gen.ts
git commit -m "feat(web): add files page, nav link, and i18n keys"
```

---

## Task 9: Full verification

**Files:** none (verification only), plus committing any regenerated route tree.

- [ ] **Step 1: Run all unit tests**

Run:
```bash
pnpm --filter @template-cloudflare/storage test
pnpm --filter web test
```
Expected: storage tests PASS; web tests (existing cookie-consent + locale parity) PASS.

- [ ] **Step 2: Type-check the whole workspace**

Run:
```bash
pnpm check-types
```
Expected: `@template-cloudflare/storage`, `@template-cloudflare/api`, `@template-cloudflare/db`, and `web` PASS. (Pre-existing unrelated failures in `@template-cloudflare/ui` — `calendar.tsx`, `scroll-area.tsx` — may remain; note them as pre-existing, do NOT fix here.)

- [ ] **Step 3: Build the web app**

Run:
```bash
pnpm --filter web build
```
Expected: build succeeds (client + SSR/Workers bundle). If it fails, determine whether the cause is our change; if so, fix and re-run. Confirm no `@aws-sdk/*` ends up imported by the browser client (it shouldn't — `@template-cloudflare/storage`'s `index.ts` is server-only; the client only imports the pure `./config`).

- [ ] **Step 4: Manual smoke test (requires real R2 credentials)**

Set real R2 values in `apps/web/.env` (`STORAGE_BUCKET`, `STORAGE_ENDPOINT` = `https://<accountid>.r2.cloudflarestorage.com`, `STORAGE_ACCESS_KEY_ID`, `STORAGE_SECRET_ACCESS_KEY`), ensure the `file` table exists (`pnpm --filter @template-cloudflare/db db:push`), then:
```bash
pnpm --filter web dev
```
In the browser (logged in): open **/files** →
- Upload an allowed file (e.g. a small PNG/PDF): row shows a spinner, then the file appears in the server list after the query refetches.
- Click download: the file downloads (served as attachment).
- Click delete: the row disappears and the object is removed from R2.
- Try an oversize (>10 MB) or disallowed type (e.g. `.exe`): rejected with an error in the Alert (client-side) — and if forced, the server returns `BAD_REQUEST`.
If real R2 credentials are unavailable in this environment, SKIP this step and report it as not run.

- [ ] **Step 5: Commit any regenerated artifacts**

```bash
git add -A -- apps/web/src/routeTree.gen.ts
git commit -m "chore(web): regenerate route tree for /files" || echo "nothing to commit"
```

---

## Self-Review Notes (for the implementer)

- **Spec coverage:** storage package + façade (Tasks 1–3) ✓; env `STORAGE_*` (Task 4) ✓; `file` table + migration (Task 5) ✓; `files` router upload/list/getDownloadUrl/delete + register (Task 6) ✓; `FileUploadTable` from reui Table Upload wired to oRPC (Task 7) ✓; protected `/files` route + nav + i18n parity (Task 8) ✓; tests/type-check/build/smoke (Tasks 2, 9) ✓.
- **Naming consistency:** `createStorage`, `validateUpload`, `buildObjectKey`, `sanitizeFileName`, `MAX_FILE_SIZE`/`MAX_FILE_SIZE_BYTES`, `ALLOWED_MIME_TYPES`/`ALLOWED_ACCEPT`, `filesRouter`, `file` (table), `orpc.files.{list,upload,getDownloadUrl,delete}` are used identically across tasks.
- **Security:** all procedures `protectedProcedure`; `getDownloadUrl`/`delete` filter by `ownerId` (NOT_FOUND on mismatch); keys namespaced by owner; downloads use `responseContentDisposition: "attachment"`; double validation (client `accept`/`maxSize` + server `validateUpload`).
- **Intentional deviations from reui example:** no fake progress ring (oRPC has no granular upload progress → spinner while uploading); server list drives "completed" rows instead of the hook's `initialFiles`; `IconPlaceholder` replaced with lucide icons; `lucide-react`'s `Image` is avoided (we use `FileText`) so there's no global `Image` clash.
- **files-sdk isolation:** only `packages/storage/src/index.ts` imports `files-sdk`; the web client imports only the pure `@template-cloudflare/storage/config`.
```
