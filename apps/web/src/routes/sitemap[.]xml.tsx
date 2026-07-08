import { createFileRoute } from "@tanstack/react-router";
import { languages } from "@template-cloudflare/intl";

function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function buildSitemapXml(origin: string): string {
  // Static landing template: only public marketing pages. Add new top-level
  // routes here as the site grows.
  const paths = ["/"];
  const urls = paths
    .map((path) => {
      const loc = new URL(path, origin).toString();
      const alts = [...languages, "x-default"]
        .map((lang) => {
          const href = new URL(path, origin);
          href.searchParams.set("lang", lang === "x-default" ? "en" : lang);
          return `    <xhtml:link rel="alternate" hreflang="${escapeXml(lang)}" href="${escapeXml(href.toString())}" />`;
        })
        .join("\n");
      return `  <url>\n    <loc>${escapeXml(loc)}</loc>\n${alts}\n  </url>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`;
}

function GET({ request }: { request: Request }) {
  const origin = new URL(request.url).origin;
  return new Response(buildSitemapXml(origin), {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}

export const Route = createFileRoute("/sitemap.xml")({
  server: { handlers: { GET } },
});
