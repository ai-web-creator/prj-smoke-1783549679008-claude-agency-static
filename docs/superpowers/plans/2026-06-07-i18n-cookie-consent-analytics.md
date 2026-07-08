# i18n + Cookie Consent + Consent-Aware Analytics Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add type-safe i18n (en/de), a cookie consent layer, a consent-gated analytics scaffold, and a language switcher to `apps/web`, with i18n infrastructure extracted into a reusable workspace package.

**Architecture:** A new infra-only package `@template-cloudflare/intl` wraps i18next/react-i18next and exposes an `initIntl(resources)` entry plus a web-only `./server` subpath for SSR locale detection. The web app owns the flat single-namespace catalogs (`en`/`de`) and registers them. Cookie consent (storage, context, banner, `ConsentAware*`) lives locally in `apps/web/src/lib/consent` (web-only). Locale is detected/persisted via the `i18nextLng` cookie and synced on the server in the root route's `beforeLoad`.

**Tech Stack:** TanStack Start (Cloudflare Workers), React 19, i18next 26 + react-i18next 17 + i18next-browser-languagedetector 8, `@template-cloudflare/ui` (base-ui/shadcn), Vitest + jsdom, pnpm workspaces + turborepo.

**Spec:** `docs/superpowers/specs/2026-06-07-i18n-cookie-consent-analytics-design.md`

**Conventions to follow:**
- Translation keys are flat `SCREAMING_SNAKE_CASE` in a single namespace `translation`.
- UI imports from the shared library use subpaths like `@template-cloudflare/ui/components/button` and `@template-cloudflare/ui/lib/utils`.
- App-internal imports use the `@/` alias (`@/lib/...`, `@/locales/...`).
- All commits use Conventional Commits and end with the Co-Authored-By trailer:
  ```
  Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>
  ```
- Do NOT commit to `main` directly. Before Task 1, create a working branch:
  ```bash
  git checkout -b feat/i18n-cookie-consent
  ```

---

## File Structure

**New package `packages/intl/`:**
- `package.json` — package manifest, exports `.` and `./server`
- `tsconfig.json` — extends shared config, enables react-jsx + DOM libs
- `src/i18n.ts` — i18next singleton, `initIntl`, `changeLanguage`, `languages`, cookie name
- `src/provider.tsx` — `IntlProvider` (wraps `I18nextProvider`)
- `src/server.ts` — `setSSRLanguage()` (TanStack Start server cookie)
- `src/types.ts` — `RecursiveKeyOf` typing helper
- `src/index.ts` — public API barrel

**Web app additions/changes:**
- `apps/web/src/locales/en.ts` — full flat catalog (create)
- `apps/web/src/locales/de.ts` — full flat catalog (create)
- `apps/web/src/locales/locales.test.ts` — key-parity test (create)
- `apps/web/src/lib/intl.ts` — register catalogs + module augmentation (create)
- `apps/web/src/lib/consent/cookie-consent.ts` — types + storage (create)
- `apps/web/src/lib/consent/cookie-consent.test.ts` — unit tests (create)
- `apps/web/src/lib/consent/cookie-consent-context.tsx` — provider + hooks (create)
- `apps/web/src/lib/consent/cookie-consent-banner.tsx` — banner (create)
- `apps/web/src/lib/consent/consent-aware.tsx` — `ConsentAware*` scaffold (create)
- `apps/web/src/components/language-switcher.tsx` — language dropdown (create)
- `apps/web/vitest.config.ts` — vitest config (create)
- `apps/web/package.json` — add `@template-cloudflare/intl` dep, `vitest` dev dep, `test` script (modify)
- `apps/web/src/routes/__root.tsx` — providers, SSR lang, banner, analytics (modify)
- `apps/web/src/components/header.tsx` — i18n nav + mount switcher (modify)
- `apps/web/src/components/user-menu.tsx` — i18n (modify)
- `apps/web/src/routes/index.tsx` — i18n (modify)
- `apps/web/src/routes/todos.tsx` — i18n (modify)
- `apps/web/src/routes/_auth/dashboard.tsx` — i18n (modify)
- `apps/web/src/components/sign-in-form.tsx` — i18n (modify)
- `apps/web/src/components/sign-up-form.tsx` — i18n (modify)

---

## Task 1: Scaffold the `@template-cloudflare/intl` package

**Files:**
- Create: `packages/intl/package.json`
- Create: `packages/intl/tsconfig.json`

- [ ] **Step 1: Create the package manifest**

Create `packages/intl/package.json`:

```json
{
  "name": "@template-cloudflare/intl",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "exports": {
    ".": "./src/index.ts",
    "./server": "./src/server.ts"
  },
  "scripts": {
    "check-types": "tsc --noEmit"
  },
  "dependencies": {
    "i18next": "26.0.8",
    "i18next-browser-languagedetector": "8.2.1",
    "react-i18next": "17.0.4"
  },
  "peerDependencies": {
    "@tanstack/react-start": "*",
    "react": "19.2.7"
  },
  "devDependencies": {
    "@tanstack/react-start": "1.168.25",
    "@template-cloudflare/config": "workspace:*",
    "@types/react": "19.2.17",
    "react": "19.2.7",
    "typescript": "catalog:"
  }
}
```

- [ ] **Step 2: Create the package tsconfig**

Create `packages/intl/tsconfig.json`:

```json
{
  "extends": "@template-cloudflare/config/tsconfig.base.json",
  "compilerOptions": {
    "jsx": "react-jsx",
    "lib": ["ESNext", "DOM", "DOM.Iterable"],
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "noEmit": true,
    "types": []
  },
  "include": ["src/**/*.ts", "src/**/*.tsx"]
}
```

- [ ] **Step 3: Install dependencies**

Run:
```bash
pnpm install
```
Expected: pnpm links the new workspace package and installs `i18next`, `i18next-browser-languagedetector`, `react-i18next`. No errors.

- [ ] **Step 4: Commit**

```bash
git add packages/intl/package.json packages/intl/tsconfig.json pnpm-lock.yaml
git commit -m "feat(intl): scaffold shared i18n package"
```

---

## Task 2: Implement the `@template-cloudflare/intl` core

**Files:**
- Create: `packages/intl/src/types.ts`
- Create: `packages/intl/src/i18n.ts`
- Create: `packages/intl/src/provider.tsx`
- Create: `packages/intl/src/server.ts`
- Create: `packages/intl/src/index.ts`

- [ ] **Step 1: Create the typing helper**

Create `packages/intl/src/types.ts`:

```ts
// Recursive key typing helper (flat keys still benefit from this).
// https://github.com/infinitered/ignite/blob/master/boilerplate/app/i18n/i18n.ts
export type RecursiveKeyOf<TObj extends object> = {
  [TKey in keyof TObj & (string | number)]: RecursiveKeyOfHandleValue<
    TObj[TKey],
    `${TKey}`
  >;
}[keyof TObj & (string | number)];

type RecursiveKeyOfInner<TObj extends object> = {
  [TKey in keyof TObj & (string | number)]: RecursiveKeyOfHandleValue<
    TObj[TKey],
    `['${TKey}']` | `.${TKey}`
  >;
}[keyof TObj & (string | number)];

type RecursiveKeyOfHandleValue<
  TValue,
  Text extends string,
> = TValue extends unknown[]
  ? Text
  : TValue extends object
    ? Text | `${Text}${RecursiveKeyOfInner<TValue>}`
    : Text;
```

