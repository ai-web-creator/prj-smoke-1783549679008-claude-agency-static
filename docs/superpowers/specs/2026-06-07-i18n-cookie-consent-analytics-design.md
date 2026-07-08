# Design: i18n + Cookie Consent + Consent-Aware Analytics

**Date:** 2026-06-07
**Status:** Approved (design)
**App:** `apps/web` (TanStack Start on Cloudflare Workers)

## Goal

Add internationalization (i18n), a cookie consent layer, and a consent-gated
analytics scaffold to the web app, modeled on the reference implementation in
`/Users/zietec/work/start-kit.dev/apps/start-template`.

The i18n infrastructure lives in a new shared workspace package so it can later
be reused by the `native` app. Cookie consent and analytics are **web-only** and
live inside `apps/web`.

## Decisions (locked)

| Topic | Decision |
| --- | --- |
| i18n library | `i18next` + `react-i18next` + `i18next-browser-languagedetector` + `i18next-resources-to-backend` |
| Namespace | Single flat namespace `translation` (SCREAMING_SNAKE_CASE keys) |
| Languages | `en` (fallback) + `de` |
| Locale detection / persistence | Cookie `i18nextLng`, TTL 1 year; SSR sync via TanStack Start server cookie |
| i18n location | Shared package `@template-cloudflare/intl` (infra only — no screen strings) |
| Catalogs location | Inside `apps/web/src/locales` (single namespace, all strings) |
| Consent location | Local to `apps/web` (not a package) |
| Analytics | `ConsentAware*` scaffold + consent gating; concrete provider left as a `TODO` |
| Language switcher | Add a small `LanguageSwitcher` in the header (en/de) |
| Screen retrofit | Full — convert all hardcoded strings in existing screens to `t("KEY")` |

## Architecture

### Component / module map

```
packages/intl/                         # NEW shared package: @template-cloudflare/intl (infra only)
├── package.json                       #   exports "." and "./server"
├── tsconfig.json
└── src/
    ├── i18n.ts                        # i18next instance + initIntl(resources)
    ├── provider.tsx                   # <IntlProvider> wrapping I18nextProvider
    ├── server.ts                      # setSSRLanguage() — web/TanStack Start only ("./server" subpath)
    ├── types.ts                       # typing helpers
    └── index.ts                       # public API: i18n, IntlProvider, languages, changeLanguage, useTranslation, types

apps/web/src/
├── locales/
│   ├── en.ts                          # flat catalog — ALL strings (screens + consent), namespace "translation"
│   └── de.ts
├── lib/
│   ├── intl.ts                        # registers locales into the shared i18n instance + module augmentation (typed keys)
│   └── consent/
│       ├── cookie-consent.ts          # types, localStorage storage, custom event, build/read/save helpers
│       ├── cookie-consent-context.tsx # CookieConsentProvider + useCookieConsent / useCookieConsentOptional
│       ├── cookie-consent-banner.tsx  # banner (uses @template-cloudflare/ui + useTranslation)
│       └── consent-aware.tsx          # ConsentAwareAnalytics / ConsentAwareMarketing / ConsentAwareReplay
├── components/
│   ├── language-switcher.tsx          # NEW — en/de toggle using i18n.changeLanguage
│   ├── header.tsx                     # retrofit + mount LanguageSwitcher
│   ├── user-menu.tsx                  # retrofit
│   ├── sign-in-form.tsx               # retrofit
│   └── sign-up-form.tsx               # retrofit
└── routes/
    ├── __root.tsx                     # beforeLoad → setSSRLanguage(); provider tree; <html lang>; banner; analytics
    ├── index.tsx                      # retrofit
    ├── login.tsx                      # retrofit
    ├── todos.tsx                      # retrofit
    └── _auth/dashboard.tsx            # retrofit
```

### Package: `@template-cloudflare/intl`

`package.json` (key fields):

