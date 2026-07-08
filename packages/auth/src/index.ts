import { expo } from "@better-auth/expo";
import { createDb } from "@template-cloudflare/db";
import * as schema from "@template-cloudflare/db/schema/auth";
import { env } from "@template-cloudflare/env/server";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { tanstackStartCookies } from "better-auth/tanstack-start";

// Mobile / native deep-link schemes that are always trusted (the Expo app calls
// the API cross-origin with these as its Origin).
const NATIVE_TRUSTED_ORIGINS = ["template-cloudflare://", "exp://", "http://localhost:8081"];

// Resolve the public origin this request came in on. On Cloudflare Workers the
// incoming `request.url` already carries the public host (workers.dev, a PR
// preview, or a custom domain); `x-forwarded-host` covers any proxy in front.
function resolveOrigin(request: Request): string | undefined {
  try {
    const url = new URL(request.url);
    const host = request.headers.get("x-forwarded-host") ?? url.host;
    const proto = request.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "");
    return host ? `${proto}://${host}` : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Build a Better-Auth instance for the current request.
 *
 * The base URL and trusted origins are derived from the incoming request, so the
 * app works on whatever URL it is deployed to (workers.dev, a per-PR preview, or
 * a custom domain) with NO per-environment configuration. `BETTER_AUTH_URL` and
 * `CORS_ORIGIN` remain available as optional overrides if you need to pin them.
 *
 * Pass the request wherever you have it (the `/api/auth` handler and the oRPC
 * context). Calling without a request falls back to the env overrides only.
 */
export function createAuth(request?: Request) {
  const db = createDb();
  const requestOrigin = request ? resolveOrigin(request) : undefined;

  return betterAuth({
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: schema,
    }),
    // Allowlist for CSRF/redirect protection. Dedupe + drop empties so a missing
    // optional override never injects an invalid entry.
    trustedOrigins: [
      ...new Set(
        [requestOrigin, env.BETTER_AUTH_URL, env.CORS_ORIGIN, ...NATIVE_TRUSTED_ORIGINS].filter(
          (origin): origin is string => Boolean(origin),
        ),
      ),
    ],
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
      disableSignUp: false
    },
    // Rate limiting (on by default in production, off in dev). Persist counters in
    // the database so limits hold across Cloudflare Worker isolates — in-memory
    // storage would reset per isolate and never actually throttle. Requires the
    // `rate_limit` table (see packages/db/src/schema/auth.ts -> run db:push).
    rateLimit: {
      storage: "database",
      // Tighten the brute-force-prone credential endpoints (defaults are looser).
      customRules: {
        "/sign-in/email": { window: 60, max: 5 },
        "/sign-up/email": { window: 60, max: 5 },
        "/forget-password": { window: 60, max: 3 },
        "/reset-password": { window: 60, max: 3 },
      },
    },
    session: {
      // Cache the session in a short-lived signed cookie so getSession() validates
      // from the cookie instead of hitting Postgres/Neon on every request — a big
      // latency win on Workers. Revocation/expiry still invalidates it automatically.
      cookieCache: {
        enabled: true,
        maxAge: 5 * 60, // 5 minutes
        strategy: "compact", // signed (HMAC) base64url; session has no sensitive data
      },
    },
    advanced: {
      ipAddress: {
        // On Cloudflare, the authoritative client IP is `cf-connecting-ip`.
        // x-forwarded-for is a fallback (e.g. local dev / other proxies).
        ipAddressHeaders: ["cf-connecting-ip", "x-forwarded-for"],
      },
    },
    user: {
			deleteUser: {
				enabled: true,
			},
		},
		logger: {
			level: "info",
		},
    secret: env.BETTER_AUTH_SECRET,
    // Optional override wins; otherwise use the request's own origin.
    baseURL: env.BETTER_AUTH_URL || requestOrigin,
    // The cookie integration plugin must be LAST so it can forward `Set-Cookie`
    // headers produced by any plugin's `hooks.after` (e.g. expo) to the framework.
    plugins: [expo(), tanstackStartCookies()],
  });
}
