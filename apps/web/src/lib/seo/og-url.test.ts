import { describe, expect, it } from "vitest";

import { buildOgUrl } from "./og-url";

describe("buildOgUrl", () => {
  it("builds an absolute /api/og URL with locale + params", () => {
    const url = buildOgUrl({
      template: "post",
      locale: "de",
      params: { title: "Hallo Welt", author: "Ada" },
    });
    const parsed = new URL(url);
    expect(parsed.pathname).toBe("/api/og/post");
    expect(parsed.searchParams.get("locale")).toBe("de");
    expect(parsed.searchParams.get("title")).toBe("Hallo Welt");
    expect(parsed.searchParams.get("author")).toBe("Ada");
    expect(parsed.protocol).toMatch(/^https?:$/);
  });
});