```jsonc
{
  "name": "@template-cloudflare/intl",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "exports": {
    ".": "./src/index.ts",
    "./server": "./src/server.ts"
  },
  "dependencies": {
    "i18next": "<ref version>",
    "i18next-browser-languagedetector": "<ref version>",
    "i18next-resources-to-backend": "<ref version>",
    "react-i18next": "<ref version>"
  },
  "peerDependencies": {
    "react": "19.2.7",
    "@tanstack/react-start": "*"
  },
  "devDependencies": {
    "@template-cloudflare/config": "workspace:*",
    "@types/react": "19.2.17",
    "typescript": "catalog:"
  }
}
```

Notes:
- Version pins for the i18next family copy the reference app
  (`i18next` 26.x, `react-i18next` 17.x, `i18next-browser-languagedetector` 8.x,
  `i18next-resources-to-backend` 1.x) — confirmed at implementation time.
- The `"./server"` subpath isolates the TanStack Start dependency
  (`@tanstack/react-start/server`) so the core (`"."`) stays portable to native.
- The package is **infra only**: it ships no screen strings. Consumers register
  their own catalogs via `initIntl(resources)` / `i18n.addResourceBundle`.

#### `src/i18n.ts`

- Builds the i18next instance: `.use(initReactI18next).use(LanguageDetector).use(resourcesToBackend(...))`.
- `init` config: `defaultNS: "translation"`, `fallbackLng: "en"`,
  `interpolation.escapeValue: false`, detection `{ order: ["cookie"], lookupCookie: "i18nextLng", caches: ["cookie"], cookieMinutes: 60*24*365 }`.
- Exports `i18n`, `languages` (`["en","de"]`), `changeLanguage(lang)`.
- Exports `initIntl(resources)` to register consumer catalogs (idempotent).

#### `src/server.ts` (`"./server"`)

- `setSSRLanguage()` using `createIsomorphicFn().server()` + `getCookie` from
  `@tanstack/react-start/server`; reads `i18nextLng`, applies it to the server
  i18n instance, returns the resolved language string (fallback `en`).

#### `src/provider.tsx`, `src/types.ts`, `src/index.ts`

- `IntlProvider` wraps `I18nextProvider` with `defaultNS="translation"`.
- `types.ts` exposes a `RecursiveKeyOf`-style helper for typed keys.
- `index.ts` re-exports `i18n`, `IntlProvider`, `languages`, `changeLanguage`,
  `useTranslation`, `initIntl`, and type helpers.

### Web app catalogs + registration

- `apps/web/src/locales/en.ts` / `de.ts`: a single flat object (default export),
  namespace `translation`, SCREAMING_SNAKE_CASE keys covering **all** UI strings
  (screens + consent). `de.ts` mirrors every key in `en.ts`.
- `apps/web/src/lib/intl.ts`:
  - imports `en`/`de`, calls `initIntl({ en: { translation: en }, de: { translation: de } })`.
  - declares the `react-i18next` module augmentation so `t("...")` is typed
    against `en.ts`. Importing this module is the app's i18n entry point.

### Consent (web-only) — `apps/web/src/lib/consent/`

Mirrors the reference. Storage key namespaced to this app
(`template_cloudflare_cookie_consent_v1`), custom event
`template-cloudflare:cookie-consent-updated`.

- `cookie-consent.ts`: types (`CookieConsentDecision`, `CookieConsentPreferences`,
  `CookieConsentState`), `buildCookieConsent`, `readCookieConsent`,
  `saveCookieConsent`, storage key + event name constants.
- `cookie-consent-context.tsx`: `CookieConsentProvider`, derived flags
  (`canLoadAnalytics`, `canLoadMarketing`, `canLoadReplay`, `hasDecision`,
  `isLoaded`), actions (`acceptAll`, `rejectAll`, `savePreferences`); cross-tab
  sync via `storage` event + custom event. Two hooks: `useCookieConsent`
  (throws outside provider) and `useCookieConsentOptional` (safe defaults).
- `cookie-consent-banner.tsx`: shows until a decision exists; built with
  `@template-cloudflare/ui` primitives; all copy via `useTranslation`. Props:
  `variant` (`default | small | mini`), `className`, `cookiePolicyHref`,
  `privacyPolicyHref`, `showManagePreferences`.
