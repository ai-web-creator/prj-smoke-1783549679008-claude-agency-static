import { createIsomorphicFn } from "@tanstack/react-start";
import { getCookie, getRequest } from "@tanstack/react-start/server";

import i18n, { I18N_COOKIE_NAME, languages } from "./i18n";

function isSupported(value: string | null | undefined): value is string {
  return !!value && (languages as readonly string[]).includes(value);
}

/**
 * Syncs the shared i18n instance during SSR so server-rendered translations
 * match the advertised per-locale URL and what the client will detect. The
 * `?lang=` query param (validated against the supported set) wins over the
 * locale cookie so a cookieless crawler hitting `?lang=de` renders German.
 * No-op (returns undefined) on the client.
 */
export const setSSRLanguage = createIsomorphicFn().server(async () => {
  const lang = new URL(getRequest().url).searchParams.get("lang");
  const language = isSupported(lang) ? lang : getCookie(I18N_COOKIE_NAME) || "en";
  if (i18n.language !== language) {
    await i18n.changeLanguage(language);
  }
  return language;
});
