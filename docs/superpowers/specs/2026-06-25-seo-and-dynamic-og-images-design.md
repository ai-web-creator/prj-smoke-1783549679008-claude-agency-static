# SEO Meta + Dynamic OG Images — Design Spec

**Date:** 2026-06-25
**Status:** Approved (design)
**Scope:** Localized SEO meta (title/description/canonical/hreflang/OG/Twitter) across all web routes, plus runtime dynamic Open Graph image generation on Cloudflare Workers via Takumi (WASM), with a 3-template registry (default/post/profile), example public content routes, and per-locale caching.

## Problem

The template ships almost no SEO surface:

- **Meta:** only `apps/web/src/routes/__root.tsx` sets head tags — `charSet`, `viewport`, and a static `title: "My App"`. No per-route meta, no description, no canonical, no Open Graph / Twitter Card, no `hreflang`.
- **OG images:** none. No way to produce per-page share images.
- **i18n mismatch:** the app has working i18n (`i18next` + `react-i18next`, `en`/`de`, cookie-based with SSR sync via `setSSRLanguage()` in `packages/intl`), but **meta is not localized** — titles/descriptions/OG are language-agnostic, so the template's strongest feature (i18n) is invisible to crawlers and social unfurlers.
- **No sitemap** (only a permissive `public/robots.txt`).

We want a reference implementation a template consumer can copy: every route gets correct localized meta, and pages can produce branded, per-locale OG images at the edge.

## Decisions (locked)

- **Engine:** **Takumi** via `@takumi-rs/image-response/wasm` + `@takumi-rs/wasm`. It is the only engine purpose-built for the workerd runtime ("Node loads the native binding; Cloudflare Workers and browsers load the WASM build"), exposes a `next/og`-compatible `ImageResponse`, and renders JSX without a headless browser.
- **Scope:** dynamic-heavy — a `seo()` helper for all routes **plus** three OG templates (`default`, `post`, `profile`) behind a typed registry **plus** a dynamic generation route.
- **Localization:** **fully localized** — meta (title/description/canonical), `hreflang` alternates, **and** OG image text per locale (`en`/`de`); OG cache key includes locale.
- **Demo:** add real **example public routes** — `/posts/$slug` (post template) and `/u/$handle` (profile template) backed by typed **mock data**; `index`/`login` use the default template.
- **Placement:** web-app-local — `apps/web/src/lib/seo/` and `apps/web/src/og/`. No new shared package (this is web-specific; native has its own SEO story).
- **Font:** **Inter** TTF, weights 400 + 700, bundled as `?arraybuffer`. TTF (not WOFF2) — raw bytes, no decompression cost on the Worker; covers German diacritics (ä/ö/ü/ß).

## Approaches considered

| Approach | Engine | workerd fit | Cost | Verdict |
|---|---|---|---|---|
| **A. Takumi WASM** | Rust→WASM, `ImageResponse` | Built for it; `initSync` once per isolate, reuse renderer | WASM (~1–2 MB) + fonts | ✅ chosen |
| B. Satori + resvg-wasm | JS satori + resvg WASM (`workers-og`, `@jxdltd/tanstack/og`) | Works, two WASM hops, slower/larger | satori + resvg WASM | rejected — heavier, no upside |
| C. Build-time static OG | Pre-render PNGs at build | n/a | none | rejected — cannot do per-page **localized** dynamic images |

## Architecture

```
apps/web/src/
  lib/seo/
    seo.ts            seo(): builds TanStack head() meta[]/links[] (localized)
    locale.ts         resolveRequestLocale(): cookie → "en"|"de" (server)
    og-url.ts         buildOgUrl({ template, locale, params }) → "/api/og/...?..."
    seo.test.ts       snapshot meta per locale + hreflang
  og/
    config.ts         OG_SIZE = { width:1200, height:630 }, site constants
    fonts.ts          Inter 400/700 imported as arraybuffer, exported as bytes
    templates/
      default.tsx     brand/title/subtitle
      post.tsx        title + author + date
      profile.tsx     avatar (initials) + name + handle + bio
    registry.ts       defineOgTemplate map: name → (params, locale, t) → JSX + zod params schema
    render.ts         module-scope initSync(wasm) + renderer; renderOg(name, params, locale)
  routes/
    api/og/$.tsx      GET → validate query (zod) → renderOg → ImageResponse(PNG) + cache headers
    sitemap[.]xml.tsx GET → localized <urlset> with xhtml:link hreflang alternates
    posts/$slug.tsx   loader(mock) + head(seo + post OG)
    u/$handle.tsx     loader(mock) + head(seo + profile OG)
    index.tsx         head(seo + default OG)
    login.tsx         head(seo + default OG)
    __root.tsx        head(seo defaults: site title template, default OG, og:site_name)
  data/
    posts.ts          typed mock posts (slug → {title, excerpt, author, date, ...})
    profiles.ts       typed mock profiles (handle → {name, bio, ...})
```

### 1. SEO meta layer (`lib/seo`)

`seo(input)` returns `{ meta, links }` suitable for spreading into a route `head()`:

```ts
type SeoInput = {
  title: string;                 // already-translated string (caller uses i18n t())
  description: string;
  path: string;                  // canonical path, e.g. "/posts/hello"
  locale: "en" | "de";
  image?: string;                // absolute OG image URL (from buildOgUrl)
  type?: "website" | "article" | "profile";
};
```

