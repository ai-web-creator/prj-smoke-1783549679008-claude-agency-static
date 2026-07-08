import { beforeEach, describe, expect, it } from "vitest";

import {
  buildCookieConsent,
  COOKIE_CONSENT_STORAGE_KEY,
  readCookieConsent,
  saveCookieConsent,
} from "./cookie-consent";

describe("cookie-consent", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("builds an accept-all state with essential always true", () => {
    const consent = buildCookieConsent("accept_all", {
      analytics: true,
      marketing: true,
      replay: true,
    });

    expect(consent.version).toBe(1);
    expect(consent.decision).toBe("accept_all");
    expect(consent.preferences).toEqual({
      essential: true,
      analytics: true,
      marketing: true,
      replay: true,
    });
    expect(typeof consent.updatedAt).toBe("string");
  });

  it("defaults optional preferences to false when not provided", () => {
    const consent = buildCookieConsent("reject_all");

    expect(consent.preferences).toEqual({
      essential: true,
      analytics: false,
      marketing: false,
      replay: false,
    });
  });

  it("returns null when nothing is stored", () => {
    expect(readCookieConsent()).toBeNull();
  });

  it("round-trips through save and read", () => {
    const consent = buildCookieConsent("preferences", { analytics: true });
    saveCookieConsent(consent);

    const read = readCookieConsent();
    expect(read?.decision).toBe("preferences");
    expect(read?.preferences.analytics).toBe(true);
    expect(read?.preferences.marketing).toBe(false);
  });

  it("returns null for malformed stored data", () => {
    window.localStorage.setItem(COOKIE_CONSENT_STORAGE_KEY, "{not json");
    expect(readCookieConsent()).toBeNull();

    window.localStorage.setItem(COOKIE_CONSENT_STORAGE_KEY, JSON.stringify({ version: 99 }));
    expect(readCookieConsent()).toBeNull();
  });
});
