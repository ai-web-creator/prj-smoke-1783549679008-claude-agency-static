# Error Handling End-to-End — Design Spec

**Date:** 2026-06-23
**Status:** Approved (design)
**Scope:** Typed, localizable error handling across API/oRPC → web → mobile, with debug-grade server logging and user-facing localized messages.

## Problem

The template handles errors ad-hoc and inconsistently:

- **API/oRPC** (`packages/api`): `requireAuth` throws a bare `ORPCError("UNAUTHORIZED")`. No typed error catalog (`.errors()`), no stable error codes, no structured `data`. The HTTP handler (`apps/web/src/routes/api/rpc/$.ts`) only `console.error`s.
- **Web**: `QueryCache.onError` shows `toast.error(error.message)` — raw, English, often a technical string. `RouteError`/`NotFound`/`ErrorState` exist (TanStack Router `errorComponent`) but there is **no real React `ErrorBoundary`**, and route errors don't map oRPC error codes to localized copy.
- **Mobile**: no i18n at all (strings hardcoded in English); `QueryCache.onError` only `console.log`s; no error boundary.

We want one coherent model that gives developers a **debuggable** error server-side and users a **localized** message client-side, without coupling the API to translation catalogs.

## Core Principle — separate *debug* from *surface*

Every error has two faces:

- **Debug (server):** `cause`, stack, redacted input, procedure path, request id → structured server logs only. Never crosses the wire beyond the declared `data`.
- **Surface (client):** the client receives `{ code, message, data }` where `code` is a **stable machine-readable string** and `message` is a developer-facing English default (logs/OpenAPI/dev). The **user-visible message is composed on the client** by mapping `code → i18n key` and interpolating `data`. The server stays language-agnostic.

This is the chosen strategy (client maps code→i18n). It keeps the API free of locale concerns and lets web and mobile reuse one resolver.

## Architecture

```
┌─────────────────────────── @template-cloudflare/errors ───────────────────────────┐
│ APP_ERRORS  (registry: code → {status, message(EN default), data: zod schema})     │
│ AppErrorCode  (union type)                                                          │
│ ERROR_MESSAGE_KEYS  (code → i18n key name)  +  ErrorMessageKey type                 │
│ resolveErrorMessage(error, t)  (pure: unknown error + translate fn → string)        │
│ createErrorInterceptor(log)  (onError factory: log debug + normalize Zod/unknown)   │
└─────────────────────────────────────────────────────────────────────────────────┘
        │ used by                         │ used by                    │ used by
        ▼                                 ▼                            ▼
  packages/api                       apps/web                    apps/native
  os.errors(APP_ERRORS)              resolveErrorMessage(e,i18n.t) resolveErrorMessage(e,i18n.t)
  errors.UNAUTHORIZED()              <ErrorBoundary/> + RouteError standalone i18next + ErrorBoundary
  handler interceptor                QueryCache.onError → toast     QueryCache.onError → toast bridge
```

### 1. Package `@template-cloudflare/errors` (single source of truth)

New workspace package with two entry points to keep clients lean:

- **`@template-cloudflare/errors`** (client-safe) — `APP_ERRORS` literal, `AppErrorCode`, `ERROR_MESSAGE_KEYS`, `resolveErrorMessage`. Depends only on `@orpc/client` (`ORPCError`/`isDefinedError`) and `zod` (catalog `4.4.3`). No DOM/Node-only deps; importable from server, web, and React Native.
- **`@template-cloudflare/errors/server`** — `createErrorInterceptor`, importing `@orpc/server` (`onError`, `ValidationError`). Imported only by the API/HTTP handler, never by clients.

**`APP_ERRORS`** — a registry literal shaped for oRPC's `.errors()`:

```ts
import * as z from "zod";

export const APP_ERRORS = {
  UNAUTHORIZED: { status: 401, message: "Authentication required." },
  FORBIDDEN: { status: 403, message: "You don't have access to this resource." },
  NOT_FOUND: { status: 404, message: "Resource not found." },
  CONFLICT: { status: 409, message: "This conflicts with existing data." },
  INPUT_VALIDATION: {
    status: 422,
    message: "Some fields are invalid.",
    data: z.object({
      formErrors: z.array(z.string()),
      fieldErrors: z.record(z.string(), z.array(z.string()).optional()),
    }),
  },
  TOO_MANY_REQUESTS: {
    status: 429,
    message: "Too many requests. Try again later.",
    data: z.object({ retryAfter: z.number().optional() }),
  },
  INTERNAL_SERVER_ERROR: { status: 500, message: "Something went wrong." },
} as const;

export type AppErrorCode = keyof typeof APP_ERRORS;
```

