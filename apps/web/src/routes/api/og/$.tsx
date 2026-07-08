import { createFileRoute } from "@tanstack/react-router";

import type { OgLocale } from "@/og/config";
import { ogETag } from "@/og/og-etag";
import { parseOgParams } from "@/og/registry";
import { renderOgImage } from "@/og/render";

const LOCALES = new Set(["en", "de"]);

async function GET({ request, params }: { request: Request; params: { _splat?: string } }) {
  const url = new URL(request.url);
  const template = (params._splat ?? "").replace(/^\/+|\/+$/g, "");
  const raw = Object.fromEntries(url.searchParams.entries());
  const { locale: localeRaw, ...templateParams } = raw;
  const locale: OgLocale = LOCALES.has(localeRaw) ? (localeRaw as OgLocale) : "en";

  let parsed: ReturnType<typeof parseOgParams>;
  try {
    parsed = parseOgParams(template, templateParams);
  } catch {
    return new Response("Invalid OG request", {
      status: 400,
      headers: { "Cache-Control": "no-store" },
    });
  }

  // Compute the ETag from the zod-validated/stripped params (the same object
  // the image renders from), not the raw searchParams — this drops junk query
  // keys (e.g. utm=) so they don't fragment the cache. Schema fields are all
  // strings, so coerce defensively to satisfy ogETag's string-value contract.
  const etagParams: Record<string, string> = Object.fromEntries(
    Object.entries(parsed.params as Record<string, unknown>).map(([k, v]) => [k, String(v)]),
  );
  const etag = ogETag({ template, locale, params: etagParams });
  if (request.headers.get("if-none-match") === etag) {
    return new Response(null, { status: 304, headers: { ETag: etag } });
  }

  const image = await renderOgImage({
    template: parsed.template,
    params: parsed.params,
    locale,
  });

  const headers = new Headers(image.headers);
  headers.set("Content-Type", "image/png");
  headers.set("Cache-Control", "public, max-age=31536000, immutable");
  headers.set("ETag", etag);
  return new Response(image.body, { status: 200, headers });
}

export const Route = createFileRoute("/api/og/$")({
  server: { handlers: { GET } },
});
