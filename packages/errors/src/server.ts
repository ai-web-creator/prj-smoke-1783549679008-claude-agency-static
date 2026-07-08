import { ORPCError, ValidationError } from "@orpc/server";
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
 * Builds the error callback for the oRPC HTTP handlers. Wrap it at the call site
 * with `onError(...)` so oRPC's contextual typing flows through:
 *
 *   new RPCHandler(router, { interceptors: [onError(createErrorHandler())] })
 *
 * It logs the full technical error for debugging, then normalizes Zod
 * input-validation failures into a defined INPUT_VALIDATION error (with
 * flattened field errors) so clients get a stable, structured shape instead of
 * a raw BAD_REQUEST.
 */
export function createErrorHandler({ log = defaultLog }: { log?: (error: unknown) => void } = {}) {
  return (error: unknown): void => {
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
  };
}