Code names align with oRPC's well-known codes so HTTP status mapping is automatic.

**`ERROR_MESSAGE_KEYS`** — the contract catalogs fill:

```ts
export const ERROR_MESSAGE_KEYS = {
  UNAUTHORIZED: "ERROR_CODE_UNAUTHORIZED",
  FORBIDDEN: "ERROR_CODE_FORBIDDEN",
  NOT_FOUND: "ERROR_CODE_NOT_FOUND",
  CONFLICT: "ERROR_CODE_CONFLICT",
  INPUT_VALIDATION: "ERROR_CODE_INPUT_VALIDATION",
  TOO_MANY_REQUESTS: "ERROR_CODE_TOO_MANY_REQUESTS",
  INTERNAL_SERVER_ERROR: "ERROR_CODE_INTERNAL_SERVER_ERROR",
  UNKNOWN: "ERROR_CODE_UNKNOWN", // client-only: network/parse/never-reached
} as const;

export type ErrorMessageKey = (typeof ERROR_MESSAGE_KEYS)[keyof typeof ERROR_MESSAGE_KEYS];
```

**`resolveErrorMessage(error, t)`** — pure, framework-agnostic. `t` is any `(key: string, params?: Record<string, unknown>) => string` (react-i18next `t` or the i18next singleton's `t`). Logic:

1. `isDefinedError(error)` and `error.code in ERROR_MESSAGE_KEYS` → `t(ERROR_MESSAGE_KEYS[code], paramsFromData)`.
2. `INPUT_VALIDATION` → summarize `data.formErrors` + first `fieldErrors`, fall back to the generic validation key.
3. Anything else (unknown oRPC code, network failure, thrown non-oRPC) → `t("ERROR_CODE_UNKNOWN")`.

`paramsFromData` exposes `data` fields (e.g. `retryAfter`) for `{{retryAfter}}` interpolation.

**`createErrorInterceptor({ log })`** (exported from `@template-cloudflare/errors/server`) — returns an oRPC `onError` handler used by the HTTP handlers. It (a) logs the technical error for debug (`code`, `message`, `cause`, `stack`, `path`) and (b) maps a Zod `ValidationError` (oRPC `BAD_REQUEST` with `cause instanceof ValidationError`) into a defined `INPUT_VALIDATION` error using `z.flattenError`, and maps unexpected throws to `INTERNAL_SERVER_ERROR` without leaking internals. Mirrors the oRPC docs' validation-error recipe.

### 2. Server — `packages/api`

```ts
import { os } from "@orpc/server";
import { APP_ERRORS } from "@template-cloudflare/errors";

export const o = os.$context<Context>().errors(APP_ERRORS);
export const publicProcedure = o;

const requireAuth = o.middleware(async ({ context, next, errors }) => {
  if (!context.session?.user) throw errors.UNAUTHORIZED();
  return next({ context: { session: context.session } });
});
export const protectedProcedure = publicProcedure.use(requireAuth);
```

- The HTTP handler (`apps/web/src/routes/api/rpc/$.ts`) replaces its inline `onError(console.error)` with `createErrorInterceptor({ log })` on both `RPCHandler` and `OpenAPIHandler`.
- **Reference implementation:** convert the `todo` router to use typed errors — e.g. a `byId`/`delete` that throws `errors.NOT_FOUND()`, `create` that throws `errors.CONFLICT()` on a duplicate. Proves the path end-to-end.

### 3. Web — `apps/web`

- **`components/errors/error-boundary.tsx`** — a real reusable React **class** `ErrorBoundary` (the stable React 19 boundary API), rendering a localized fallback (reuses `ErrorState`). For wrapping risky subtrees beyond route-level coverage. The user explicitly asked for an error boundary.
- **`RouteError`** — use `resolveErrorMessage(error, t)` so a loader that throws a defined oRPC error shows the localized message (keep the DEV raw-message escape hatch).
- **`utils/orpc.ts`** — `QueryCache.onError` calls `resolveErrorMessage(error, i18n.t)` (the i18next singleton works outside React) instead of `error.message`. Keep the retry action.
- **`useErrorMessage()`** hook — returns `(error) => string` bound to the current `t`, for mutation/form `onError` → localized toast. Validation errors fill per-field messages where the form supports it.

### 4. Mobile — `apps/native` (new i18n, following the broto pattern)

Mobile i18n is set up standalone (not via `@template-cloudflare/intl`, which carries the web-only `i18next-browser-languagedetector`). Mirror `/Users/zietec/work/broto/src/i18n`:

- **`lib/i18n/index.ts`** — `i18next` + `initReactI18next` + `expo-localization` (`getLocales()[0].languageCode`), inline `resources` for synchronous init, `fallbackLng: "en"`, `compatibilityJSON: "v4"`. Export `applyLanguage(pref)` with a `system | en | de` preference model and a module-level `t(key)`.
- **`lib/i18n/i18next.d.ts`** — `CustomTypeOptions` type augmentation against the mobile `en` catalog (type-safe keys).
- **`locales/en.ts` + `locales/de.ts`** — mobile catalogs; **must include all `ERROR_CODE_*` keys** from `ERROR_MESSAGE_KEYS`. Persist the chosen language via `expo-secure-store` (already a dep); `system` follows the device.
- **`<IntlProvider>`/`I18nextProvider`** wired in `app/_layout.tsx`.
- **`ErrorBoundary`** — Expo Router supports a per-route `export function ErrorBoundary`; add one at the root layout with a localized fallback.
- **`utils/orpc.ts`** — `QueryCache.onError` shows a localized toast via a **toast bridge**: a module-level `setToastHandler()` registered by a root component that holds HeroUI Native's `useToast()`; `onError` resolves the message with `resolveErrorMessage(error, i18n.t)` and calls the handler. Also keep `console`-level debug logging.

### 5. Catalogs & drift protection

- Add `ERROR_CODE_*` keys to web `apps/web/src/locales/{en,de}.ts` and the new mobile `apps/native/locales/{en,de}.ts`.
- Extend/add locale tests: assert that **every** value in `ERROR_MESSAGE_KEYS` exists in each catalog (web en/de, mobile en/de) and is non-empty. Locks the contract so a new code can't ship without translations.

## Error flow (sequence)

```
client call ──▶ RPCLink ──▶ RPCHandler ──▶ procedure (middleware → zod → handler)
                                              │ throws errors.NOT_FOUND() / zod fails
                                              ▼
                                   createErrorInterceptor:
                                     • log {code,cause,stack,path}   ← DEBUG (server only)
                                     • normalize zod → INPUT_VALIDATION
                                              ▼
                              wire: { code, message(EN), data }      ← SURFACE
                                              ▼
client ── safe()/QueryCache.onError ── resolveErrorMessage(error, i18n.t)
                                              ▼
                          localized string ──▶ toast / field errors / boundary fallback
```

## Testing

- `@template-cloudflare/errors`: unit tests for `resolveErrorMessage` (defined error → key+params; validation → field summary; unknown/network → `UNKNOWN`).
- Locale tests (web + mobile): every `ERROR_MESSAGE_KEYS` value present & non-empty in en/de.
- `packages/api`: a test that a procedure throwing `errors.NOT_FOUND()` serializes with `code: "NOT_FOUND"` and status 404.

## Documentation

- This spec.
- `docs/error-handling.md` — operational guide: how to add a new error code (registry + key + translations), how to throw it server-side, how it surfaces on web/mobile, and what lands in debug logs.
- Short READMEs for the `errors` package and a note in the mobile README about i18n.

## Out of scope (YAGNI)

- Migrating all existing hardcoded mobile screen strings to i18n (only the i18n infrastructure + error keys land now).
- Remote error tracking/telemetry (Sentry et al.) — the interceptor exposes a `log` seam where it can be added later.
- Per-field server-driven form schemas beyond Zod validation.

## Affected files

**New:** `packages/errors/*`, `apps/web/src/components/errors/error-boundary.tsx`, `apps/web/src/hooks/use-error-message.ts`, `apps/native/lib/i18n/*`, `apps/native/locales/{en,de}.ts`, `docs/error-handling.md`.
**Edited:** `packages/api/src/index.ts`, `packages/api/src/routers/todo.ts`, `apps/web/src/routes/api/rpc/$.ts`, `apps/web/src/utils/orpc.ts`, `apps/web/src/components/errors/route-error.tsx`, `apps/web/src/locales/{en,de}.ts`, `apps/native/utils/orpc.ts`, `apps/native/app/_layout.tsx`, `apps/native/package.json`, `pnpm-workspace.yaml` (catalog entries).
