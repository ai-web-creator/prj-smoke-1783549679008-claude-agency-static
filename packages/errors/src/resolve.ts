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
