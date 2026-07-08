import { Pool } from "@neondatabase/serverless";
import { env } from "@template-cloudflare/env/server";
import { drizzle } from "drizzle-orm/neon-serverless";

import * as schema from "./schema";

export function createDb() {
  // WebSocket-based Pool (Neon's official serverless driver). Works in Node (dev)
  // and natively on Cloudflare Workers (prod), and supports transactions, which
  // Better Auth relies on for signup/login.
  const pool = new Pool({ connectionString: env.DATABASE_URL });
  return drizzle(pool, { schema });
}