- `consent-aware.tsx`: `ConsentAwareAnalytics` reads `canLoadAnalytics`; returns
  `null` with `// TODO: plug provider (Cloudflare Web Analytics / PostHog)`.
  `ConsentAwareMarketing` / `ConsentAwareReplay` follow the same gate pattern.

### Root wiring — `apps/web/src/routes/__root.tsx`

- Import `apps/web/src/lib/intl` (side-effect: registers catalogs + augmentation).
- Add `beforeLoad: async () => ({ lang: await setSSRLanguage() })`.
- Read `lang` from route context in `RootDocument`; set `<html lang={lang} className="dark">`.
- Provider tree:
  ```tsx
  <IntlProvider>
    <CookieConsentProvider>
      <div className="grid h-svh grid-rows-[auto_1fr]">
        <Header />            {/* includes <LanguageSwitcher /> */}
        <Outlet />
      </div>
      <Toaster richColors />
      <CookieConsentBanner variant="small" />
      {/* dev devtools unchanged */}
      <Scripts />
      <ConsentAwareAnalytics />
    </CookieConsentProvider>
  </IntlProvider>
  ```
- `evlogErrorHandler` server middleware and the dev devtools block stay as-is.

### Language switcher — `apps/web/src/components/language-switcher.tsx`

- Small control (en/de) calling `i18n.changeLanguage(lang)`; reflects
  `i18n.language`; uses `@template-cloudflare/ui` primitives. Mounted in `header.tsx`.

## Data flow

1. Request hits Cloudflare Worker → `beforeLoad` runs `setSSRLanguage()` → reads
   `i18nextLng` cookie → server i18n renders in that language → `lang` returned to context.
2. `RootDocument` renders `<html lang={lang}>`; `IntlProvider` makes `t()` available.
3. Client hydrates; `LanguageDetector` reads the same cookie → no flash.
4. User switches language → `i18n.changeLanguage` updates UI and writes the cookie.
5. `CookieConsentProvider` reads consent from `localStorage` on mount; banner shows
   if no decision. A decision writes `localStorage` + dispatches the custom event;
   other tabs sync via `storage`/custom event.
6. `ConsentAwareAnalytics` re-renders on consent change; mounts the provider only
   when `canLoadAnalytics` is true (currently a no-op `TODO`).

## Error handling / edge cases

- **SSR/client locale mismatch:** single source of truth is the `i18nextLng`
  cookie, read on both sides → consistent `<html lang>` and no hydration flash.
- **Unsupported/absent cookie:** falls back to `en`.
- **`localStorage` unavailable (SSR / privacy mode):** consent helpers guard
  access and treat it as "no decision"; `useCookieConsentOptional` returns safe
  defaults so `ConsentAwareAnalytics` renders `null` without throwing.
- **Missing translation key:** i18next falls back to `en`; typed keys make
  missing keys a compile-time error in app code.
- **`de.ts` key drift:** `check-types` + a key-parity assertion catch missing keys.

## Testing / verification

- `pnpm check-types` for `packages/intl` and `apps/web` — verifies typed keys and
  that `de.ts` matches the `en.ts` shape.
- Vitest unit test for `cookie-consent.ts` (`build`/`read`/`save` round-trip,
  decision → preference flag derivation) — jsdom is already configured in `apps/web`.
- Optional: a tiny key-parity test asserting `Object.keys(de) ⊇ Object.keys(en)`.
- Manual smoke: toggle language (persists across reload, no flash); banner shows
  on first visit and hides after a decision; analytics gate stays `null` (expected
  until a provider is plugged in).

## Out of scope

- Concrete analytics provider integration (Cloudflare Web Analytics / PostHog) —
  only the consent-gated scaffold is delivered.
- Native app i18n wiring (package is built to allow it later).
- ThemeProvider / theme work (root keeps `className="dark"`).
- Additional languages beyond `en` and `de`.

## Open items to confirm at implementation time

- Exact i18next-family versions (copy from reference; verify resolvable in this
  workspace / catalog).
- Whether to add the i18next deps to the workspace `catalog:` or pin in the
  package — default: pin in `packages/intl` matching the reference.
