# Error Handling End-to-End Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add typed, localizable error handling across API/oRPC → web → mobile, where the server emits stable error codes + structured data (logged in full for debug) and clients map codes to localized i18n messages.

**Architecture:** A new client-safe package `@template-cloudflare/errors` holds the error-code registry (`APP_ERRORS`), the code→i18n-key map (`ERROR_MESSAGE_KEYS`), and a pure `resolveErrorMessage(error, t)`. A `/server` subpath holds the oRPC `onError` interceptor (logs debug + normalizes Zod). The API base procedure adopts `.errors(APP_ERRORS)`; web gets a real React `ErrorBoundary` + localized query/route errors; mobile gets standalone i18n (broto pattern) + localized toasts + an Expo Router `ErrorBoundary`.

**Tech Stack:** oRPC 1.14.6, Zod 4.4.3, TanStack Start/Router/Query, React 19, i18next + react-i18next, Expo Router, expo-localization, HeroUI Native, sonner.

**Spec:** `docs/superpowers/specs/2026-06-23-error-handling-design.md`

---

## File Structure

**New:**
- `packages/errors/package.json`, `tsconfig.json`
- `packages/errors/src/codes.ts` — `APP_ERRORS`, `AppErrorCode`
- `packages/errors/src/keys.ts` — `ERROR_MESSAGE_KEYS`, `ErrorMessageKey`
- `packages/errors/src/resolve.ts` — `resolveErrorMessage`, `getFieldErrors`, `TranslateFn`
- `packages/errors/src/resolve.test.ts`
- `packages/errors/src/index.ts` — client-safe barrel
- `packages/errors/src/server.ts` — `createErrorInterceptor`
- `apps/web/src/components/errors/error-boundary.tsx`
- `apps/web/src/hooks/use-error-message.ts`
- `packages/api/src/index.test.ts`
- `apps/native/lib/i18n/index.ts`, `apps/native/lib/i18n/i18next.d.ts`
- `apps/native/locales/en.ts`, `apps/native/locales/de.ts`, `apps/native/locales/locales.test.ts`
- `apps/native/lib/toast-bridge.ts`
- `apps/native/components/error-boundary.tsx`
- `apps/native/components/query-toast-bridge.tsx`
- `docs/error-handling.md`

**Edited:** `pnpm-workspace.yaml`, `packages/api/src/index.ts`, `packages/api/src/routers/todo.ts`, `packages/api/package.json`, `apps/web/src/routes/api/rpc/$.ts`, `apps/web/src/utils/orpc.ts`, `apps/web/src/components/errors/route-error.tsx`, `apps/web/src/locales/en.ts`, `apps/web/src/locales/de.ts`, `apps/web/package.json`, `apps/native/utils/orpc.ts`, `apps/native/app/_layout.tsx`, `apps/native/package.json`, `apps/native/app/+not-found.tsx`.

---

## Phase 1 — `@template-cloudflare/errors` package

### Task 1: Scaffold the package

**Files:**
- Create: `packages/errors/package.json`
- Create: `packages/errors/tsconfig.json`

- [ ] **Step 1: Create `packages/errors/package.json`**

```json
{
  "name": "@template-cloudflare/errors",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "exports": {
    ".": "./src/index.ts",
    "./server": "./src/server.ts"
  },
  "scripts": {
    "check-types": "tsc --noEmit",
    "test": "vitest run"
  },
  "dependencies": {
    "@orpc/client": "catalog:",
    "@orpc/server": "catalog:",
    "zod": "catalog:"
  },
  "devDependencies": {
    "@template-cloudflare/config": "workspace:*",
    "typescript": "catalog:",
    "vitest": "catalog:"
  }
}
```

- [ ] **Step 2: Create `packages/errors/tsconfig.json`**

Mirror the other packages (they extend the shared config). Use:

```json
{
  "extends": "@template-cloudflare/config/tsconfig/base.json",
  "include": ["src"]
}
```

> If `@template-cloudflare/config/tsconfig/base.json` does not resolve, inspect `packages/intl/tsconfig.json` and copy its `extends` value verbatim.

- [ ] **Step 3: Register the package in the workspace install**

Run: `pnpm install`
Expected: pnpm picks up the new workspace package (`+1` project). No errors.

- [ ] **Step 4: Commit**

```bash
git add packages/errors/package.json packages/errors/tsconfig.json pnpm-lock.yaml
git commit -m "chore(errors): scaffold @template-cloudflare/errors package"
```

---

### Task 2: Error-code registry

**Files:**
- Create: `packages/errors/src/codes.ts`

- [ ] **Step 1: Write `packages/errors/src/codes.ts`**

```ts
import * as z from "zod";

/**
 * Single source of truth for application error codes. Shaped for oRPC's
 * `.errors()` so the API can spread it into the base procedure. Code names
 * align with oRPC's well-known codes so HTTP status mapping is automatic.
 *
 * `message` is a developer-facing English default (logs / OpenAPI / dev). The
 * user-facing copy is resolved client-side from the code via i18n.
 */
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

- [ ] **Step 2: Typecheck**

Run: `pnpm -F @template-cloudflare/errors check-types`
Expected: PASS (no output / exit 0).

- [ ] **Step 3: Commit**

```bash
git add packages/errors/src/codes.ts
git commit -m "feat(errors): add APP_ERRORS registry"
```

---

### Task 3: Code → i18n key map

**Files:**
- Create: `packages/errors/src/keys.ts`

- [ ] **Step 1: Write `packages/errors/src/keys.ts`**

```ts
import type { AppErrorCode } from "./codes";