- [ ] **Step 2: Create the i18next singleton + init**

Create `packages/intl/src/i18n.ts`:

```ts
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
```

- [ ] **Step 3: Create the provider**

Create `packages/intl/src/provider.tsx`:

```tsx
import type { ReactNode } from "react";
import { I18nextProvider } from "react-i18next";

import i18n from "./i18n";

export function IntlProvider({ children }: { children: ReactNode }) {
  return (
    <I18nextProvider defaultNS="translation" i18n={i18n}>
      {children}
    </I18nextProvider>
  );
}
```

- [ ] **Step 4: Create the server SSR helper**

Create `packages/intl/src/server.ts`:

```ts
import { createIsomorphicFn } from "@tanstack/react-start";
import { getCookie } from "@tanstack/react-start/server";

import i18n, { I18N_COOKIE_NAME } from "./i18n";

/**
 * Reads the locale cookie during SSR and syncs the shared i18n instance so
 * server-rendered translations match what the client will detect from the same
 * cookie. No-op (returns undefined) on the client.
 */
export const setSSRLanguage = createIsomorphicFn().server(async () => {
  const language = getCookie(I18N_COOKIE_NAME) || "en";
  if (i18n.language !== language) {
    await i18n.changeLanguage(language);
  }
  return language;
});
```

- [ ] **Step 5: Create the public barrel**

Create `packages/intl/src/index.ts`:

```ts
export {
  default as i18n,
  initIntl,
  changeLanguage,
  languages,
  I18N_COOKIE_NAME,
} from "./i18n";
export type { Language, IntlResources } from "./i18n";
export { IntlProvider } from "./provider";
export type { RecursiveKeyOf } from "./types";
export { useTranslation, Trans } from "react-i18next";
```

- [ ] **Step 6: Type-check the package**

Run:
```bash
pnpm --filter @template-cloudflare/intl check-types
```
Expected: PASS (no type errors).

- [ ] **Step 7: Commit**

```bash
git add packages/intl/src
git commit -m "feat(intl): implement i18next core, provider, and SSR helper"
```

---

## Task 3: Add web catalogs (en/de), registration, and typed keys

**Files:**
- Modify: `apps/web/package.json` (add intl dependency)
- Create: `apps/web/src/locales/en.ts`
- Create: `apps/web/src/locales/de.ts`
- Create: `apps/web/src/lib/intl.ts`

- [ ] **Step 1: Add the intl package as a web dependency**

Run:
```bash
pnpm --filter web add @template-cloudflare/intl@workspace:*
```
Expected: `apps/web/package.json` gains `"@template-cloudflare/intl": "workspace:*"` under dependencies; lockfile updates.

- [ ] **Step 2: Create the English catalog**

Create `apps/web/src/locales/en.ts`:

```ts
const en = {
  // Navigation
  NAV_HOME: "Home",
  NAV_DASHBOARD: "Dashboard",
  NAV_TODOS: "Todos",

  // User menu
  USER_MENU_SIGN_IN: "Sign In",
  USER_MENU_MY_ACCOUNT: "My Account",
  USER_MENU_SIGN_OUT: "Sign Out",

  // Home
  HOME_API_STATUS: "API Status",
  HOME_STATUS_CHECKING: "Checking...",
  HOME_STATUS_CONNECTED: "Connected",
  HOME_STATUS_DISCONNECTED: "Disconnected",

  // Todos
  TODO_TITLE: "Todo List",
  TODO_DESCRIPTION: "Manage your tasks efficiently",
  TODO_ADD_PLACEHOLDER: "Add a new task...",
  TODO_ADD_BUTTON: "Add",
  TODO_EMPTY: "No todos yet. Add one above!",
  TODO_DELETE_LABEL: "Delete todo",

  // Dashboard
  DASHBOARD_TITLE: "Dashboard",
  DASHBOARD_WELCOME: "Welcome {{name}}",
  DASHBOARD_API: "API: {{message}}",

  // Auth
  AUTH_SIGN_IN_TITLE: "Welcome Back",
  AUTH_SIGN_UP_TITLE: "Create Account",
  AUTH_FIELD_NAME: "Name",
  AUTH_FIELD_EMAIL: "Email",
  AUTH_FIELD_PASSWORD: "Password",
  AUTH_SUBMITTING: "Submitting...",
  AUTH_SIGN_IN_SUBMIT: "Sign In",
  AUTH_SIGN_UP_SUBMIT: "Sign Up",
  AUTH_SWITCH_TO_SIGN_UP: "Need an account? Sign Up",
  AUTH_SWITCH_TO_SIGN_IN: "Already have an account? Sign In",
  AUTH_SIGN_IN_SUCCESS: "Sign in successful",
  AUTH_SIGN_UP_SUCCESS: "Sign up successful",
  AUTH_VALIDATION_NAME_MIN: "Name must be at least 2 characters",
  AUTH_VALIDATION_EMAIL_INVALID: "Invalid email address",
  AUTH_VALIDATION_PASSWORD_MIN: "Password must be at least 8 characters",

  // Language switcher
  LANGUAGE_SWITCHER_LABEL: "Language",
  LANGUAGE_ENGLISH: "English",
  LANGUAGE_GERMAN: "German",

  // Cookie consent
  COOKIE_CONSENT_TITLE: "Cookie settings",
  COOKIE_CONSENT_DESCRIPTION:
    "We use essential cookies to make our app work. With your consent, we also use optional cookies to improve your experience.",
  COOKIE_CONSENT_LEGAL_NOTE: "Read our",
  COOKIE_CONSENT_COOKIE_POLICY: "Cookie Policy",
  COOKIE_CONSENT_AND: "and",
  COOKIE_CONSENT_PRIVACY_POLICY: "Privacy Policy",
  COOKIE_CONSENT_PREF_ESSENTIAL: "Essential",
  COOKIE_CONSENT_PREF_ESSENTIAL_DESC:
    "Required for the app to function. Always on.",
  COOKIE_CONSENT_PREF_ANALYTICS: "Analytics",
  COOKIE_CONSENT_PREF_ANALYTICS_DESC:
    "Helps us measure product usage so we can improve it.",
  COOKIE_CONSENT_PREF_MARKETING: "Marketing",
  COOKIE_CONSENT_PREF_MARKETING_DESC:
    "Used to deliver more relevant content and offers.",
  COOKIE_CONSENT_PREF_REPLAY: "Session replay",
  COOKIE_CONSENT_PREF_REPLAY_DESC:
    "Records anonymized sessions to help us debug issues.",
  COOKIE_CONSENT_REJECT_ALL: "Reject all",
  COOKIE_CONSENT_ACCEPT_ALL: "Accept all",
  COOKIE_CONSENT_SAVE_PREFERENCES: "Save preferences",
  COOKIE_CONSENT_MANAGE_PREFERENCES: "Manage preferences",
} as const;

export default en;
```