It emits: `title`, `meta description`, `link canonical`, `og:title/description/image/type/url/site_name/locale`, `og:locale:alternate`, `twitter:card=summary_large_image` + `twitter:title/description/image`, and `<link rel="alternate" hreflang>` for `en`, `de`, and `x-default`. Absolute URLs are built from a configured site origin (env: `PUBLIC_SITE_URL`, falling back to request origin during SSR).

`resolveRequestLocale()` reuses the existing i18n cookie (`I18N_COOKIE_NAME`) the same way `setSSRLanguage()` does, so meta locale always matches rendered content. Routes call it in `beforeLoad`/`loader` (locale already resolved at root) and pass translated strings + locale into `seo()`.

Root `head()` provides defaults (site name, title template `"%s · My App"`, default OG image, `og:site_name`); child routes override.

### 2. OG generation service (`routes/api/og/$.tsx` + `og/render.ts`)

- WASM is initialized **at module scope** (once per isolate), not per request:
  ```ts
  import { initSync, Renderer } from "@takumi-rs/wasm";
  import wasm from "@takumi-rs/wasm/takumi_wasm_bg.wasm";
  import ImageResponse from "@takumi-rs/image-response/wasm";
  initSync({ module: wasm });
  // register Inter 400/700 font bytes on a reused renderer (issue #286: fonts
  // are NOT auto-discovered on Workers — must be loaded explicitly as bytes)
  ```
- `GET` handler: parse `params._splat`/search → `{ template, locale, ...params }`, validate with **zod** (per-template params schema from the registry), look up the template, render to PNG via `ImageResponse`, return with:
  - `Content-Type: image/png`
  - `Cache-Control: public, max-age=31536000, immutable`
  - `ETag` derived from `(template, locale, params)` (stable hash); `304` on `If-None-Match`.
- Invalid/unknown template or failed validation → render a minimal fallback image (still 1200×630) with `Cache-Control: no-store`, plus log via the existing error logger.

**URL shape:** `/api/og/<template>?locale=de&title=...&...`. `buildOgUrl()` is the single source consumers use, so meta and the image stay in sync.

### 3. Templates + registry (`og/`)

`registry.ts` maps template name → `{ paramsSchema (zod), render(params, locale, t) → JSX }`. Templates are plain JSX with inline styles (Takumi supports Tailwind-style `tw`, but inline styles keep zero build coupling). 1200×630. Text comes from passed params and/or i18n keys resolved at render time (German + English baked per `locale`). `defineOgTemplate()` gives type-safety so `buildOgUrl` params are checked against the template.

Fonts (`og/fonts.ts`): `import Inter400 from "../assets/Inter-Regular.ttf?arraybuffer"` etc., exported as `Uint8Array` for renderer registration.

### 4. Example routes + mock data

- `data/posts.ts`, `data/profiles.ts`: small typed records, no DB.
- `routes/posts/$slug.tsx`: `loader` reads mock post (404 via existing NotFound when missing), `head()` = `seo({ type:"article", image: buildOgUrl({template:"post", locale, params}) })`.
- `routes/u/$handle.tsx`: same with profile template.
- `index`/`login`: default template.

### 5. Sitemap

`routes/sitemap[.]xml.tsx` server route emits a localized `<urlset>` enumerating public routes (home, login, demo posts, demo profiles) with `xhtml:link rel="alternate" hreflang` per locale. `public/robots.txt` updated to reference `Sitemap: <origin>/sitemap.xml`.

## Caching & performance

- Renderer + WASM + fonts initialized once per isolate; reused across requests.
- Immutable long-cache + content ETag on OG responses → Cloudflare edge cache serves repeats without re-rendering.
- Cache key includes locale (per the fully-localized decision), so `en`/`de` images are distinct entries.

## Error handling

Reuse the existing typed error/logging stack (`@template-cloudflare/errors`, the shared error logger used by `api/rpc/$.ts`). OG route failures log structured debug info and return a fallback image rather than a 500, so a broken share image never blocks page rendering.

## Testing

- **vitest** unit: `seo()` output snapshot per locale (asserts canonical, hreflang en/de/x-default, og/twitter tags, title template).
- **vitest** unit: OG query validation (zod) accept/reject cases; ETag stability + cache-key includes locale.
- **Smoke (Node dev runtime):** call the OG handler for each template/locale, assert `image/png` + non-empty bytes + 1200×630 (decode header).
- Type-check passes (`turbo check-types`); lint/format via `oxlint`/`oxfmt`.

## Risks / to verify during implementation

1. **`.wasm` bundling:** confirm `@takumi-rs/wasm/takumi_wasm_bg.wasm` import + `initSync` works under `@cloudflare/vite-plugin` (prod/workerd) **and** the Nitro Node dev runtime. If the import form differs between dev and prod, isolate it behind `render.ts` with an isomorphic guard.
2. **Worker bundle size:** WASM (~1–2 MB) + 2 Inter TTFs must stay under the Worker size limit. Mitigation: subset Inter to Latin + Latin-Extended-A if needed; consider single weight.
3. **Fonts on workerd (issue #286):** fonts must be explicitly registered as bytes; verify glyphs (incl. ä/ö/ü/ß) render on the deployed Worker, not just dev.
4. **`?arraybuffer` import support:** confirm Vite/Cloudflare plugin supports `?arraybuffer` (fallback: `?url` + fetch at init, or base64 inline).

## Out of scope

- JSON-LD / structured data (could be a follow-up via the same `seo()` extension point).
- Native (`apps/native`) SEO.
- Real CMS/DB-backed content (mock data only — this is a template demo).
- Per-route OG for authenticated pages (dashboard/settings/etc. stay default; they're private).