/**
 * Maps each error code to the i18n key catalogs must provide. `UNKNOWN` is
 * client-only (network/parse failures, never-defined codes). The
 * `satisfies` clause guarantees every AppErrorCode has a key at compile time.
 */
export const ERROR_MESSAGE_KEYS = {
  UNAUTHORIZED: "ERROR_CODE_UNAUTHORIZED",
  FORBIDDEN: "ERROR_CODE_FORBIDDEN",
  NOT_FOUND: "ERROR_CODE_NOT_FOUND",
  CONFLICT: "ERROR_CODE_CONFLICT",
  INPUT_VALIDATION: "ERROR_CODE_INPUT_VALIDATION",
  TOO_MANY_REQUESTS: "ERROR_CODE_TOO_MANY_REQUESTS",
  INTERNAL_SERVER_ERROR: "ERROR_CODE_INTERNAL_SERVER_ERROR",
  UNKNOWN: "ERROR_CODE_UNKNOWN",
} as const satisfies Record<AppErrorCode | "UNKNOWN", string>;

export type ErrorMessageKey = (typeof ERROR_MESSAGE_KEYS)[keyof typeof ERROR_MESSAGE_KEYS];
```

- [ ] **Step 2: Typecheck**

Run: `pnpm -F @template-cloudflare/errors check-types`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add packages/errors/src/keys.ts
git commit -m "feat(errors): add code-to-i18n-key map"
```

---

### Task 4: `resolveErrorMessage` (TDD)

**Files:**
- Create: `packages/errors/src/resolve.ts`
- Test: `packages/errors/src/resolve.test.ts`

- [ ] **Step 1: Write the failing test `packages/errors/src/resolve.test.ts`**

```ts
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
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm -F @template-cloudflare/errors test`
Expected: FAIL — `Cannot find module './resolve'`.

- [ ] **Step 3: Write `packages/errors/src/resolve.ts`**

```ts
import { ORPCError } from "@orpc/client";

import { APP_ERRORS, type AppErrorCode } from "./codes";
import { ERROR_MESSAGE_KEYS } from "./keys";

/** Any i18next-compatible translate function. Loosely typed so web and native `t` both fit. */
export type TranslateFn = (key: string, params?: Record<string, unknown>) => string;

function isAppErrorCode(code: string): code is AppErrorCode {
  return code in APP_ERRORS;
}

type ValidationData = {
  formErrors?: string[];
  fieldErrors?: Record<string, string[] | undefined>;
};

/**
 * Turns any error from a failed oRPC call into a localized, user-facing string.
 * Defined error codes map to their i18n key (with `data` as interpolation
 * params); everything else (network, parse, unknown codes) falls back to UNKNOWN.
 */
export function resolveErrorMessage(error: unknown, t: TranslateFn): string {
  if (error instanceof ORPCError && isAppErrorCode(error.code)) {
    const params =
      error.data && typeof error.data === "object"
        ? (error.data as Record<string, unknown>)
        : undefined;
    return t(ERROR_MESSAGE_KEYS[error.code], params);
  }
  return t(ERROR_MESSAGE_KEYS.UNKNOWN);
}

/** Extracts per-field validation errors so forms can render them inline. */
export function getFieldErrors(error: unknown): Record<string, string[] | undefined> | null {
  if (error instanceof ORPCError && error.code === "INPUT_VALIDATION") {
    const data = error.data as ValidationData | undefined;
    return data?.fieldErrors ?? null;
  }
  return null;
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `pnpm -F @template-cloudflare/errors test`
Expected: PASS — 7 tests.

- [ ] **Step 5: Commit**

```bash
git add packages/errors/src/resolve.ts packages/errors/src/resolve.test.ts
git commit -m "feat(errors): add resolveErrorMessage + getFieldErrors with tests"
```

---

### Task 5: Server interceptor

**Files:**
- Create: `packages/errors/src/server.ts`

- [ ] **Step 1: Write `packages/errors/src/server.ts`**

```ts
import { onError, ORPCError, ValidationError } from "@orpc/server";
import * as z from "zod";

/** Structured debug log for the server. Override `log` to forward to a tracker. */
function defaultLog(error: unknown): void {
  if (error instanceof ORPCError) {
    console.error("[orpc]", error.code, error.message, {
      status: error.status,
      data: error.data,
      cause: error.cause,
    });
    return;
  }
  console.error("[orpc] unhandled", error);
}

/**
 * oRPC `onError` interceptor for the HTTP handlers. Logs the full technical
 * error for debugging, then normalizes Zod input-validation failures into a
 * defined INPUT_VALIDATION error (with flattened field errors) so clients get
 * a stable, structured shape instead of a raw BAD_REQUEST.
 */
