import { describe, expect, it } from "vitest";

import { pickLocale } from "./locale";

describe("pickLocale", () => {
  it('lang "de" wins over cookie "en"', () => {
    expect(pickLocale("de", "en")).toBe("de");
  });

  it('lang "en" wins over cookie "de"', () => {
    expect(pickLocale("en", "de")).toBe("en");
  });

  it("invalid lang falls back to cookie", () => {
    expect(pickLocale("fr", "de")).toBe("de");
    expect(pickLocale("xx", "en")).toBe("en");
  });

  it("absent lang falls back to cookie", () => {
    expect(pickLocale(null, "de")).toBe("de");
    expect(pickLocale(undefined, "de")).toBe("de");
  });

  it("invalid cookie coerces to en", () => {
    expect(pickLocale(null, "fr")).toBe("en");
    expect(pickLocale(undefined, undefined)).toBe("en");
  });

  it('both absent → "en"', () => {
    expect(pickLocale(null, null)).toBe("en");
  });
});
