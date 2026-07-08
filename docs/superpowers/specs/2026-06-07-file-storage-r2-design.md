# Design: File Storage (R2 via files-sdk) + Upload UI

**Date:** 2026-06-07
**Status:** Approved (design)
**Apps/packages:** new `packages/storage`, `packages/db`, `packages/env`, `packages/api`, `apps/web`

## Goal

Add file-storage to the backend (objects/blobs in Cloudflare R2) with a provider-agnostic
façade so the storage backend can be swapped later **without a big refactor**, plus a
frontend file-management page using the reui "Table Upload" pattern wired to the backend.

## Decisions (locked)

| Topic | Decision |
| --- | --- |
| Library | [`files-sdk`](https://files-sdk.dev) — unified API over many backends; **pinned** version, isolated behind our façade |
| R2 access mode | S3/HTTP mode (`files-sdk/s3` against the R2 S3 endpoint) — identical in Node dev and Workers prod; trivially swappable to real S3/MinIO/etc. |
| Upload flow | Backend-proxied now (bytes through the Worker via oRPC `File` input). Presigned client-direct deferred — façade already exposes `url()`/`signedUploadUrl()`. |
| Metadata | Postgres `file` table (Drizzle) tracking owner, key, name, size, mime, createdAt |
| Façade shape | Thin — `createStorage()` returns the configured files-sdk `Files`; usage centralized in the `files` router |
| Max upload size | `MAX_FILE_SIZE = 10 MB` (safe for Worker memory; oRPC buffers uploads) |
| Allowed types | Permissive, configurable allowlist (images, PDF, text, common office docs, zip) |
| Frontend | `FileUploadTable` adapted from reui `c-file-upload-6` (Table Upload) using the UI package's `useFileUpload` hook; route `/_auth/files` (protected) |
| i18n | New UI strings use `t()` (keys added to `en.ts`/`de.ts`); nav link added |

## Architecture

### Module / file map

```
packages/storage/                      # NEW package: @template-cloudflare/storage (façade — only place that imports files-sdk)
├── package.json                       #   deps: files-sdk (pinned), @aws-sdk/client-s3, @aws-sdk/s3-request-presigner, env (workspace)
├── tsconfig.json
├── vitest.config.ts
└── src/
    ├── index.ts                       # createStorage() → Files(s3 adapter → R2); re-export StoredFile, FilesError
    ├── config.ts                      # MAX_FILE_SIZE, ALLOWED_MIME_TYPES, validateUpload({ size, mimeType })
    ├── keys.ts                        # sanitizeFileName(name), buildObjectKey(ownerId, name)
    └── keys.test.ts                   # vitest unit tests (pure helpers + validation)

packages/env/src/server.ts             # + STORAGE_* env vars (bucket, region, endpoint, keys, public base url)

packages/db/src/schema/files.ts        # NEW: `file` table
packages/db/src/schema/index.ts        # export ./files
packages/db/src/migrations/            # generated migration (db:generate)

packages/api/src/routers/files.ts      # NEW: files router (upload, list, getDownloadUrl, delete)
packages/api/src/routers/index.ts      # register `files` in appRouter
packages/api/package.json              # + @template-cloudflare/storage dependency

apps/web/src/components/file-upload-table.tsx   # NEW: Table Upload UI wired to oRPC
apps/web/src/routes/_auth/files.tsx             # NEW: protected files page
apps/web/src/components/header.tsx              # + nav link to /files
apps/web/src/locales/{en,de}.ts                 # + FILES_* and NAV_FILES keys
```

### Package: `@template-cloudflare/storage`

The single point that knows about files-sdk. Consumers depend only on this package, so a
later move to R2 binding mode (Workers-native, no egress) or another provider is a change to
`createStorage()` alone — no consumer refactor.

`src/index.ts`:

```ts
import { Files } from "files-sdk";
import { s3 } from "files-sdk/s3";
import { env } from "@template-cloudflare/env/server";

// Per-request factory, mirroring createDb()/createAuth().
export function createStorage() {
  return new Files({
    adapter: s3({
      bucket: env.STORAGE_BUCKET,
      region: env.STORAGE_REGION,             // "auto" for R2
      endpoint: env.STORAGE_ENDPOINT,         // https://<accountid>.r2.cloudflarestorage.com
      forcePathStyle: true,
      credentials: {
        accessKeyId: env.STORAGE_ACCESS_KEY_ID,
        secretAccessKey: env.STORAGE_SECRET_ACCESS_KEY,
      },
      publicBaseUrl: env.STORAGE_PUBLIC_BASE_URL, // optional CDN base
    }),
  });
}

export type { StoredFile } from "files-sdk";
export { FilesError } from "files-sdk";
```

`src/config.ts`:
- `MAX_FILE_SIZE = 10 * 1024 * 1024`.
- `ALLOWED_MIME_TYPES: readonly string[]` — starter allowlist: `image/png`, `image/jpeg`,
  `image/gif`, `image/webp`, `image/svg+xml`, `application/pdf`, `text/plain`, `text/csv`,
  `application/zip`, `application/msword`,
  `application/vnd.openxmlformats-officedocument.wordprocessingml.document`,
  `application/vnd.ms-excel`,
  `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`.
- `validateUpload({ size, mimeType }): { ok: true } | { ok: false; reason: "TOO_LARGE" | "TYPE_NOT_ALLOWED" }` — pure function.

`src/keys.ts`:
- `sanitizeFileName(name)` — lowercase-safe slug, strip path separators and unsafe chars, preserve extension.
- `buildObjectKey(ownerId, name)` — `${ownerId}/${crypto.randomUUID()}-${sanitizeFileName(name)}` (namespaced per owner; collision-safe).

### Env (`packages/env/src/server.ts`)

Add (generic `STORAGE_*` names so swapping providers needs no rename):
- `STORAGE_BUCKET: z.string().min(1)`
- `STORAGE_REGION: z.string().default("auto")`
- `STORAGE_ENDPOINT: z.url()`
- `STORAGE_ACCESS_KEY_ID: z.string().min(1)`
- `STORAGE_SECRET_ACCESS_KEY: z.string().min(1)`
- `STORAGE_PUBLIC_BASE_URL: z.url().optional()`

Dev values go in `apps/web/.env`; prod via `wrangler secret put`. No change to `wrangler.jsonc`
(S3/HTTP mode needs no R2 binding; `nodejs_compat` is already enabled for the AWS SDK).

### Database (`packages/db/src/schema/files.ts`)

```ts
import { integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth";

export const file = pgTable("file", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: text("owner_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  key: text("key").notNull().unique(),    // object key in storage
  name: text("name").notNull(),           // original filename
  size: integer("size").notNull(),        // bytes
  mimeType: text("mime_type").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
```

Export from `schema/index.ts`; generate a migration with the existing `db:generate` flow.
(`user.id` is `text` in the better-auth schema, so `ownerId` is `text`.)

### API router (`packages/api/src/routers/files.ts`)

All `protectedProcedure`. Pattern mirrors `todo.ts` (per-handler `createDb()` / `createStorage()`).

- **`upload`** — input `z.object({ file: z.instanceof(File) })`.
  - `validateUpload({ size: file.size, mimeType: file.type })`; throw `ORPCError("BAD_REQUEST")` (`TOO_LARGE` / `TYPE_NOT_ALLOWED`) on failure.
  - `key = buildObjectKey(session.user.id, file.name)`; `await storage.upload(key, file)`.
  - Insert row `{ ownerId, key, name: file.name, size: file.size, mimeType: file.type }`; return the inserted record.
- **`list`** — `select().from(file).where(eq(file.ownerId, session.user.id)).orderBy(desc(file.createdAt))`.
- **`getDownloadUrl`** — input `{ id: z.string().uuid() }`; load row, verify `row.ownerId === session.user.id` (else `ORPCError("NOT_FOUND")`); `url = await storage.url(row.key, { expiresIn: 300, responseContentDisposition: "attachment" })`; return `{ url }`.
- **`delete`** — input `{ id }`; ownership check; `await storage.delete(row.key)`; delete DB row; return `{ id }`.

Register `files: filesRouter` in `appRouter`.

### Frontend

**`apps/web/src/components/file-upload-table.tsx`** — adapted from reui `c-file-upload-6`:
- Uses `useFileUpload` + `formatBytes` from `@template-cloudflare/ui/hooks/use-file-upload`; `Table*`, `Button`, `Badge`, `Alert*` from `@template-cloudflare/ui/components/*`; `lucide-react` icons (replacing reui's `IconPlaceholder`).
- Keeps the example's local row model `{ ...FileWithPreview, progress, status: "uploading"|"completed"|"error", error? }` and the `onFilesChange` reconciliation that seeds new rows as `uploading`.
- **Replaces the simulated-upload `useEffect`** with a real per-file uploader: `await orpc.files.upload(...)` (oRPC sends multipart automatically for the `File` input). On success → `status: "completed"`, `progress: 100`, and `invalidateQueries` on the `files.list` query. On failure → `status: "error"` with the message; `retry` re-runs the uploader.
- Progress is binary (0 → 100): oRPC `.call()` is request/response with no granular upload progress, so the ring is indeterminate while uploading and 100 on completion. (Granular progress is deferred to the presigned phase.)
- Server-side existing files come from `orpc.files.list` (rendered as `completed` rows). **Download**: call `orpc.files.getDownloadUrl({ id })` then open the returned URL (`window.open`). **Delete**: `orpc.files.delete({ id })` then invalidate `files.list`.
- `accept` / `maxSize` / `maxFiles` passed to the hook mirror the backend limits (`MAX_FILE_SIZE`, allowlist).
- All visible strings via `useTranslation()` (`FILES_*` keys).

**`apps/web/src/routes/_auth/files.tsx`** — protected route (the `_auth` group already guards auth, matching the `protectedProcedure` backend) rendering a titled page with `<FileUploadTable />`.

**`apps/web/src/components/header.tsx`** — add a nav link to `/files` using key `NAV_FILES`.

**i18n** — add to `en.ts` and `de.ts`: `NAV_FILES`, `FILES_PAGE_TITLE`, `FILES_DROPZONE_HINT`, `FILES_BROWSE`, `FILES_COL_NAME`, `FILES_COL_SIZE`, `FILES_COL_STATUS`, `FILES_COL_ACTIONS`, `FILES_STATUS_UPLOADING`, `FILES_STATUS_COMPLETED`, `FILES_STATUS_ERROR`, `FILES_ACTION_DOWNLOAD`, `FILES_ACTION_DELETE`, `FILES_ACTION_RETRY`, `FILES_EMPTY`, `FILES_ERROR_TOO_LARGE`, `FILES_ERROR_TYPE`. (`de.ts` is `Record<keyof typeof en, string>`, so parity is compile-time enforced.)

## Data flow

1. User drops/selects a file in `FileUploadTable` → hook validates `accept`/`maxSize` client-side → new row seeded `uploading`.
2. Component calls `orpc.files.upload({ file })` → oRPC RPCLink encodes multipart → RPCHandler at `/api/rpc` decodes to a `File`.
3. `upload` procedure: server-side `validateUpload` → `storage.upload(buildObjectKey(...), file)` → R2 (S3 HTTP) → insert metadata row → return record.
4. On success: row → `completed`; `files.list` query invalidated → table reflects the persisted file.
5. Download: `getDownloadUrl` → presigned GET (`attachment`, 5 min) → browser opens URL.
6. Delete: `delete` → object removed from R2 + row removed → list invalidated.

## Error handling / edge cases

- **Oversize / disallowed type:** rejected client-side (hook) AND server-side (`validateUpload`) — server is authoritative; returns `BAD_REQUEST` mapped to a translated message in the row's `error`.
- **Ownership:** `getDownloadUrl`/`delete` verify `ownerId`; mismatch → `NOT_FOUND` (no existence leak). Keys are namespaced by `ownerId`.
- **Stored-XSS:** downloads use `responseContentDisposition: "attachment"` so user content is never served inline.
- **Worker memory:** 10 MB cap keeps buffered uploads well within limits; larger files are out of scope (presigned later).
- **Storage failure after partial work:** if DB insert fails after a successful `storage.upload`, the object is orphaned — acceptable for v1 (note for a future cleanup/GC job); delete path removes both.
- **Presigned URL expiry:** 5-minute GET URLs are generated on demand per download click (not preloaded), so expiry is a non-issue.
- **files-sdk immaturity:** version pinned; all usage confined to `packages/storage` so churn has a single blast radius.

## Testing / verification

- **Vitest unit (`packages/storage`):** `sanitizeFileName` (strips unsafe chars, keeps extension), `buildObjectKey` (owner-namespaced, unique), `validateUpload` (size + mime allow/deny).
- **Type-check:** `pnpm check-types` green for `@template-cloudflare/storage`, `@template-cloudflare/api`, `web`; `de`/`en` key parity.
- **Manual smoke** (against a dev R2 bucket via S3 creds in `.env`): open `/files` → upload an allowed file (row → completed, appears after refresh) → download (file downloads as attachment) → delete (row + object gone) → try an oversize/disallowed file (rejected with translated error).

## Out of scope (YAGNI)

- Presigned client-direct uploads + granular progress (façade ready; add a thin `getUploadUrl` procedure later).
- R2 binding / hybrid mode (swap `createStorage()` adapter later — no consumer change).
- Large/resumable uploads, inline image previews, antivirus scanning, orphaned-object GC.
- Native app file UI.

## Open items to confirm at implementation time

- Exact `files-sdk` version to pin (latest stable at implementation; confirm `files-sdk/s3` presigned-PUT works against R2 with the AWS SDK peer deps installed).
- Whether `apps/web` needs `@aws-sdk/*` — no; the AWS SDK lives in `packages/storage` (server-only), not the web client bundle.