export function createErrorInterceptor({ log = defaultLog }: { log?: (error: unknown) => void } = {}) {
  return onError((error) => {
    log(error);

    if (
      error instanceof ORPCError &&
      error.code === "BAD_REQUEST" &&
      error.cause instanceof ValidationError
    ) {
      const zodError = new z.ZodError(error.cause.issues as z.core.$ZodIssue[]);
      throw new ORPCError("INPUT_VALIDATION", {
        status: 422,
        data: z.flattenError(zodError),
        cause: error.cause,
      });
    }
  });
}
```

- [ ] **Step 2: Typecheck**

Run: `pnpm -F @template-cloudflare/errors check-types`
Expected: PASS.

> If `z.flattenError`/`z.ZodError`/`z.core.$ZodIssue` type errors appear, confirm Zod is v4 (`pnpm why zod`). These are Zod 4 APIs and match the oRPC docs' recipe.

- [ ] **Step 3: Commit**

```bash
git add packages/errors/src/server.ts
git commit -m "feat(errors): add createErrorInterceptor (debug log + zod normalize)"
```

---

### Task 6: Client-safe barrel

**Files:**
- Create: `packages/errors/src/index.ts`

- [ ] **Step 1: Write `packages/errors/src/index.ts`**

```ts
export { APP_ERRORS, type AppErrorCode } from "./codes";
export { ERROR_MESSAGE_KEYS, type ErrorMessageKey } from "./keys";
export { resolveErrorMessage, getFieldErrors, type TranslateFn } from "./resolve";
```

> Do NOT re-export `./server` here — the barrel must stay client-safe (no `@orpc/server`).

- [ ] **Step 2: Typecheck + test the whole package**

Run: `pnpm -F @template-cloudflare/errors check-types && pnpm -F @template-cloudflare/errors test`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add packages/errors/src/index.ts
git commit -m "feat(errors): add client-safe barrel export"
```

---

## Phase 2 — API (`packages/api`)

### Task 7: Adopt typed errors on the base procedure

**Files:**
- Modify: `packages/api/package.json`
- Modify: `packages/api/src/index.ts`

- [ ] **Step 1: Add the errors dependency to `packages/api/package.json`**

In the `"dependencies"` block, add (keep alphabetical near the other `@template-cloudflare/*`):

```json
    "@template-cloudflare/errors": "workspace:*",
```

- [ ] **Step 2: Rewrite `packages/api/src/index.ts`**

```ts
import { os } from "@orpc/server";
import { APP_ERRORS } from "@template-cloudflare/errors";

import type { Context } from "./context";

export const o = os.$context<Context>().errors(APP_ERRORS);

export const publicProcedure = o;

const requireAuth = o.middleware(async ({ context, next, errors }) => {
  if (!context.session?.user) {
    throw errors.UNAUTHORIZED();
  }
  return next({
    context: {
      session: context.session,
    },
  });
});

export const protectedProcedure = publicProcedure.use(requireAuth);
```

- [ ] **Step 3: Install + typecheck**