- [ ] **Step 3: Create the German catalog**

Create `apps/web/src/locales/de.ts` (every key from `en.ts`, translated):

```ts
import type en from "./en";

const de: Record<keyof typeof en, string> = {
  // Navigation
  NAV_HOME: "Start",
  NAV_DASHBOARD: "Dashboard",
  NAV_TODOS: "Aufgaben",

  // User menu
  USER_MENU_SIGN_IN: "Anmelden",
  USER_MENU_MY_ACCOUNT: "Mein Konto",
  USER_MENU_SIGN_OUT: "Abmelden",

  // Home
  HOME_API_STATUS: "API-Status",
  HOME_STATUS_CHECKING: "Wird geprüft...",
  HOME_STATUS_CONNECTED: "Verbunden",
  HOME_STATUS_DISCONNECTED: "Getrennt",

  // Todos
  TODO_TITLE: "Aufgabenliste",
  TODO_DESCRIPTION: "Verwalten Sie Ihre Aufgaben effizient",
  TODO_ADD_PLACEHOLDER: "Neue Aufgabe hinzufügen...",
  TODO_ADD_BUTTON: "Hinzufügen",
  TODO_EMPTY: "Noch keine Aufgaben. Fügen Sie oben eine hinzu!",
  TODO_DELETE_LABEL: "Aufgabe löschen",

  // Dashboard
  DASHBOARD_TITLE: "Dashboard",
  DASHBOARD_WELCOME: "Willkommen {{name}}",
  DASHBOARD_API: "API: {{message}}",

  // Auth
  AUTH_SIGN_IN_TITLE: "Willkommen zurück",
  AUTH_SIGN_UP_TITLE: "Konto erstellen",
  AUTH_FIELD_NAME: "Name",
  AUTH_FIELD_EMAIL: "E-Mail",
  AUTH_FIELD_PASSWORD: "Passwort",
  AUTH_SUBMITTING: "Wird gesendet...",
  AUTH_SIGN_IN_SUBMIT: "Anmelden",
  AUTH_SIGN_UP_SUBMIT: "Registrieren",
  AUTH_SWITCH_TO_SIGN_UP: "Noch kein Konto? Registrieren",
  AUTH_SWITCH_TO_SIGN_IN: "Bereits ein Konto? Anmelden",
  AUTH_SIGN_IN_SUCCESS: "Anmeldung erfolgreich",
  AUTH_SIGN_UP_SUCCESS: "Registrierung erfolgreich",
  AUTH_VALIDATION_NAME_MIN: "Name muss mindestens 2 Zeichen lang sein",
  AUTH_VALIDATION_EMAIL_INVALID: "Ungültige E-Mail-Adresse",
  AUTH_VALIDATION_PASSWORD_MIN: "Passwort muss mindestens 8 Zeichen lang sein",

  // Language switcher
  LANGUAGE_SWITCHER_LABEL: "Sprache",
  LANGUAGE_ENGLISH: "Englisch",
  LANGUAGE_GERMAN: "Deutsch",

  // Cookie consent
  COOKIE_CONSENT_TITLE: "Cookie-Einstellungen",
  COOKIE_CONSENT_DESCRIPTION:
    "Wir verwenden notwendige Cookies, damit unsere App funktioniert. Mit Ihrer Zustimmung verwenden wir auch optionale Cookies, um Ihr Erlebnis zu verbessern.",
  COOKIE_CONSENT_LEGAL_NOTE: "Lesen Sie unsere",
  COOKIE_CONSENT_COOKIE_POLICY: "Cookie-Richtlinie",
  COOKIE_CONSENT_AND: "und",
  COOKIE_CONSENT_PRIVACY_POLICY: "Datenschutzerklärung",
  COOKIE_CONSENT_PREF_ESSENTIAL: "Notwendig",
  COOKIE_CONSENT_PREF_ESSENTIAL_DESC:
    "Erforderlich, damit die App funktioniert. Immer aktiv.",
  COOKIE_CONSENT_PREF_ANALYTICS: "Analyse",
  COOKIE_CONSENT_PREF_ANALYTICS_DESC:
    "Hilft uns, die Nutzung zu messen, um das Produkt zu verbessern.",
  COOKIE_CONSENT_PREF_MARKETING: "Marketing",
  COOKIE_CONSENT_PREF_MARKETING_DESC:
    "Wird verwendet, um relevantere Inhalte und Angebote bereitzustellen.",
  COOKIE_CONSENT_PREF_REPLAY: "Session-Replay",
  COOKIE_CONSENT_PREF_REPLAY_DESC:
    "Zeichnet anonymisierte Sitzungen auf, um Fehler zu beheben.",
  COOKIE_CONSENT_REJECT_ALL: "Alle ablehnen",
  COOKIE_CONSENT_ACCEPT_ALL: "Alle akzeptieren",
  COOKIE_CONSENT_SAVE_PREFERENCES: "Einstellungen speichern",
  COOKIE_CONSENT_MANAGE_PREFERENCES: "Einstellungen verwalten",
};

export default de;
```

Note: typing `de` as `Record<keyof typeof en, string>` makes a missing key a compile-time error — German parity is enforced by `tsc`.

- [ ] **Step 4: Register catalogs + declare typed keys**

Create `apps/web/src/lib/intl.ts`:

```ts
import { initIntl } from "@template-cloudflare/intl";

import de from "@/locales/de";
import en from "@/locales/en";

export const resources = {
  en: { translation: en },
  de: { translation: de },
} as const;

initIntl(resources);

declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "translation";
    resources: {
      translation: typeof en;
    };
  }
}

declare module "react-i18next" {
  interface CustomTypeOptions {
    defaultNS: "translation";
    resources: {
      translation: typeof en;
    };
  }
}
```

- [ ] **Step 5: Type-check the web app**

Run:
```bash
pnpm --filter web check-types
```
Expected: PASS. (If a key is missing in `de.ts`, this fails with a `Record` index error — add the key.)

- [ ] **Step 6: Commit**

```bash
git add apps/web/package.json apps/web/src/locales/en.ts apps/web/src/locales/de.ts apps/web/src/lib/intl.ts pnpm-lock.yaml
git commit -m "feat(web): add en/de catalogs, registration, and typed i18n keys"
```

---

## Task 4: Cookie consent storage module (TDD)

**Files:**
- Create: `apps/web/vitest.config.ts`
- Modify: `apps/web/package.json` (add vitest + test script)
- Create: `apps/web/src/lib/consent/cookie-consent.test.ts`
- Create: `apps/web/src/lib/consent/cookie-consent.ts`

- [ ] **Step 1: Add vitest tooling**

Run:
```bash
pnpm --filter web add -D vitest@^3
```
Expected: `vitest` added to `apps/web` devDependencies (jsdom and testing-library are already present).

