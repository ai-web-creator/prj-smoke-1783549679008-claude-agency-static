# Error Handling

End-to-end, typed, localizable error handling. The server emits **stable error
codes** (logged in full for debugging); clients map codes to **localized
messages** via i18n. The server never sends localized strings.

## Principle — debug vs. surface

- **Debug (server only):** `createErrorHandler` logs `code`, `message`, `cause`,
  and `stack`. Wire `{ log }` to a tracker (e.g. Sentry) later.
- **Surface (client):** only `{ code, message(EN default), data }` crosses the
  wire. The user-visible string is built **client-side** from the code via i18n.

## Packages & files

| Concern                                                                                                          | Location                                                                                                       |
| ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Error-code registry (`APP_ERRORS`), code→key map (`ERROR_MESSAGE_KEYS`), `resolveErrorMessage`, `getFieldErrors` | `packages/errors`                                                                                              |
| Server error handler (debug log + Zod normalize)                                                                 | `@template-cloudflare/errors/server` (`createErrorHandler`)                                                    |
| API base procedure (`.errors(APP_ERRORS)`)                                                                       | `packages/api/src/index.ts`                                                                                    |
| oRPC HTTP handlers (`onError(createErrorHandler())`)                                                             | `apps/web/src/routes/api/rpc/$.ts`                                                                             |
| Web localized messages                                                                                           | `apps/web/src/locales/{en,de}.ts` (`ERROR_CODE_*`)                                                             |
| Web error boundary / route error / query toast                                                                   | `apps/web/src/components/errors/*`, `apps/web/src/hooks/use-error-message.ts`, `apps/web/src/utils/orpc.ts`    |
| Mobile i18n + localized toast + ErrorBoundary                                                                    | `apps/native/lib/i18n`, `apps/native/locales/*`, `apps/native/components/*`, `apps/native/lib/toast-bridge.ts` |

## How to add a new error code

1. Add it to `APP_ERRORS` in `packages/errors/src/codes.ts` (status, default EN
   `message`, optional `data` Zod schema).
2. Add a key to `ERROR_MESSAGE_KEYS` in `packages/errors/src/keys.ts` — the
   `satisfies Record<AppErrorCode | "UNKNOWN", string>` clause makes this a
   compile error if you forget.
3. Add the `ERROR_CODE_*` string to **every** catalog:
   `apps/web/src/locales/{en,de}.ts` and `apps/native/locales/{en,de}.ts`.
   The locale tests fail until you do.

## How to throw it (server)

```ts
export const example = protectedProcedure
  .input(z.object({ id: z.number() }))
  .handler(async ({ input, errors }) => {
    const row = await findRow(input.id);
    if (!row) throw errors.NOT_FOUND();
    return row;
  });
```

`errors` is available on every handler/middleware because the base procedure
declares `.errors(APP_ERRORS)` (see `packages/api/src/index.ts`). Reference
implementation: `todo.byId` in `packages/api/src/routers/todo.ts`.

Input validation is automatic: a Zod failure is thrown by oRPC as
`BAD_REQUEST` and normalized by `createErrorHandler` into a defined
`INPUT_VALIDATION` error carrying `{ formErrors, fieldErrors }`.

## How it surfaces (clients)

- **Web query errors** → `QueryCache.onError` calls
  `resolveErrorMessage(error, i18n.t)` → sonner toast with a retry action.
- **Web route/render errors** → `RouteError` (TanStack Router `errorComponent`)
  and the reusable `<ErrorBoundary>` (`components/errors/error-boundary.tsx`)
  use `resolveErrorMessage`. In DEV they show the raw message.
- **Web mutations/forms** → `useErrorMessage()` for the toast string;
  `getFieldErrors(error)` for inline field errors.
- **Mobile query errors** → `QueryCache.onError` resolves the message and shows
  a HeroUI toast via the toast bridge (`lib/toast-bridge.ts` +
  `components/query-toast-bridge.tsx`).
- **Mobile render errors** → the root `ErrorBoundary` exported from
  `app/_layout.tsx` shows a localized fallback.

## Client resolver contract

`resolveErrorMessage(error, t)` is pure — `t` is any
`(key, params?) => string`. Web passes the i18next singleton's `t`
(`@template-cloudflare/intl`); mobile passes its standalone i18next `t`
(`apps/native/lib/i18n`). Defined error codes resolve to their key with `data`
as interpolation params; anything else (network/parse/unknown code) falls back
to `ERROR_CODE_UNKNOWN`.

## Adding i18n to a new mobile screen

Mobile i18n follows the broto pattern (i18next + react-i18next +
expo-localization, inline resources for synchronous init). In components use
`const { t } = useTranslation()`. Outside components, import the singleton
(`import i18n from "@/lib/i18n"`) and call `i18n.t(key)`. Switch language with
`applyLanguage("en" | "de" | "system")`; the choice persists via
`expo-secure-store` and is restored on boot.

## Boundaries

- Never import locale catalogs into `packages/api` or `packages/errors` — the
  API stays language-agnostic.
- `@template-cloudflare/errors` (root entry) is client-safe; the `@orpc/server`
  dependency lives only in the `/server` subpath.
