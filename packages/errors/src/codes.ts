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