- [ ] **Step 2: Create the vitest config**

Create `apps/web/vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
  },
});
```

- [ ] **Step 3: Add the test script**

In `apps/web/package.json`, add to the `"scripts"` block:

```json
    "test": "vitest run",
```

(Place it next to the existing scripts; keep valid JSON with commas.)

- [ ] **Step 4: Write the failing tests**

Create `apps/web/src/lib/consent/cookie-consent.test.ts`:

```ts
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

    window.localStorage.setItem(
      COOKIE_CONSENT_STORAGE_KEY,
      JSON.stringify({ version: 99 }),
    );
    expect(readCookieConsent()).toBeNull();
  });
});
```

- [ ] **Step 5: Run tests to verify they fail**

Run:
```bash
pnpm --filter web test
```
Expected: FAIL — cannot resolve `./cookie-consent` (module not created yet).

- [ ] **Step 6: Implement the storage module**

Create `apps/web/src/lib/consent/cookie-consent.ts`:

```ts
export const COOKIE_CONSENT_STORAGE_KEY = "template_cloudflare_cookie_consent_v1";
export const COOKIE_CONSENT_UPDATED_EVENT =
  "template-cloudflare:cookie-consent-updated";

export type CookieConsentDecision = "accept_all" | "reject_all" | "preferences";

export type CookieConsentPreferences = {
  essential: true;
  analytics: boolean;
  marketing: boolean;
  replay: boolean;
};

export type CookieConsentState = {
  version: 1;
  decision: CookieConsentDecision;
  updatedAt: string;
  preferences: CookieConsentPreferences;
};

const DEFAULT_PREFERENCES: CookieConsentPreferences = {
  essential: true,
  analytics: false,
  marketing: false,
  replay: false,
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isConsentDecision(value: unknown): value is CookieConsentDecision {
  return (
    value === "accept_all" || value === "reject_all" || value === "preferences"
  );
}

function parseStoredConsent(raw: string | null): CookieConsentState | null {
  if (raw === null) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(raw);

    if (!isObject(parsed) || parsed.version !== 1) {
      return null;
    }

    if (!isObject(parsed.preferences)) {
      return null;
    }

    const { preferences } = parsed;

    if (
      typeof preferences.analytics !== "boolean" ||
      typeof preferences.marketing !== "boolean" ||
      typeof preferences.replay !== "boolean" ||
      !isConsentDecision(parsed.decision)
    ) {
      return null;
    }

    return {
      version: 1,
      decision: parsed.decision,
      updatedAt:
        typeof parsed.updatedAt === "string"
          ? parsed.updatedAt
          : new Date().toISOString(),
      preferences: {
        essential: true,
        analytics: preferences.analytics,
        marketing: preferences.marketing,
        replay: preferences.replay,
      },
    };
  } catch {
    return null;
  }
}

export function buildCookieConsent(
  decision: CookieConsentDecision,
  overrides?: Partial<Omit<CookieConsentPreferences, "essential">>,
): CookieConsentState {
  return {
    version: 1,
    decision,
    updatedAt: new Date().toISOString(),
    preferences: {
      ...DEFAULT_PREFERENCES,
      ...overrides,
      essential: true,
    },
  };
}

export function readCookieConsent(): CookieConsentState | null {
  if (typeof window === "undefined") {
    return null;
  }

  return parseStoredConsent(
    window.localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY),
  );
}

export function saveCookieConsent(consent: CookieConsentState): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(
    COOKIE_CONSENT_STORAGE_KEY,
    JSON.stringify(consent),
  );
  window.dispatchEvent(
    new CustomEvent(COOKIE_CONSENT_UPDATED_EVENT, { detail: consent }),
  );
}
```

- [ ] **Step 7: Run tests to verify they pass**

Run:
```bash
pnpm --filter web test
```
Expected: PASS (all 5 tests green).

- [ ] **Step 8: Commit**

```bash
git add apps/web/vitest.config.ts apps/web/package.json apps/web/src/lib/consent/cookie-consent.ts apps/web/src/lib/consent/cookie-consent.test.ts pnpm-lock.yaml
git commit -m "feat(web): add cookie consent storage module with tests"
```

---

## Task 5: Cookie consent context + hooks

**Files:**
- Create: `apps/web/src/lib/consent/cookie-consent-context.tsx`

- [ ] **Step 1: Implement the provider and hooks**

Create `apps/web/src/lib/consent/cookie-consent-context.tsx`:

```tsx
import type { ReactNode } from "react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  buildCookieConsent,
  COOKIE_CONSENT_STORAGE_KEY,
  COOKIE_CONSENT_UPDATED_EVENT,
  type CookieConsentPreferences,
  type CookieConsentState,
  readCookieConsent,
  saveCookieConsent,
} from "@/lib/consent/cookie-consent";

type CookieConsentContextValue = {
  consent: CookieConsentState | null;
  isLoaded: boolean;
  hasDecision: boolean;
  canLoadAnalytics: boolean;
  canLoadMarketing: boolean;
  canLoadReplay: boolean;
  acceptAll: () => void;
  rejectAll: () => void;
  savePreferences: (
    preferences: Partial<Omit<CookieConsentPreferences, "essential">>,
  ) => void;
};

const CookieConsentContext = createContext<CookieConsentContextValue | null>(
  null,
);

export function CookieConsentProvider({ children }: { children: ReactNode }) {
  const [consent, setConsent] = useState<CookieConsentState | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  const applyConsent = useCallback((nextConsent: CookieConsentState) => {
    saveCookieConsent(nextConsent);
    setConsent(nextConsent);
  }, []);

  const acceptAll = useCallback(() => {
    applyConsent(
      buildCookieConsent("accept_all", {
        analytics: true,
        marketing: true,
        replay: true,
      }),
    );
  }, [applyConsent]);

  const rejectAll = useCallback(() => {
    applyConsent(
      buildCookieConsent("reject_all", {
        analytics: false,
        marketing: false,
        replay: false,
      }),
    );
  }, [applyConsent]);

  const savePreferences = useCallback(
    (preferences: Partial<Omit<CookieConsentPreferences, "essential">>) => {
      applyConsent(
        buildCookieConsent("preferences", {
          analytics: preferences.analytics ?? false,
          marketing: preferences.marketing ?? false,
          replay: preferences.replay ?? false,
        }),
      );
    },
    [applyConsent],
  );

  useEffect(() => {
    const syncConsent = () => {
      setConsent(readCookieConsent());
      setIsLoaded(true);
    };

    syncConsent();

    const onStorage = (event: StorageEvent) => {
      if (event.key === COOKIE_CONSENT_STORAGE_KEY) {
        syncConsent();
      }
    };

    const onConsentUpdate = () => {
      syncConsent();
    };

    window.addEventListener("storage", onStorage);
    window.addEventListener(COOKIE_CONSENT_UPDATED_EVENT, onConsentUpdate);

    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(COOKIE_CONSENT_UPDATED_EVENT, onConsentUpdate);
    };
  }, []);

  const value = useMemo<CookieConsentContextValue>(
    () => ({
      consent,
      isLoaded,
      hasDecision: consent !== null,
      canLoadAnalytics: consent?.preferences.analytics ?? false,
      canLoadMarketing: consent?.preferences.marketing ?? false,
      canLoadReplay: consent?.preferences.replay ?? false,
      acceptAll,
      rejectAll,
      savePreferences,
    }),
    [consent, isLoaded, acceptAll, rejectAll, savePreferences],
  );

  return (
    <CookieConsentContext.Provider value={value}>
      {children}
    </CookieConsentContext.Provider>
  );
}

export function useCookieConsent() {
  const context = useContext(CookieConsentContext);

  if (context === null) {
    throw new Error(
      "useCookieConsent must be used within CookieConsentProvider",
    );
  }

  return context;
}

function noop() {
  // Intentionally empty.
}

export function useCookieConsentOptional(): CookieConsentContextValue {
  const context = useContext(CookieConsentContext);

  if (context === null) {
    return {
      consent: null,
      isLoaded: false,
      hasDecision: false,
      canLoadAnalytics: false,
      canLoadMarketing: false,
      canLoadReplay: false,
      acceptAll: noop,
      rejectAll: noop,
      savePreferences: noop,
    };
  }

  return context;
}
```

