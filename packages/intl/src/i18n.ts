import i18n from "i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import { initReactI18next } from "react-i18next";

export const I18N_COOKIE_NAME = "i18nextLng";
export const languages = ["en", "de"] as const;
export type Language = (typeof languages)[number];

export type IntlResources = Record<
  string,
  { translation: Record<string, string> }
>;

const runsOnServerSide = typeof window === "undefined";
let initialized = false;

/**
 * Initialise the shared i18next instance with consumer-provided catalogs.
 * Idempotent: safe to call once per process; later calls are no-ops.
 */
export function initIntl(resources: IntlResources) {
  if (initialized) {
    return i18n;
  }
  initialized = true;

  void i18n
    .use(initReactI18next)
    .use(LanguageDetector)
    .init({
      resources,
      interpolation: { escapeValue: false },
      defaultNS: "translation",
      detection: {
        order: ["cookie"],
        lookupCookie: I18N_COOKIE_NAME,
        caches: ["cookie"],
        cookieMinutes: 60 * 24 * 365,
      },
      fallbackLng: "en",
      debug: false,
      preload: runsOnServerSide ? [...languages] : [],
    });

  return i18n;
}

/**
 * Change the application language (only if supported). Persists to the cookie
 * via LanguageDetector's `caches: ["cookie"]`.
 */
export const changeLanguage = async (language: string): Promise<boolean> => {
  if ((languages as readonly string[]).includes(language)) {
    await i18n.changeLanguage(language);
    return true;
  }
  return false;
};

export default i18n;
