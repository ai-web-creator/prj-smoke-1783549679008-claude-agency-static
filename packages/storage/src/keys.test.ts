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
    expect(validateUpload({ size: 50 * 1024 * 1024, mimeType: "image/png" })).toEqual({
      ok: false,
      reason: "TOO_LARGE",
    });
  });

  it("rejects disallowed mime types", () => {
    expect(validateUpload({ size: 1000, mimeType: "application/x-msdownload" })).toEqual({
      ok: false,
      reason: "TYPE_NOT_ALLOWED",
    });
  });
});