- [ ] **Step 2: Type-check**

Run:
```bash
pnpm --filter web check-types
```
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/lib/consent/cookie-consent-context.tsx
git commit -m "feat(web): add cookie consent context and hooks"
```

---

## Task 6: Cookie consent banner

**Files:**
- Create: `apps/web/src/lib/consent/cookie-consent-banner.tsx`

- [ ] **Step 1: Implement the banner**

Create `apps/web/src/lib/consent/cookie-consent-banner.tsx`:

```tsx
import { useTranslation } from "@template-cloudflare/intl";
import { Button } from "@template-cloudflare/ui/components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@template-cloudflare/ui/components/card";
import { Switch } from "@template-cloudflare/ui/components/switch";
import { cn } from "@template-cloudflare/ui/lib/utils";
import { Cookie } from "lucide-react";
import { useState } from "react";

import { useCookieConsent } from "@/lib/consent/cookie-consent-context";

type ConsentPreferences = {
  analytics: boolean;
  marketing: boolean;
  replay: boolean;
};

type CookieConsentBannerProps = {
  variant?: "default" | "small" | "mini";
  className?: string;
  cookiePolicyHref?: string;
  privacyPolicyHref?: string;
  showManagePreferences?: boolean;
};

const DEFAULT_PREFERENCES: ConsentPreferences = {
  analytics: false,
  marketing: false,
  replay: false,
};

function PreferenceRow({
  title,
  description,
  checked,
  onCheckedChange,
  disabled = false,
}: {
  title: string;
  description: string;
  checked: boolean;
  onCheckedChange?: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-md border p-3">
      <div className="space-y-1">
        <p className="font-medium text-sm leading-none">{title}</p>
        <p className="text-muted-foreground text-xs">{description}</p>
      </div>
      <Switch
        aria-label={title}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onCheckedChange}
      />
    </div>
  );
}

export function CookieConsentBanner({
  variant = "small",
  className,
  cookiePolicyHref = "/privacy#cookie-policy",
  privacyPolicyHref = "/privacy",
  showManagePreferences = true,
}: CookieConsentBannerProps) {
  const { t } = useTranslation();
  const [isManagingPreferences, setIsManagingPreferences] = useState(false);
  const [preferences, setPreferences] =
    useState<ConsentPreferences>(DEFAULT_PREFERENCES);
  const { acceptAll, hasDecision, isLoaded, rejectAll, savePreferences } =
    useCookieConsent();

  if (!isLoaded || hasDecision) {
    return null;
  }

  const widthClass = variant === "mini" ? "sm:max-w-lg" : "sm:max-w-2xl";

  return (
    <div
      className={cn(
        "pointer-events-none fixed right-0 bottom-0 left-0 z-50 p-3 sm:right-auto sm:bottom-4 sm:left-4 sm:w-full",
        widthClass,
        className,
      )}
    >
      <Card className="pointer-events-auto border shadow-lg">
        <CardHeader className="space-y-2 pb-3">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-base sm:text-lg">
              {t("COOKIE_CONSENT_TITLE")}
            </CardTitle>
            <Cookie aria-hidden="true" className="h-4 w-4 sm:h-5 sm:w-5" />
          </div>
          <CardDescription className="text-sm leading-relaxed">
            {t("COOKIE_CONSENT_DESCRIPTION")}
          </CardDescription>
          <p className="text-muted-foreground text-xs leading-relaxed">
            {t("COOKIE_CONSENT_LEGAL_NOTE")}{" "}
            <a
              className="text-primary underline underline-offset-4 hover:no-underline"
              href={cookiePolicyHref}
            >
              {t("COOKIE_CONSENT_COOKIE_POLICY")}
            </a>{" "}
            {t("COOKIE_CONSENT_AND")}{" "}
            <a
              className="text-primary underline underline-offset-4 hover:no-underline"
              href={privacyPolicyHref}
            >
              {t("COOKIE_CONSENT_PRIVACY_POLICY")}
            </a>
            .
          </p>
        </CardHeader>

        {showManagePreferences && isManagingPreferences ? (
          <CardContent className="space-y-3 pt-0">
            <PreferenceRow
              checked={true}
              description={t("COOKIE_CONSENT_PREF_ESSENTIAL_DESC")}
              disabled={true}
              title={t("COOKIE_CONSENT_PREF_ESSENTIAL")}
            />
            <PreferenceRow
              checked={preferences.analytics}
              description={t("COOKIE_CONSENT_PREF_ANALYTICS_DESC")}
              onCheckedChange={(checked) => {
                setPreferences((current) => ({
                  ...current,
                  analytics: checked,
                }));
              }}
              title={t("COOKIE_CONSENT_PREF_ANALYTICS")}
            />
            <PreferenceRow
              checked={preferences.marketing}
              description={t("COOKIE_CONSENT_PREF_MARKETING_DESC")}
              onCheckedChange={(checked) => {
                setPreferences((current) => ({
                  ...current,
                  marketing: checked,
                }));
              }}
              title={t("COOKIE_CONSENT_PREF_MARKETING")}
            />
            <PreferenceRow
              checked={preferences.replay}
              description={t("COOKIE_CONSENT_PREF_REPLAY_DESC")}
              onCheckedChange={(checked) => {
                setPreferences((current) => ({ ...current, replay: checked }));
              }}
              title={t("COOKIE_CONSENT_PREF_REPLAY")}
            />
          </CardContent>
        ) : null}

        <CardFooter className="flex flex-col gap-2 sm:flex-row">
          <Button
            className="w-full sm:flex-1"
            onClick={rejectAll}
            type="button"
            variant="outline"
          >
            {t("COOKIE_CONSENT_REJECT_ALL")}
          </Button>
          <Button
            className="w-full sm:flex-1"
            onClick={acceptAll}
            type="button"
            variant="outline"
          >
            {t("COOKIE_CONSENT_ACCEPT_ALL")}
          </Button>
          {showManagePreferences ? (
            isManagingPreferences ? (
              <Button
                className="w-full sm:flex-1"
                onClick={() => {
                  savePreferences(preferences);
                }}
                type="button"
              >
                {t("COOKIE_CONSENT_SAVE_PREFERENCES")}
              </Button>
            ) : (
              <Button
                className="w-full sm:flex-1"
                onClick={() => {
                  setIsManagingPreferences(true);
                }}
                type="button"
                variant="outline"
              >
                {t("COOKIE_CONSENT_MANAGE_PREFERENCES")}
              </Button>
            )
          ) : null}
        </CardFooter>
      </Card>
    </div>
  );
}
```

- [ ] **Step 2: Type-check**

Run:
```bash
pnpm --filter web check-types
```
Expected: PASS. If `Switch`/`Card` import paths error, confirm the components exist at `packages/ui/src/components/switch.tsx` and `card.tsx` (they do).

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/lib/consent/cookie-consent-banner.tsx
git commit -m "feat(web): add cookie consent banner"
```