Run: `pnpm install && pnpm -F @template-cloudflare/api check-types`
Expected: PASS. (`@orpc/server`'s `os.errors()` returns a builder whose `.middleware` callback now exposes `errors`.)

- [ ] **Step 4: Commit**

```bash
git add packages/api/package.json packages/api/src/index.ts pnpm-lock.yaml
git commit -m "feat(api): adopt typed APP_ERRORS on base procedure"
```

---

### Task 8: Reference impl + API error test (TDD)

**Files:**
- Modify: `packages/api/src/routers/todo.ts`
- Modify: `packages/api/package.json` (add test script + vitest)
- Test: `packages/api/src/index.test.ts`

- [ ] **Step 1: Add a `test` script + vitest to `packages/api/package.json`**

In `"scripts"` add `"test": "vitest run"`, and in `"devDependencies"` add `"vitest": "catalog:"`.

- [ ] **Step 2: Write the failing test `packages/api/src/index.test.ts`**

```ts
import { createRouterClient } from "@orpc/server";
import { describe, expect, it } from "vitest";

import { appRouter } from "./routers/index";

// No DB/auth: createRouterClient uses the provided context directly, so the
// requireAuth middleware on `privateData` throws errors.UNAUTHORIZED().
describe("protected procedures", () => {
  it("throws a typed UNAUTHORIZED error when there is no session", async () => {
    const client = createRouterClient(appRouter, {
      context: { auth: null, session: null },
    });

    await expect(client.privateData()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });
});
```

- [ ] **Step 3: Run the test to verify it fails**

Run: `pnpm -F @template-cloudflare/api test`
Expected: FAIL — vitest not yet installed or assertion mismatch. If it errors on missing vitest, run `pnpm install` then re-run.

- [ ] **Step 4: Install, then run to verify it passes**

Run: `pnpm install && pnpm -F @template-cloudflare/api test`
Expected: PASS — 1 test. (Confirms typed errors serialize with `code: "UNAUTHORIZED"`.)

- [ ] **Step 5: Add a typed NOT_FOUND reference handler to `packages/api/src/routers/todo.ts`**

Add this procedure to the `todoRouter` object (after `getAll`):

```ts
  byId: publicProcedure.input(z.object({ id: z.number() })).handler(async ({ input, errors }) => {
    const db = createDb();
    const [row] = await db.select().from(todo).where(eq(todo.id, input.id));
    if (!row) {
      throw errors.NOT_FOUND();
    }
    return row;
  }),
```

- [ ] **Step 6: Typecheck**

Run: `pnpm -F @template-cloudflare/api check-types`
Expected: PASS. (`errors` is available on the handler because the base procedure declares `.errors(APP_ERRORS)`.)

- [ ] **Step 7: Commit**

```bash
git add packages/api/package.json packages/api/src/index.test.ts packages/api/src/routers/todo.ts pnpm-lock.yaml
git commit -m "feat(api): typed NOT_FOUND on todo.byId + UNAUTHORIZED serialization test"
```

---

### Task 9: Wire the debug interceptor into the HTTP handler

**Files:**
- Modify: `apps/web/src/routes/api/rpc/$.ts`

- [ ] **Step 1: Replace the inline `onError` interceptors**

Change the imports and both handler definitions. New top of file:

```ts
import { OpenAPIHandler } from "@orpc/openapi/fetch";
import { OpenAPIReferencePlugin } from "@orpc/openapi/plugins";
import { RPCHandler } from "@orpc/server/fetch";
import { ZodToJsonSchemaConverter } from "@orpc/zod/zod4";
import { createFileRoute } from "@tanstack/react-router";
import { createContext } from "@template-cloudflare/api/context";
import { appRouter } from "@template-cloudflare/api/routers/index";
import { createErrorInterceptor } from "@template-cloudflare/errors/server";

const rpcHandler = new RPCHandler(appRouter, {
  interceptors: [createErrorInterceptor()],
});

const apiHandler = new OpenAPIHandler(appRouter, {
  plugins: [
    new OpenAPIReferencePlugin({
      schemaConverters: [new ZodToJsonSchemaConverter()],
    }),
  ],
  interceptors: [createErrorInterceptor()],
});
```

Leave the `handle` function and `Route` export unchanged.

- [ ] **Step 2: Typecheck the web app**

Run: `pnpm -F web check-types`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/routes/api/rpc/$.ts
git commit -m "feat(web): use shared error interceptor on oRPC handlers"
```

---

## Phase 3 — Web (`apps/web`)

### Task 10: Error-code locale keys + drift test

**Files:**
- Modify: `apps/web/src/locales/en.ts`
- Modify: `apps/web/src/locales/de.ts`
- Modify: `apps/web/src/locales/locales.test.ts`
- Modify: `apps/web/package.json`

- [ ] **Step 1: Add the errors dependency to `apps/web/package.json`**

In `"dependencies"` add:

```json
    "@template-cloudflare/errors": "workspace:*",
```

- [ ] **Step 2: Append error-code keys to `apps/web/src/locales/en.ts`**

Immediately after the existing `// Error pages` block (after `ERROR_HOME: "Go home",`), add:

```ts
  // Error codes (mapped from oRPC error codes via @template-cloudflare/errors)
  ERROR_CODE_UNAUTHORIZED: "Please sign in to continue.",
  ERROR_CODE_FORBIDDEN: "You don't have access to this.",
  ERROR_CODE_NOT_FOUND: "We couldn't find what you're looking for.",
  ERROR_CODE_CONFLICT: "That conflicts with existing data.",
  ERROR_CODE_INPUT_VALIDATION: "Please check the highlighted fields.",
  ERROR_CODE_TOO_MANY_REQUESTS: "Too many attempts. Please try again in a moment.",
  ERROR_CODE_INTERNAL_SERVER_ERROR: "Something went wrong on our end.",
  ERROR_CODE_UNKNOWN: "Something went wrong. Please try again.",
```

- [ ] **Step 3: Append the same keys to `apps/web/src/locales/de.ts`**

At the matching position add:

```ts
  // Error codes (mapped from oRPC error codes via @template-cloudflare/errors)
  ERROR_CODE_UNAUTHORIZED: "Bitte melde dich an, um fortzufahren.",
  ERROR_CODE_FORBIDDEN: "Du hast keinen Zugriff darauf.",
  ERROR_CODE_NOT_FOUND: "Wir konnten das Gesuchte nicht finden.",
  ERROR_CODE_CONFLICT: "Das steht im Konflikt mit vorhandenen Daten.",
  ERROR_CODE_INPUT_VALIDATION: "Bitte überprüfe die markierten Felder.",
  ERROR_CODE_TOO_MANY_REQUESTS: "Zu viele Versuche. Bitte versuche es gleich erneut.",
  ERROR_CODE_INTERNAL_SERVER_ERROR: "Auf unserer Seite ist etwas schiefgelaufen.",
  ERROR_CODE_UNKNOWN: "Etwas ist schiefgelaufen. Bitte versuche es erneut.",
```

- [ ] **Step 4: Extend `apps/web/src/locales/locales.test.ts` to assert error keys exist**

Add a new test inside the `describe` block:

```ts
  it("defines every error-code message key", async () => {
    const { ERROR_MESSAGE_KEYS } = await import("@template-cloudflare/errors");
    for (const key of Object.values(ERROR_MESSAGE_KEYS)) {
      expect(en, `en missing ${key}`).toHaveProperty(key);
      expect(de, `de missing ${key}`).toHaveProperty(key);
    }
  });
```

- [ ] **Step 5: Install + run the locale tests**

Run: `pnpm install && pnpm -F web test -- locales`
Expected: PASS. (If the web app has no `test` script, run `pnpm -F web exec vitest run src/locales/locales.test.ts`.)

- [ ] **Step 6: Commit**

```bash
git add apps/web/package.json apps/web/src/locales/en.ts apps/web/src/locales/de.ts apps/web/src/locales/locales.test.ts pnpm-lock.yaml
git commit -m "feat(web): add localized error-code messages + drift test"
```

---

### Task 11: `useErrorMessage` hook + React ErrorBoundary

**Files:**
- Create: `apps/web/src/hooks/use-error-message.ts`
- Create: `apps/web/src/components/errors/error-boundary.tsx`

- [ ] **Step 1: Write `apps/web/src/hooks/use-error-message.ts`**

```ts
import { useCallback } from "react";
import { useTranslation } from "@template-cloudflare/intl";
import { resolveErrorMessage } from "@template-cloudflare/errors";

/**
 * Returns a function that turns any error (from a failed oRPC call) into a
 * localized message. Use in mutation/form `onError` callbacks before showing a toast.
 */
export function useErrorMessage() {
  const { t } = useTranslation();
  return useCallback(
    (error: unknown) => resolveErrorMessage(error, (key, params) => t(key as never, params)),
    [t],
  );
}
```

- [ ] **Step 2: Write `apps/web/src/components/errors/error-boundary.tsx`**

```tsx
import { Component, type ReactNode } from "react";
import { i18n } from "@template-cloudflare/intl";
import { resolveErrorMessage } from "@template-cloudflare/errors";
import { Button } from "@template-cloudflare/ui/components/button";

import { ErrorState } from "./error-state";

type Props = { children: ReactNode; fallback?: (error: Error, reset: () => void) => ReactNode };
type State = { error: Error | null };

/**
 * Reusable React error boundary for render/lifecycle errors inside a subtree
 * (TanStack Router's errorComponent only covers route render/loaders). Uses the
 * i18next singleton directly since class components can't use hooks.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error("[error-boundary]", error);
  }

  reset = () => this.setState({ error: null });

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    if (this.props.fallback) return this.props.fallback(error, this.reset);

    return (
      <ErrorState
        title={i18n.t("ERROR_TITLE")}
        description={
          import.meta.env.DEV ? error.message : resolveErrorMessage(error, (k, p) => i18n.t(k as never, p))
        }
        actions={<Button onClick={this.reset}>{i18n.t("ERROR_RETRY")}</Button>}
      />
    );
  }
}
```

- [ ] **Step 3: Typecheck**

Run: `pnpm -F web check-types`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/hooks/use-error-message.ts apps/web/src/components/errors/error-boundary.tsx
git commit -m "feat(web): add useErrorMessage hook + reusable ErrorBoundary"
```

---

### Task 12: Localize route + query errors

**Files:**
- Modify: `apps/web/src/components/errors/route-error.tsx`
- Modify: `apps/web/src/utils/orpc.ts`

- [ ] **Step 1: Update `apps/web/src/components/errors/route-error.tsx`**

```tsx
import { useTranslation } from "@template-cloudflare/intl";
import { Link, useRouter } from "@tanstack/react-router";
import { Button } from "@template-cloudflare/ui/components/button";
import { resolveErrorMessage } from "@template-cloudflare/errors";

import { ErrorState } from "./error-state";

/** Root `errorComponent`: catches render/loader errors and offers a retry. */
export function RouteError({ error }: { error: Error }) {
  const { t } = useTranslation();
  const router = useRouter();

  return (
    <ErrorState
      title={t("ERROR_TITLE")}
      description={
        import.meta.env.DEV
          ? error.message
          : resolveErrorMessage(error, (key, params) => t(key as never, params))
      }
      actions={
        <>
          <Button onClick={() => router.invalidate()}>{t("ERROR_RETRY")}</Button>
          <Button variant="outline" render={<Link to="/dashboard" />}>
            {t("ERROR_HOME")}
          </Button>
        </>
      }
    />
  );
}
```

- [ ] **Step 2: Update the query error handler in `apps/web/src/utils/orpc.ts`**

Add imports near the top (after the existing `import { toast } from "sonner";`):

```ts
import { i18n } from "@template-cloudflare/intl";
import { resolveErrorMessage } from "@template-cloudflare/errors";
```

Replace the `onError` body inside `createQueryClient`:

```ts
      onError: (error, query) => {
        toast.error(resolveErrorMessage(error, (key, params) => i18n.t(key as never, params)), {
          action: {
            label: "retry",
            onClick: () => {
              query.invalidate();
            },
          },
        });
      },
```

- [ ] **Step 3: Typecheck**

Run: `pnpm -F web check-types`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/components/errors/route-error.tsx apps/web/src/utils/orpc.ts
git commit -m "feat(web): localize route + query error messages via resolveErrorMessage"
```

---

## Phase 4 — Mobile (`apps/native`)

### Task 13: Mobile i18n dependencies + catalogs

**Files:**
- Modify: `apps/native/package.json`
- Create: `apps/native/locales/en.ts`, `apps/native/locales/de.ts`, `apps/native/locales/locales.test.ts`

- [ ] **Step 1: Add dependencies to `apps/native/package.json`**

In `"dependencies"` add:

```json
    "@template-cloudflare/errors": "workspace:*",
    "expo-localization": "56.0.4",
    "i18next": "catalog:",
    "react-i18next": "catalog:",
```

And in `"devDependencies"` add `"vitest": "catalog:"`. Add `"test": "vitest run"` to `"scripts"`.

- [ ] **Step 2: Install (use expo install for the native module version)**

Run: `pnpm install && pnpm -F native exec expo install expo-localization`
Expected: installs/aligns `expo-localization` to the SDK 56 version. No errors.

- [ ] **Step 3: Create `apps/native/locales/en.ts`**

```ts
const en = {
  // Error codes (mapped from oRPC error codes via @template-cloudflare/errors)
  ERROR_CODE_UNAUTHORIZED: "Please sign in to continue.",
  ERROR_CODE_FORBIDDEN: "You don't have access to this.",
  ERROR_CODE_NOT_FOUND: "We couldn't find what you're looking for.",
  ERROR_CODE_CONFLICT: "That conflicts with existing data.",
  ERROR_CODE_INPUT_VALIDATION: "Please check the highlighted fields.",
  ERROR_CODE_TOO_MANY_REQUESTS: "Too many attempts. Please try again in a moment.",
  ERROR_CODE_INTERNAL_SERVER_ERROR: "Something went wrong on our end.",
  ERROR_CODE_UNKNOWN: "Something went wrong. Please try again.",

  // App-level error UI
  ERROR_TITLE: "Something went wrong",
  ERROR_DESC: "An unexpected error occurred. You can try again.",
  ERROR_RETRY: "Try again",
  ERROR_404_TITLE: "This screen doesn't exist.",
  ERROR_404_BACK: "Go to home screen",
} as const;

export default en;
```

- [ ] **Step 4: Create `apps/native/locales/de.ts`**

```ts
import type en from "./en";

const de: Record<keyof typeof en, string> = {
  ERROR_CODE_UNAUTHORIZED: "Bitte melde dich an, um fortzufahren.",
  ERROR_CODE_FORBIDDEN: "Du hast keinen Zugriff darauf.",
  ERROR_CODE_NOT_FOUND: "Wir konnten das Gesuchte nicht finden.",
  ERROR_CODE_CONFLICT: "Das steht im Konflikt mit vorhandenen Daten.",
  ERROR_CODE_INPUT_VALIDATION: "Bitte überprüfe die markierten Felder.",
  ERROR_CODE_TOO_MANY_REQUESTS: "Zu viele Versuche. Bitte versuche es gleich erneut.",
  ERROR_CODE_INTERNAL_SERVER_ERROR: "Auf unserer Seite ist etwas schiefgelaufen.",
  ERROR_CODE_UNKNOWN: "Etwas ist schiefgelaufen. Bitte versuche es erneut.",

  ERROR_TITLE: "Etwas ist schiefgelaufen",
  ERROR_DESC: "Ein unerwarteter Fehler ist aufgetreten. Du kannst es erneut versuchen.",
  ERROR_RETRY: "Erneut versuchen",
  ERROR_404_TITLE: "Dieser Bildschirm existiert nicht.",
  ERROR_404_BACK: "Zum Startbildschirm",
};

export default de;
```

- [ ] **Step 5: Create `apps/native/locales/locales.test.ts`**

```ts
import { describe, expect, it } from "vitest";

import de from "./de";
import en from "./en";

describe("native locale catalogs", () => {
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
```

- [ ] **Step 6: Run the locale tests**

Run: `pnpm -F native test -- locales`
Expected: PASS — 3 tests.

- [ ] **Step 7: Commit**

```bash
git add apps/native/package.json apps/native/locales pnpm-lock.yaml
git commit -m "feat(native): add i18n deps + en/de catalogs with error keys"
```

---

### Task 14: Mobile i18next setup (broto pattern)

**Files:**
- Create: `apps/native/lib/i18n/index.ts`
- Create: `apps/native/lib/i18n/i18next.d.ts`
- Modify: `apps/native/app/_layout.tsx`

- [ ] **Step 1: Write `apps/native/lib/i18n/index.ts`**

```ts
/* eslint-disable import/no-named-as-default-member -- i18n is the i18next instance; .use()/.t() are methods, not named exports. */
// Standalone i18next setup for the mobile app, mirroring the broto pattern
// (i18next + react-i18next + expo-localization). Resources are inline so init
// is synchronous and `t` is usable immediately, including outside components.
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { getLocales } from "expo-localization";
import * as SecureStore from "expo-secure-store";

import en from "@/locales/en";
import de from "@/locales/de";

export const resources = {
  en: { translation: en },
  de: { translation: de },
} as const;

export type TxKey = keyof typeof en;
export type LanguagePref = "system" | "en" | "de";

const SUPPORTED = ["en", "de"] as const;
const PREF_STORE_KEY = "language-pref";

function deviceLanguage(): string {
  const code = getLocales()[0]?.languageCode ?? "en";
  return (SUPPORTED as readonly string[]).includes(code) ? code : "en";
}

function resolveLanguage(pref: LanguagePref): string {
  return pref === "system" ? deviceLanguage() : pref;
}

/** Switches the active language at runtime and persists the preference. */
export function applyLanguage(pref: LanguagePref): void {
  void i18n.changeLanguage(resolveLanguage(pref));
  void SecureStore.setItemAsync(PREF_STORE_KEY, pref);
}

/** Reads the persisted preference (call once on boot) and applies it. */
export async function restoreLanguage(): Promise<void> {
  const stored = (await SecureStore.getItemAsync(PREF_STORE_KEY)) as LanguagePref | null;
  if (stored) {
    await i18n.changeLanguage(resolveLanguage(stored));
  }
}

void i18n.use(initReactI18next).init({
  compatibilityJSON: "v4",
  resources,
  lng: deviceLanguage(),
  fallbackLng: "en",
  interpolation: { escapeValue: false },
  defaultNS: "translation",
});

export default i18n;
```

- [ ] **Step 2: Write `apps/native/lib/i18n/i18next.d.ts`**

```ts
import "i18next";
import type en from "@/locales/en";

declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "translation";
    resources: {
      translation: typeof en;
    };
  }
}
```

- [ ] **Step 3: Import i18n + restore language in `apps/native/app/_layout.tsx`**

Add these imports at the top of the file (after the existing imports):

```ts
import { useEffect } from "react";
import i18n, { restoreLanguage } from "@/lib/i18n";
import { I18nextProvider } from "react-i18next";
```

Inside the `Layout` component body (before `return`), add:

```ts
  useEffect(() => {
    void restoreLanguage();
  }, []);
```

Wrap the existing provider tree with `<I18nextProvider i18n={i18n}>`. The new `return` becomes:

```tsx
  return (
    <I18nextProvider i18n={i18n}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        {/* ...existing OTAUpdatesProvider tree unchanged... */}
      </GestureHandlerRootView>
    </I18nextProvider>
  );
```

> Keep the entire existing `OTAUpdatesProvider` → `QueryClientProvider` → ... subtree exactly as-is; only the outer `<I18nextProvider>` wrapper and the `useEffect` are added.

- [ ] **Step 4: Typecheck the native app**

Run: `pnpm -F native check-types`
Expected: PASS.

- [ ] **Step 5: Verify the app config still resolves (smoke)**

Run: `pnpm -F native exec expo config --type public`
Expected: prints config JSON, no errors.

- [ ] **Step 6: Commit**

```bash
git add apps/native/lib/i18n apps/native/app/_layout.tsx
git commit -m "feat(native): standalone i18next setup (expo-localization) + provider"
```

---

### Task 15: Localized query toast + Expo Router ErrorBoundary

**Files:**
- Create: `apps/native/lib/toast-bridge.ts`
- Create: `apps/native/components/query-toast-bridge.tsx`
- Create: `apps/native/components/error-boundary.tsx`
- Modify: `apps/native/utils/orpc.ts`
- Modify: `apps/native/app/_layout.tsx`
- Modify: `apps/native/app/+not-found.tsx`

- [ ] **Step 1: Write `apps/native/lib/toast-bridge.ts`**

```ts
// Bridges module-level code (the QueryCache.onError handler) to HeroUI Native's
// useToast() hook, which can only be read inside a component. A root component
// registers the handler; non-component code calls showErrorToast().
type ToastHandler = (message: string) => void;

let handler: ToastHandler | null = null;

export function setToastHandler(next: ToastHandler | null): void {
  handler = next;
}

export function showErrorToast(message: string): void {
  handler?.(message);
}
```

- [ ] **Step 2: Write `apps/native/components/query-toast-bridge.tsx`**

```tsx
import { useEffect } from "react";
import { useToast } from "heroui-native";

import { setToastHandler } from "@/lib/toast-bridge";

/** Registers a toast handler so module-level query errors can surface a toast. */
export function QueryToastBridge() {
  const { toast } = useToast();

  useEffect(() => {
    setToastHandler((message) => toast.show({ variant: "danger", label: message }));
    return () => setToastHandler(null);
  }, [toast]);

  return null;
}
```

> If `useToast`/`toast.show` is not exported from `heroui-native`, match the call used in `apps/native/components/sign-in.tsx` (it already uses `useToast()` + `toast.show({ variant, label })`).

- [ ] **Step 3: Update `apps/native/utils/orpc.ts` query error handler**

Add imports at the top:

```ts
import { resolveErrorMessage } from "@template-cloudflare/errors";

import i18n from "@/lib/i18n";
import { showErrorToast } from "@/lib/toast-bridge";
```

Replace the `onError` body:

```ts
    onError: (error) => {
      console.error(error);
      showErrorToast(resolveErrorMessage(error, (key, params) => i18n.t(key as never, params)));
    },
```

- [ ] **Step 4: Write `apps/native/components/error-boundary.tsx`**

```tsx
import type { ErrorBoundaryProps } from "expo-router";
import { Button, Surface } from "heroui-native";
import { Text, View } from "react-native";

import i18n from "@/lib/i18n";

/** Localized fallback for Expo Router's per-route ErrorBoundary. */
export function AppErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <Surface className="flex-1 items-center justify-center gap-4 p-6">
      <Text className="text-foreground text-xl font-semibold">{i18n.t("ERROR_TITLE")}</Text>
      <Text className="text-muted-foreground text-center">
        {__DEV__ ? error.message : i18n.t("ERROR_DESC")}
      </Text>
      <Button onPress={retry}>{i18n.t("ERROR_RETRY")}</Button>
      <View />
    </Surface>
  );
}
```

> Verify `Surface`/`Button` import names against `apps/native/app/+not-found.tsx` (it already uses HeroUI Native `Surface` + `Button`). Adjust class names to match the existing styling conventions.

- [ ] **Step 5: Mount the bridge + export ErrorBoundary in `apps/native/app/_layout.tsx`**

Add imports:

```ts
import { QueryToastBridge } from "@/components/query-toast-bridge";
export { AppErrorBoundary as ErrorBoundary } from "@/components/error-boundary";
```

Render `<QueryToastBridge />` inside the `HeroUINativeProvider` (so `useToast` has its provider), as a sibling of `<StackLayout />`:

```tsx
              <HeroUINativeProvider>
                <QueryToastBridge />
                <StackLayout />
              </HeroUINativeProvider>
```

- [ ] **Step 6: Localize the existing not-found screen `apps/native/app/+not-found.tsx`**

Replace hardcoded English strings with `i18n.t(...)` (or `useTranslation`). Add `import { useTranslation } from "react-i18next";`, call `const { t } = useTranslation();`, and use `t("ERROR_404_TITLE")` and `t("ERROR_404_BACK")` for the title and the home button label.

- [ ] **Step 7: Typecheck**

Run: `pnpm -F native check-types`
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add apps/native/lib/toast-bridge.ts apps/native/components/query-toast-bridge.tsx apps/native/components/error-boundary.tsx apps/native/utils/orpc.ts apps/native/app/_layout.tsx apps/native/app/+not-found.tsx
git commit -m "feat(native): localized query toast bridge + Expo Router ErrorBoundary"
```

---

## Phase 5 — Documentation

### Task 16: Operational guide

**Files:**
- Create: `docs/error-handling.md`

- [ ] **Step 1: Write `docs/error-handling.md`**

````markdown
# Error Handling

End-to-end, typed, localizable error handling. The server emits **stable error
codes** (logged in full for debugging); clients map codes to **localized
messages** via i18n. The server never sends localized strings.

## Packages & files

| Concern | Location |
| --- | --- |
| Error code registry (`APP_ERRORS`), code→key map, `resolveErrorMessage` | `packages/errors` |
| Server interceptor (debug log + Zod normalize) | `@template-cloudflare/errors/server` |
| API base procedure (`.errors(APP_ERRORS)`) | `packages/api/src/index.ts` |
| Web localized messages | `apps/web/src/locales/{en,de}.ts` (`ERROR_CODE_*`) |
| Web error boundary / route error / query toast | `apps/web/src/components/errors/*`, `apps/web/src/utils/orpc.ts` |
| Mobile i18n + localized toast + ErrorBoundary | `apps/native/lib/i18n`, `apps/native/components/*` |

## How to add a new error code

1. Add it to `APP_ERRORS` in `packages/errors/src/codes.ts` (status, default EN message, optional `data` zod schema).
2. Add a key to `ERROR_MESSAGE_KEYS` in `packages/errors/src/keys.ts` (`satisfies` enforces this).
3. Add the `ERROR_CODE_*` string to every catalog: `apps/web/src/locales/{en,de}.ts` and `apps/native/locales/{en,de}.ts`. The locale tests fail until you do.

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

`errors` is available on every handler/middleware because the base procedure declares `.errors(APP_ERRORS)`.

## How it surfaces (clients)

- **Web query errors** → `QueryCache.onError` calls `resolveErrorMessage(error, i18n.t)` → sonner toast with retry.
- **Web route/render errors** → `RouteError` (TanStack Router `errorComponent`) and the reusable `<ErrorBoundary>` use `resolveErrorMessage`.
- **Web mutations/forms** → `useErrorMessage()` for the toast; `getFieldErrors(error)` for inline field errors.
- **Mobile query errors** → `QueryCache.onError` resolves the message and shows a HeroUI toast via the toast bridge.
- **Mobile render errors** → the root `ErrorBoundary` (Expo Router) shows a localized fallback.

## Debug vs. surface

- **Debug (server only):** `createErrorInterceptor` logs `code`, `message`, `cause`, and `stack`. Wire `{ log }` to a tracker (e.g. Sentry) later.
- **Surface (client):** only `{ code, message(EN default), data }` crosses the wire. The user-visible string is built client-side from the code.
````

- [ ] **Step 2: Commit**

```bash
git add docs/error-handling.md
git commit -m "docs(errors): operational guide for the error-handling layer"
```

---

## Final Verification

- [ ] **Step 1: Typecheck the whole repo**

Run: `pnpm check-types`
Expected: PASS for all workspaces.

- [ ] **Step 2: Run all new tests**

Run: `pnpm -F @template-cloudflare/errors test && pnpm -F @template-cloudflare/api test && pnpm -F web exec vitest run src/locales/locales.test.ts && pnpm -F native exec vitest run locales`
Expected: PASS.

- [ ] **Step 3: Lint/format**

Run: `pnpm check`
Expected: no new errors in the files this plan created/edited. (Pre-existing lint errors in untouched files are out of scope.)

- [ ] **Step 4: Web smoke (optional, manual)**

Run the web app, trigger a failing query (e.g. while logged out hit a protected query) and confirm the toast shows a localized message; switch language and confirm it changes.
```

---

## Notes for the implementer

- oRPC validation: thrown by the framework as `ORPCError("BAD_REQUEST")` with `cause instanceof ValidationError`; the interceptor remaps it to `INPUT_VALIDATION`. This matches the oRPC 1.14 docs recipe.
- The `t(key as never, params)` cast bridges react-i18next's strict `MessageKey` typing with the loosely-typed `TranslateFn`. The runtime keys are guaranteed present by the locale drift tests.
- Keep the API language-agnostic: never import locale catalogs into `packages/api` or `packages/errors`.
