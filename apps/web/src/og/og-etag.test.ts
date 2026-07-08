import { describe, expect, it } from "vitest";

import { ogETag } from "./og-etag";

describe("ogETag", () => {
  it("is stable for the same input regardless of key order", () => {
    const a = ogETag({ template: "post", locale: "en", params: { title: "Hi", author: "Ada" } });
    const b = ogETag({ template: "post", locale: "en", params: { author: "Ada", title: "Hi" } });
    expect(a).toBe(b);
    expect(a).toMatch(/^"[a-z0-9]+"$/);
  });

  it("differs by locale", () => {
    const en = ogETag({ template: "post", locale: "en", params: { title: "Hi", author: "Ada" } });
    const de = ogETag({ template: "post", locale: "de", params: { title: "Hi", author: "Ada" } });
    expect(en).not.toBe(de);
  });
});