---

## Task 7: Consent-aware analytics scaffold

**Files:**
- Create: `apps/web/src/lib/consent/consent-aware.tsx`

- [ ] **Step 1: Implement the gated scaffold**

Create `apps/web/src/lib/consent/consent-aware.tsx`:

```tsx
import { useCookieConsentOptional } from "@/lib/consent/cookie-consent-context";

export { CookieConsentBanner } from "@/lib/consent/cookie-consent-banner";

/**
 * Gates analytics on the user's consent. The concrete provider is intentionally
 * not wired yet — when a provider is chosen (Cloudflare Web Analytics / PostHog),
 * mount it where the TODO is and remove the trailing `return null`.
 */
export function ConsentAwareAnalytics() {
  const { canLoadAnalytics } = useCookieConsentOptional();

  if (!canLoadAnalytics) {
    return null;
  }

  // TODO: plug analytics provider here (Cloudflare Web Analytics / PostHog).
  return null;
}

export function ConsentAwareMarketing() {
  const { canLoadMarketing } = useCookieConsentOptional();

  if (!canLoadMarketing) {
    return null;
  }

  // TODO: plug marketing pixels/tags here.
  return null;
}

export function ConsentAwareReplay() {
  const { canLoadReplay } = useCookieConsentOptional();

  if (!canLoadReplay) {
    return null;
  }

  // TODO: plug session replay here.
  return null;
}
```

- [ ] **Step 2: Type-check**

Run:
```bash
pnpm --filter web check-types
```
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/lib/consent/consent-aware.tsx
git commit -m "feat(web): add consent-aware analytics scaffold"
```

---

## Task 8: Language switcher component

**Files:**
- Create: `apps/web/src/components/language-switcher.tsx`

- [ ] **Step 1: Implement the switcher**

Create `apps/web/src/components/language-switcher.tsx`:

```tsx
import { changeLanguage, languages, useTranslation } from "@template-cloudflare/intl";
import { Button } from "@template-cloudflare/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@template-cloudflare/ui/components/dropdown-menu";
import { Languages } from "lucide-react";

const LANGUAGE_LABEL_KEYS = {
  en: "LANGUAGE_ENGLISH",
  de: "LANGUAGE_GERMAN",
} as const;

