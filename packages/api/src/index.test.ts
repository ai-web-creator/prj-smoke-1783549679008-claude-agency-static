import { createRouterClient } from "@orpc/server";
import { describe, expect, it } from "vitest";

import { protectedProcedure } from "./index";

// A minimal protected router so the test stays free of the db/env import chain
// (the real appRouter pulls in @template-cloudflare/db → env validation).
// createRouterClient uses the provided context directly, so requireAuth runs
// and throws errors.UNAUTHORIZED() before any handler.
const router = {
  privateData: protectedProcedure.handler(() => ({ ok: true })),
};

describe("protected procedures", () => {
  it("throws a typed UNAUTHORIZED error when there is no session", async () => {
    const client = createRouterClient(router, {
      context: { auth: null, session: null },
    });

    await expect(client.privateData()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });
});
