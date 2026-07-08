import { describe, expect, it } from "vitest";

import { OG_TEMPLATES, parseOgParams } from "./registry";

describe("OG registry", () => {
  it("exposes the three templates", () => {
    expect(Object.keys(OG_TEMPLATES).sort()).toEqual(["default", "post", "profile"]);
  });

  it("parses valid post params", () => {
    const out = parseOgParams("post", { title: "Hello", author: "Ada" });
    expect(out).toEqual({ template: "post", params: { title: "Hello", author: "Ada" } });
  });

  it("rejects an unknown template", () => {
    expect(() => parseOgParams("nope", { title: "x" })).toThrow(/unknown template/i);
  });

  it("rejects post params missing a required field", () => {
    expect(() => parseOgParams("post", { title: "Hello" })).toThrow();
  });

  it("renders without throwing for default", () => {
    const el = OG_TEMPLATES.default.render({ title: "Hi" }, "en");
    expect(el).toBeTruthy();
  });
});
