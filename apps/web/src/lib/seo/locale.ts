import { createIsomorphicFn } from "@tanstack/react-start";
import { getCookie, getRequest } from "@tanstack/react-start/server";
import { I18N_COOKIE_NAME, i18n } from "@template-cloudflare/intl";

import type { OgLocale } from "@/og/config";

/**
 * Resolve the runtime locale from the `?lang=` query param (validated against
 * the supported set) first, then the i18n cookie, falling back to "en".
 *
 * Keeping `?lang=` authoritative is what makes the advertised per-locale URLs
 * (hreflang/canonical/sitemap of the form `/<path>?lang=de`) truthful: a
 * cookieless crawler hitting `?lang=de` gets German content + a German OG image.
 */
export function pickLocale(
  langParam: string | null | undefined,
  cookieValue: string | null | undefined,
): OgLocale {
  if (langParam === "de") return "de";
  if (langParam === "en") return "en";
  return cookieValue === "de" ? "de" : "en";
}

// Server: honor `?lang=` from the request URL, then the i18n cookie (same
// source as setSSRLanguage). Client: honor `?lang=` from the URL, then the
// already-resolved i18n language. Either way → "en" | "de".
export const resolveRequestLocale = createIsomorphicFn()
  .server((): OgLocale => {
    const lang = new URL(getRequest().url).searchParams.get("lang");
    return pickLocale(lang, getCookie(I18N_COOKIE_NAME) ?? null);
  })
  .client((): OgLocale => {
    const lang = new URLSearchParams(window.location.search).get("lang");
    return pickLocale(lang, i18n.resolvedLanguage ?? null);
  });
