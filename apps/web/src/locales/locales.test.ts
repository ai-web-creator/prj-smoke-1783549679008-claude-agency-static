import { describe, expect, it } from "vitest";

import de from "./de";
import en from "./en";

describe("locale catalogs", () => {
  it("de has exactly the same keys as en", () => {
    expect(Object.keys(de).sort()).toEqual(Object.keys(en).sort());
  });

  it("has no empty translations", () => {
    for (const [key, value] of Object.entries({ ...en, ...de })) {
      expect(value, `empty value for key ${key}`).not.toBe("");
    }
  });

  it("defines every error-code message key", async () => {
    const { ERROR_MESSAGE_KEYS } = await import("@template-cloudflare/errors");
    for (const key of Object.values(ERROR_MESSAGE_KEYS)) {
      expect(en, `en missing ${key}`).toHaveProperty(key);
      expect(de, `de missing ${key}`).toHaveProperty(key);
    }
  });
});
