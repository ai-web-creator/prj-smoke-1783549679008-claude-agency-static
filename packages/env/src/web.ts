import { createEnv } from "@t3-oss/env-core";
import { z } from "zod";

export const env = createEnv({
  clientPrefix: "VITE_",
  client: {
    // Optional. When unset, canonical/og:image/sitemap URLs fall back to the
    // current request origin (server) / window.location.origin (client), so the
    // app works out of the box on any deploy. Set this to your public origin to
    // pin a stable production canonical that survives preview deploys. See the
    // resolution logic + prod nudge in apps/web/src/lib/seo/og-url.ts.
    VITE_SITE_URL: z.url().optional(),
  },
  runtimeEnv: (import.meta as any).env,
  emptyStringAsUndefined: true,
});
