import type { AppErrorCode } from "./codes";

/**
 * Maps each error code to the i18n key catalogs must provide. `UNKNOWN` is
 * client-only (network/parse failures, never-defined codes). The `satisfies`
 * clause guarantees every AppErrorCode has a key at compile time.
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