export default function LanguageSwitcher() {
  const { t, i18n } = useTranslation();
  const current = i18n.resolvedLanguage === "de" ? "de" : "en";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button size="sm" variant="outline" />}
        aria-label={t("LANGUAGE_SWITCHER_LABEL")}
      >
        <Languages className="mr-1 h-4 w-4" />
        {t(LANGUAGE_LABEL_KEYS[current])}
      </DropdownMenuTrigger>
      <DropdownMenuContent className="bg-card">
        {languages.map((lng) => (
          <DropdownMenuItem
            key={lng}
            onClick={() => {
              void changeLanguage(lng);
            }}
          >
            {t(LANGUAGE_LABEL_KEYS[lng])}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
```

- [ ] **Step 2: Type-check**

Run:
```bash
pnpm --filter web check-types
```
Expected: PASS. (`languages` is typed `readonly ["en","de"]`, so `LANGUAGE_LABEL_KEYS[lng]` is a valid key.)

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/components/language-switcher.tsx
git commit -m "feat(web): add language switcher"
```

---

## Task 9: Wire the root route

**Files:**
- Modify: `apps/web/src/routes/__root.tsx`

- [ ] **Step 1: Replace the root route file**

Replace the full contents of `apps/web/src/routes/__root.tsx` with:

```tsx
import type { QueryClient } from "@tanstack/react-query";
import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRouteWithContext,
} from "@tanstack/react-router";
import { createMiddleware } from "@tanstack/react-start";
import { IntlProvider } from "@template-cloudflare/intl";
import { setSSRLanguage } from "@template-cloudflare/intl/server";
import { Toaster } from "@template-cloudflare/ui/components/sonner";
import { evlogErrorHandler } from "evlog/nitro/v3";
import { lazy } from "react";

import type { orpc } from "@/utils/orpc";

import { ConsentAwareAnalytics } from "@/lib/consent/consent-aware";
import { CookieConsentBanner } from "@/lib/consent/cookie-consent-banner";
import { CookieConsentProvider } from "@/lib/consent/cookie-consent-context";
import "@/lib/intl";

import Header from "../components/header";

import appCss from "../index.css?url";

export interface RouterAppContext {
  orpc: typeof orpc;
  queryClient: QueryClient;
}

const TanStackDevtools = import.meta.env.DEV
  ? lazy(() =>
      import("@tanstack/react-devtools").then((m) => ({
        default: m.TanStackDevtools,
      })),
    )
  : () => null;

const ReactQueryDevtoolsPanel = import.meta.env.DEV
  ? lazy(() =>
      import("@tanstack/react-query-devtools").then((m) => ({
        default: m.ReactQueryDevtoolsPanel,
      })),
    )
  : () => null;

const TanStackRouterDevtoolsPanel = import.meta.env.DEV
  ? lazy(() =>
      import("@tanstack/react-router-devtools").then((m) => ({
        default: m.TanStackRouterDevtoolsPanel,
      })),
    )
  : () => null;

export const Route = createRootRouteWithContext<RouterAppContext>()({
  server: {
    middleware: [createMiddleware().server(evlogErrorHandler)],
  },

  beforeLoad: async () => {
    const lang = await setSSRLanguage();
    return { lang };
  },

  head: () => ({
    meta: [
      {
        charSet: "utf-8",
      },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1",
      },
      {
        title: "My App",
      },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
    ],
  }),

  component: RootDocument,
});

function RootDocument() {
  const { lang } = Route.useRouteContext();

  return (
    <html lang={lang ?? "en"} className="dark">
      <head>
        <HeadContent />
      </head>
      <body>
        <IntlProvider>
          <CookieConsentProvider>
            <div className="grid h-svh grid-rows-[auto_1fr]">
              <Header />
              <Outlet />
            </div>
            <Toaster richColors />
            <CookieConsentBanner variant="small" />

            {import.meta.env.DEV && (
              <TanStackDevtools
                config={{ defaultOpen: false }}
                eventBusConfig={{ connectToServerBus: true }}
                plugins={[
                  { name: "Tanstack Query", render: <ReactQueryDevtoolsPanel /> },
                  { name: "Tanstack Router", render: <TanStackRouterDevtoolsPanel /> },
                ]}
              />
            )}
            <Scripts />
            <ConsentAwareAnalytics />
          </CookieConsentProvider>
        </IntlProvider>
      </body>
    </html>
  );
}
```

- [ ] **Step 2: Type-check**

Run:
```bash
pnpm --filter web check-types
```
Expected: PASS. If `Route.useRouteContext()` does not include `lang`, ensure the `beforeLoad` returns `{ lang }` exactly as above.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/routes/__root.tsx
git commit -m "feat(web): wire i18n + cookie consent providers into root"
```

---

## Task 10: Retrofit header and user menu

**Files:**
- Modify: `apps/web/src/components/header.tsx`
- Modify: `apps/web/src/components/user-menu.tsx`

- [ ] **Step 1: Replace the header**

Replace the full contents of `apps/web/src/components/header.tsx` with:

```tsx
import { useTranslation } from "@template-cloudflare/intl";
import { Link } from "@tanstack/react-router";

import LanguageSwitcher from "./language-switcher";
import UserMenu from "./user-menu";

export default function Header() {
  const { t } = useTranslation();

  const links = [
    { to: "/", label: t("NAV_HOME") },
    { to: "/dashboard", label: t("NAV_DASHBOARD") },
    { to: "/todos", label: t("NAV_TODOS") },
  ] as const;

  return (
    <div>
      <div className="flex flex-row items-center justify-between px-2 py-1">
        <nav className="flex gap-4 text-lg">
          {links.map(({ to, label }) => {
            return (
              <Link key={to} to={to}>
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          <UserMenu />
        </div>
      </div>
      <hr />
    </div>
  );
}
```

- [ ] **Step 2: Replace the user menu**

Replace the full contents of `apps/web/src/components/user-menu.tsx` with:

```tsx
import { useTranslation } from "@template-cloudflare/intl";
import { Link, useNavigate } from "@tanstack/react-router";
import { Button } from "@template-cloudflare/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@template-cloudflare/ui/components/dropdown-menu";
import { Skeleton } from "@template-cloudflare/ui/components/skeleton";

import { authClient } from "@/lib/auth-client";

export default function UserMenu() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: session, isPending } = authClient.useSession();

  if (isPending) {
    return <Skeleton className="h-9 w-24" />;
  }

  if (!session) {
    return (
      <Link to="/login">
        <Button variant="outline">{t("USER_MENU_SIGN_IN")}</Button>
      </Link>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" />}>
        {session.user.name}
      </DropdownMenuTrigger>
      <DropdownMenuContent className="bg-card">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t("USER_MENU_MY_ACCOUNT")}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem>{session.user.email}</DropdownMenuItem>
          <DropdownMenuItem
            variant="destructive"
            onClick={() => {
              authClient.signOut({
                fetchOptions: {
                  onSuccess: () => {
                    navigate({
                      to: "/",
                    });
                  },
                },
              });
            }}
          >
            {t("USER_MENU_SIGN_OUT")}
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
```

- [ ] **Step 3: Type-check**

Run:
```bash
pnpm --filter web check-types
```
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/components/header.tsx apps/web/src/components/user-menu.tsx
git commit -m "feat(web): i18n header nav, language switcher, and user menu"
```

---

## Task 11: Retrofit screens (home, todos, dashboard, auth forms)

**Files:**
- Modify: `apps/web/src/routes/index.tsx`
- Modify: `apps/web/src/routes/todos.tsx`
- Modify: `apps/web/src/routes/_auth/dashboard.tsx`
- Modify: `apps/web/src/components/sign-in-form.tsx`
- Modify: `apps/web/src/components/sign-up-form.tsx`

- [ ] **Step 1: Retrofit the home route**

In `apps/web/src/routes/index.tsx`:

Add the import after the existing imports:
```tsx
import { useTranslation } from "@template-cloudflare/intl";
```

Replace the `HomeComponent` function body (keep `TITLE_TEXT` as-is) with:
```tsx
function HomeComponent() {
  const { t } = useTranslation();
  const healthCheck = useQuery(orpc.healthCheck.queryOptions());

  return (
    <div className="container mx-auto max-w-3xl px-4 py-2">
      <pre className="overflow-x-auto font-mono text-sm">{TITLE_TEXT}</pre>
      <div className="grid gap-6">
        <section className="rounded-lg border p-4">
          <h2 className="mb-2 font-medium">{t("HOME_API_STATUS")}</h2>
          <div className="flex items-center gap-2">
            <div
              className={`h-2 w-2 rounded-full ${healthCheck.data ? "bg-green-500" : "bg-red-500"}`}
            />
            <span className="text-muted-foreground text-sm">
              {healthCheck.isLoading
                ? t("HOME_STATUS_CHECKING")
                : healthCheck.data
                  ? t("HOME_STATUS_CONNECTED")
                  : t("HOME_STATUS_DISCONNECTED")}
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Retrofit the todos route**

In `apps/web/src/routes/todos.tsx`:

Add the import after the existing imports:
```tsx
import { useTranslation } from "@template-cloudflare/intl";
```

Inside `TodosRoute`, add as the first line of the component body:
```tsx
  const { t } = useTranslation();
```

Then replace the literal strings in the JSX as follows:
- `<CardTitle>Todo List</CardTitle>` → `<CardTitle>{t("TODO_TITLE")}</CardTitle>`
- `<CardDescription>Manage your tasks efficiently</CardDescription>` → `<CardDescription>{t("TODO_DESCRIPTION")}</CardDescription>`
- `placeholder="Add a new task..."` → `placeholder={t("TODO_ADD_PLACEHOLDER")}`
- The add button content `: "Add"}` → `: t("TODO_ADD_BUTTON")}` (i.e. `{createMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t("TODO_ADD_BUTTON")}`)
- `<p className="py-4 text-center">No todos yet. Add one above!</p>` → `<p className="py-4 text-center">{t("TODO_EMPTY")}</p>`
- `aria-label="Delete todo"` → `aria-label={t("TODO_DELETE_LABEL")}`

- [ ] **Step 3: Retrofit the dashboard route**

Replace the full contents of `apps/web/src/routes/_auth/dashboard.tsx` with:

```tsx
import { useTranslation } from "@template-cloudflare/intl";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { orpc } from "@/utils/orpc";

export const Route = createFileRoute("/_auth/dashboard")({
  component: RouteComponent,
});

function RouteComponent() {
  const { t } = useTranslation();
  const { session } = Route.useRouteContext();

  const privateData = useQuery(orpc.privateData.queryOptions());

  return (
    <div>
      <h1>{t("DASHBOARD_TITLE")}</h1>
      <p>{t("DASHBOARD_WELCOME", { name: session?.user.name ?? "" })}</p>
      <p>{t("DASHBOARD_API", { message: privateData.data?.message ?? "" })}</p>
    </div>
  );
}
```

- [ ] **Step 4: Retrofit the sign-in form**

In `apps/web/src/components/sign-in-form.tsx`:

Add the import after the existing imports:
```tsx
import { useTranslation } from "@template-cloudflare/intl";
```

Add as the first line inside `SignInForm`:
```tsx
  const { t } = useTranslation();
```

Then make these replacements:
- Validators:
  ```tsx
      onSubmit: z.object({
        email: z.email(t("AUTH_VALIDATION_EMAIL_INVALID")),
        password: z.string().min(8, t("AUTH_VALIDATION_PASSWORD_MIN")),
      }),
  ```
- Success toast: `toast.success("Sign in successful");` → `toast.success(t("AUTH_SIGN_IN_SUCCESS"));`
- Heading: `Welcome Back` → `{t("AUTH_SIGN_IN_TITLE")}`
- Email label: `<Label htmlFor={field.name}>Email</Label>` → `<Label htmlFor={field.name}>{t("AUTH_FIELD_EMAIL")}</Label>`
- Password label: `<Label htmlFor={field.name}>Password</Label>` → `<Label htmlFor={field.name}>{t("AUTH_FIELD_PASSWORD")}</Label>`
- Submit button: `{isSubmitting ? "Submitting..." : "Sign In"}` → `{isSubmitting ? t("AUTH_SUBMITTING") : t("AUTH_SIGN_IN_SUBMIT")}`
- Switch button text: `Need an account? Sign Up` → `{t("AUTH_SWITCH_TO_SIGN_UP")}`

- [ ] **Step 5: Retrofit the sign-up form**

In `apps/web/src/components/sign-up-form.tsx`:

Add the import after the existing imports:
```tsx
import { useTranslation } from "@template-cloudflare/intl";
```

Add as the first line inside `SignUpForm`:
```tsx
  const { t } = useTranslation();
```

Then make these replacements:
- Validators:
  ```tsx
      onSubmit: z.object({
        name: z.string().min(2, t("AUTH_VALIDATION_NAME_MIN")),
        email: z.email(t("AUTH_VALIDATION_EMAIL_INVALID")),
        password: z.string().min(8, t("AUTH_VALIDATION_PASSWORD_MIN")),
      }),
  ```
- Success toast: `toast.success("Sign up successful");` → `toast.success(t("AUTH_SIGN_UP_SUCCESS"));`
- Heading: `Create Account` → `{t("AUTH_SIGN_UP_TITLE")}`
- Name label: `<Label htmlFor={field.name}>Name</Label>` → `<Label htmlFor={field.name}>{t("AUTH_FIELD_NAME")}</Label>`
- Email label: `<Label htmlFor={field.name}>Email</Label>` → `<Label htmlFor={field.name}>{t("AUTH_FIELD_EMAIL")}</Label>`
- Password label: `<Label htmlFor={field.name}>Password</Label>` → `<Label htmlFor={field.name}>{t("AUTH_FIELD_PASSWORD")}</Label>`
- Submit button: `{isSubmitting ? "Submitting..." : "Sign Up"}` → `{isSubmitting ? t("AUTH_SUBMITTING") : t("AUTH_SIGN_UP_SUBMIT")}`
- Switch button text: `Already have an account? Sign In` → `{t("AUTH_SWITCH_TO_SIGN_IN")}`

- [ ] **Step 6: Type-check**

Run:
```bash
pnpm --filter web check-types
```
Expected: PASS. Any `t("...")` typo is a compile error here — fix by matching a key in `en.ts`.

- [ ] **Step 7: Commit**

```bash
git add apps/web/src/routes/index.tsx apps/web/src/routes/todos.tsx apps/web/src/routes/_auth/dashboard.tsx apps/web/src/components/sign-in-form.tsx apps/web/src/components/sign-up-form.tsx
git commit -m "feat(web): retrofit screens with i18n keys"
```

---

## Task 12: Locale parity test + full verification

**Files:**
- Create: `apps/web/src/locales/locales.test.ts`

- [ ] **Step 1: Write the key-parity test**

Create `apps/web/src/locales/locales.test.ts`:

```ts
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
});
```

- [ ] **Step 2: Run the test suite**

Run:
```bash
pnpm --filter web test
```
Expected: PASS (cookie-consent tests + locale parity tests all green).

- [ ] **Step 3: Type-check the whole workspace**

Run:
```bash
pnpm check-types
```
Expected: PASS for all packages (`@template-cloudflare/intl`, `web`, and others).

- [ ] **Step 4: Build the web app**

Run:
```bash
pnpm --filter web build
```
Expected: build completes without errors (Cloudflare Workers bundle).

- [ ] **Step 5: Manual smoke test**

Run:
```bash
pnpm --filter web dev
```
Verify in the browser:
- First visit shows the cookie banner bottom-left; "Accept all"/"Reject all"/"Manage preferences" work and the banner disappears after a decision.
- The language switcher in the header toggles en ↔ de; nav labels, home status, todos, and auth forms all change language.
- Reloading the page keeps the selected language (cookie persisted) with no flash of the wrong language.
- DevTools → Application → Local Storage contains `template_cloudflare_cookie_consent_v1` after a decision.
- `ConsentAwareAnalytics` renders nothing (expected — provider is a TODO).

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/locales/locales.test.ts
git commit -m "test(web): assert en/de locale key parity"
```

---

## Self-Review Notes (for the implementer)

- **Spec coverage:** Package (Tasks 1–2) ✓; catalogs + registration + typed keys (Task 3) ✓; consent storage/context/banner (Tasks 4–6) ✓; analytics scaffold (Task 7) ✓; language switcher (Task 8) ✓; root wiring + SSR lang (Task 9) ✓; full retrofit (Tasks 10–11) ✓; tests + verification (Tasks 4, 12) ✓.
- **Naming consistency:** `setSSRLanguage`, `initIntl`, `changeLanguage`, `languages`, `I18N_COOKIE_NAME`, `useCookieConsent`, `useCookieConsentOptional`, `canLoadAnalytics`, `ConsentAwareAnalytics`, `CookieConsentBanner`, `CookieConsentProvider` are used identically across tasks.
- **Storage/event names** (`template_cloudflare_cookie_consent_v1`, `template-cloudflare:cookie-consent-updated`) are app-namespaced and used consistently in Tasks 4 and 5.
- **Divergences from the reference (intentional):** static `resources` via `initIntl` instead of `resourcesToBackend` (catalogs live in the app, not the package); `ConsentAwareAnalytics` returns `null` (no `@vercel/analytics`); consent lives in `apps/web/src/lib/consent`, not a package; only `en` + `de`.
