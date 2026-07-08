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
