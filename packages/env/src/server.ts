import { createEnv } from "@t3-oss/env-core";
import { config } from "dotenv";
import { z } from "zod";

// Load .env for local/node development (Nitro dev runs in Node). On Cloudflare
// Workers there is no .env file and `process.env` is auto-populated from the
// Worker's vars/secrets (nodejs_compat + compatibility_date >= 2025-04-01), so
// this call is a harmless no-op in production. Validation runs at runtime (first
// import), where process.env is populated in both environments.
config();

export const env = createEnv({
  server: {
    DATABASE_URL: z.url(),
    BETTER_AUTH_SECRET: z.string().min(1),
    BETTER_AUTH_URL: z.url().optional(),
    CORS_ORIGIN: z.string().optional(),
    STORAGE_BUCKET: z.string().min(1),
    STORAGE_REGION: z.string().default("auto"),
    STORAGE_ENDPOINT: z.url(),
    STORAGE_ACCESS_KEY_ID: z.string().min(1),
    STORAGE_SECRET_ACCESS_KEY: z.string().min(1),
    STORAGE_PUBLIC_BASE_URL: z.url().optional(),
  },
  runtimeEnv: process.env,
  emptyStringAsUndefined: true,
});
