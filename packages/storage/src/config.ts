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

export function validateUpload(input: { size: number; mimeType: string }): UploadValidation {
  if (input.size > MAX_FILE_SIZE) {
    return { ok: false, reason: "TOO_LARGE" };
  }
  if (!ALLOWED_MIME_TYPES.includes(input.mimeType)) {
    return { ok: false, reason: "TYPE_NOT_ALLOWED" };
  }
  return { ok: true };
}
