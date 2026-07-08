import { ORPCError } from "@orpc/client";
import { describe, expect, it } from "vitest";

import { getFieldErrors, resolveErrorMessage } from "./resolve";

// A translate fn that echoes the key + the retryAfter param so assertions are exact.
const t = (key: string, params?: Record<string, unknown>) =>
  params?.retryAfter !== undefined ? `${key}:${String(params.retryAfter)}` : key;

describe("resolveErrorMessage", () => {
  it("maps a defined error code to its i18n key", () => {
    const error = new ORPCError("NOT_FOUND");
    expect(resolveErrorMessage(error, t)).toBe("ERROR_CODE_NOT_FOUND");
  });

  it("passes data fields as interpolation params", () => {
    const error = new ORPCError("TOO_MANY_REQUESTS", { data: { retryAfter: 30 } });
    expect(resolveErrorMessage(error, t)).toBe("ERROR_CODE_TOO_MANY_REQUESTS:30");
  });

  it("returns the validation key for INPUT_VALIDATION", () => {
    const error = new ORPCError("INPUT_VALIDATION", {
      data: { formErrors: [], fieldErrors: { email: ["Invalid"] } },
    });
    expect(resolveErrorMessage(error, t)).toBe("ERROR_CODE_INPUT_VALIDATION");
  });

  it("falls back to UNKNOWN for non-oRPC errors", () => {
    expect(resolveErrorMessage(new Error("boom"), t)).toBe("ERROR_CODE_UNKNOWN");
  });

  it("falls back to UNKNOWN for unrecognised oRPC codes", () => {
    expect(resolveErrorMessage(new ORPCError("WEIRD_CODE"), t)).toBe("ERROR_CODE_UNKNOWN");
  });
});

describe("getFieldErrors", () => {
  it("returns field errors for INPUT_VALIDATION", () => {
    const error = new ORPCError("INPUT_VALIDATION", {
      data: { formErrors: [], fieldErrors: { email: ["Invalid"] } },
    });
    expect(getFieldErrors(error)).toEqual({ email: ["Invalid"] });
  });

  it("returns null for other errors", () => {
    expect(getFieldErrors(new ORPCError("NOT_FOUND"))).toBeNull();
  });
});
