import { env } from "@template-cloudflare/env/server";
import { createFiles } from "files-sdk";
import { r2 } from "files-sdk/r2";
import { softDelete } from "files-sdk/soft-delete";

/**
 * The R2 account id, parsed from the S3 endpoint
 * (`https://<accountId>.r2.cloudflarestorage.com`) so there's no extra env var.
 */
function r2AccountId(): string {
  try {
    return new URL(env.STORAGE_ENDPOINT).hostname.split(".")[0] ?? "";
  } catch {
    return "";
  }
}

/**
 * Per-request storage factory (mirrors createDb()/createAuth()).
 *
 * Uses the **R2 adapter** (HTTP mode) — identical behaviour in Node (dev) and
 * Workers (prod). We use `r2()` rather than the generic `s3()` because R2 does
 * not implement the S3 POST Object API: `s3()` mints presigned *POST* upload URLs,
 * which R2 rejects with `501 NotImplemented`, breaking signed-URL direct uploads.
 * `r2()` mints presigned *PUT* URLs, which R2 supports. This is the ONLY place that
 * knows about files-sdk and the adapter — swap to R2 binding mode (Workers) or
 * another provider here; consumers depend solely on the returned `Files` API.
 *
 * Plugin: `softDelete()` — deletes move to `.trash/` instead of being erased,
 * enabling the gateway's `trashed` / `restore` / `purge` verbs (the trash-bin UI).
 *
 * NOTE — no `validation()`: it throws on `signedUploadUrl()` by design (the client
 * uploads directly, bypassing the plugin), which would break the showcased direct
 * upload. Size is enforced at the edge instead: the gateway's `maxUploadSize` caps
 * proxy uploads, and the composer filters by `maxSize` before requesting a signed
 * URL (R2 presigned PUT has no server-enforced size limit — see the README).
 *
 * NOTE — no `versioning()`: in files-sdk@2.0.0 `versioning()` and `softDelete()`
 * both register a `restore` extension and the gateway routes both restores through
 * the same `.restore()` call, so composing them throws `extension "restore" collides`.
 */
export function createStorage() {
  return createFiles({
    adapter: r2({
      bucket: env.STORAGE_BUCKET,
      accountId: r2AccountId(),
      accessKeyId: env.STORAGE_ACCESS_KEY_ID,
      secretAccessKey: env.STORAGE_SECRET_ACCESS_KEY,
      publicBaseUrl: env.STORAGE_PUBLIC_BASE_URL,
    }),
    plugins: [softDelete()],
  });
}

export type Storage = ReturnType<typeof createStorage>;

export type { StoredFile } from "files-sdk";
export { FilesError } from "files-sdk";
export { MAX_FILE_SIZE, ALLOWED_MIME_TYPES, validateUpload } from "./config";
export { buildObjectKey, sanitizeFileName } from "./keys";
