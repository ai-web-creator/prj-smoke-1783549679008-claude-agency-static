import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { env } from "@template-cloudflare/env/web";

import type { OgLocale } from "@/og/config";
import type { OgTemplateName } from "@/og/registry";

function configuredOrigin(): string | undefined {
  const v = env.VITE_SITE_URL?.trim();
  return v ? v.replace(/\/+$/, "") : undefined;
}

/**
 * The absolute origin used for canonical, hreflang, sitemap, and OG image URLs.
 *
 * Resolution order:
 *  1. An explicit `VITE_SITE_URL` — preferred, so the canonical stays a stable
 *     production origin even on preview deploys.
 *  2. Otherwise the current request origin (server) / `window.location.origin`
 *     (client) — so OG images and canonical work out-of-the-box on any deploy
 *     with zero configuration (this is what makes the template "just work").
 *  3. `http://localhost:3005` only outside a request context (e.g. unit tests).
 */
export const resolveSiteOrigin = createIsomorphicFn()
  .server((): string => {
    const configured = configuredOrigin();
    if (configured) return configured;
    try {
      return new URL(getRequest().url).origin;
    } catch {
      return "http://localhost:3005";
    }
  })
  .client((): string => configuredOrigin() ?? window.location.origin);

// Nudge (not a hard failure): in production without VITE_SITE_URL we fall back to
// the request origin, which works but ties the canonical to whatever host served
// the request. Set VITE_SITE_URL to pin a stable production origin.
if (import.meta.env.PROD && !configuredOrigin()) {
  console.warn(
    "[seo] VITE_SITE_URL is not set — canonical/OG URLs use the request origin. Set VITE_SITE_URL to your public origin for a stable canonical.",
  );
}

export function buildOgUrl(input: {
  template: OgTemplateName;
  locale: OgLocale;
  params: Record<string, string>;
}): string {
  const url = new URL(`/api/og/${input.template}`, resolveSiteOrigin());
  url.searchParams.set("locale", input.locale);
  for (const [k, v] of Object.entries(input.params)) url.searchParams.set(k, v);
  return url.toString();
}
