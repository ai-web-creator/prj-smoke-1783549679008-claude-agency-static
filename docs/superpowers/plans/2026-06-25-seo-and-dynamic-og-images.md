# SEO Meta + Dynamic OG Images Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the template localized SEO meta on every route plus runtime, per-locale dynamic Open Graph images generated at the edge with Takumi.

**Architecture:** A web-local `seo()` helper builds TanStack `head()` meta/links (title/description/canonical/hreflang/OG/Twitter) from i18n keys and the request locale. A `/api/og/$` server route renders 1200×630 PNGs via Takumi's `ImageResponse`, dispatching to one of three JSX templates (default/post/profile) behind a typed, zod-validated registry. Locale is resolved `?lang=` → cookie → `"en"`, making localized variants crawlable; OG responses are immutable-cached with content ETags keyed by `(template, locale, params)`.

**Tech Stack:** TanStack Start (React 19) on Cloudflare Workers (workerd, `nodejs_compat`), Takumi (`takumi-js`), zod, i18next (`@template-cloudflare/intl`), vitest.

## Global Constraints

- Runtime: Cloudflare Workers (workerd) in prod, Nitro/Node in dev — all OG code must run on **both**. No Node-only APIs (no `sharp`, no `fs`).
- Package manager: **pnpm** (`pnpm --filter web add ...`). Deps use the workspace **catalog** where one exists (`zod` is `catalog:`).
- Lint/format: `oxlint` + `oxfmt` (run `pnpm check` at repo root). Tests: `pnpm --filter web test` (vitest). Types: `pnpm --filter web check-types`.
- i18n: locale keys are `UPPER_SNAKE_CASE` in `apps/web/src/locales/{en,de}.ts`; every key added to `en.ts` MUST be added to `de.ts` (enforced by `locales.test.ts`). The `MessageKey` type lives at `apps/web/src/lib/i18n-keys`.
- Locale set: exactly `["en", "de"]` (from `@template-cloudflare/intl` `languages`). Default `"en"`.
- OG image size: **1200 × 630**. OG cache: `Cache-Control: public, max-age=31536000, immutable` + ETag.
- No AI attribution in commit messages.
- All new files web-local under `apps/web/src/` (no new shared package).

---

## File Structure

- `apps/web/public/fonts/Inter-Regular.ttf`, `Inter-Bold.ttf` — bundled OG fonts (Latin + Latin-Ext, covers ä/ö/ü/ß).
- `apps/web/src/og/config.ts` — `OG_SIZE`, `SITE` constants, `OgLocale` type.
- `apps/web/src/og/fonts.ts` — lazy + memoized fetch of the two TTFs → `loadOgFonts(baseUrl)`.
- `apps/web/src/og/templates/{default,post,profile}.tsx` — JSX template renderers.
- `apps/web/src/og/registry.ts` — `defineOgTemplate`, `OG_TEMPLATES`, param zod schemas, `OgTemplateName`.
- `apps/web/src/og/render.ts` — `renderOgImage({ template, locale, params, baseUrl })` → `Response` (PNG).
- `apps/web/src/og/og-etag.ts` — stable hash → ETag from `(template, locale, params)`.
- `apps/web/src/routes/api/og/$.tsx` — GET handler.
- `apps/web/src/lib/seo/locale.ts` — `resolveRequestLocale()` (`?lang?` → cookie → `"en"`).
- `apps/web/src/lib/seo/og-url.ts` — `buildOgUrl({ template, locale, params })`.
- `apps/web/src/lib/seo/seo.ts` — `seo()` → `{ meta, links }`.
- `apps/web/src/data/posts.ts`, `apps/web/src/data/profiles.ts` — typed mock content.
- `apps/web/src/routes/posts/$slug.tsx`, `apps/web/src/routes/u/$handle.tsx` — demo routes.
- `apps/web/src/routes/sitemap[.]xml.tsx` — localized sitemap.
- Modify: `apps/web/src/routes/__root.tsx` (default seo), `index.tsx`, `login.tsx` (per-route seo), `apps/web/src/locales/{en,de}.ts` (SEO keys), `packages/env/src/web.ts` (`VITE_SITE_URL`), `apps/web/public/robots.txt` (sitemap line).

---

### Task 1: Takumi foundation — render one OG image end-to-end

Establishes the riskiest integration first (Takumi on both runtimes + font loading) and proves it with a real PNG before any abstraction is built.

**Files:**
- Add: `apps/web/public/fonts/Inter-Regular.ttf`, `apps/web/public/fonts/Inter-Bold.ttf`
- Create: `apps/web/src/og/config.ts`, `apps/web/src/og/fonts.ts`, `apps/web/src/routes/api/og/$.tsx`
- Test: `apps/web/src/og/fonts.test.ts`

**Interfaces:**
- Produces: `OG_SIZE: { width: 1200; height: 630 }`, `type OgLocale = "en" | "de"`, `SITE` (from `config.ts`); `loadOgFonts(baseUrl: string): Promise<Array<{ name: string; data: Uint8Array; weight: number }>>` (from `fonts.ts`).

- [ ] **Step 1: Install Takumi**

```bash
pnpm --filter web add takumi-js
# If the Worker build later fails to init WASM, also add the low-level edge build:
#   pnpm --filter web add @takumi-rs/wasm
# and switch render.ts to `import ImageResponse from "@takumi-rs/image-response/wasm"` + initSync.
```

- [ ] **Step 2: Add Inter TTFs to public/fonts**

```bash
mkdir -p apps/web/public/fonts
curl -fsSL -o apps/web/public/fonts/Inter-Regular.ttf \
  https://github.com/rsms/inter/raw/v4.1/docs/font-files/Inter-Regular.ttf
curl -fsSL -o apps/web/public/fonts/Inter-Bold.ttf \
  https://github.com/rsms/inter/raw/v4.1/docs/font-files/Inter-Bold.ttf
ls -la apps/web/public/fonts   # both files non-empty (~300KB each)
```

- [ ] **Step 3: Write `config.ts`**

```ts
// apps/web/src/og/config.ts
export const OG_SIZE = { width: 1200, height: 630 } as const;

export type OgLocale = "en" | "de";

export const SITE = {
  name: "Acme Inc.",
  // Brand colors (kept in sync with the app's Tailwind theme intent).
  bg: "#0b0b0f",
  fg: "#fafafa",
  muted: "#a1a1aa",
  accent: "#6366f1",
} as const;
```

- [ ] **Step 4: Write the failing test for `loadOgFonts`**

```ts
// apps/web/src/og/fonts.test.ts
import { describe, expect, it, vi } from "vitest";

import { loadOgFonts } from "./fonts";

describe("loadOgFonts", () => {
  it("fetches both weights relative to baseUrl and returns named byte arrays", async () => {
    const fetchMock = vi.fn(async () => new Response(new Uint8Array([1, 2, 3])));
    vi.stubGlobal("fetch", fetchMock);

    const fonts = await loadOgFonts("http://localhost:3005");

    expect(fonts).toHaveLength(2);
    expect(fonts.map((f) => f.weight).sort()).toEqual([400, 700]);
    expect(fonts.every((f) => f.name === "Inter")).toBe(true);
    expect(fonts.every((f) => f.data instanceof Uint8Array && f.data.length === 3)).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith("http://localhost:3005/fonts/Inter-Regular.ttf");
    vi.unstubAllGlobals();
  });
});
```

- [ ] **Step 5: Run test, verify it fails**

Run: `pnpm --filter web exec vitest run src/og/fonts.test.ts`
Expected: FAIL — `loadOgFonts` is not defined.

- [ ] **Step 6: Implement `fonts.ts`**

```ts
// apps/web/src/og/fonts.ts
export interface OgFont {
  name: string;
  data: Uint8Array;
  weight: number;
}

const FONT_FILES: Array<{ file: string; weight: number }> = [
  { file: "Inter-Regular.ttf", weight: 400 },
  { file: "Inter-Bold.ttf", weight: 700 },
];

// Memoize per isolate so repeated OG requests do not re-fetch the fonts.
let cache: Promise<OgFont[]> | undefined;

async function fetchFont(baseUrl: string, file: string, weight: number): Promise<OgFont> {
  const res = await fetch(`${baseUrl}/fonts/${file}`);
  if (!res.ok) throw new Error(`Failed to load font ${file}: ${res.status}`);
  return { name: "Inter", data: new Uint8Array(await res.arrayBuffer()), weight };
}

export function loadOgFonts(baseUrl: string): Promise<OgFont[]> {
  cache ??= Promise.all(FONT_FILES.map((f) => fetchFont(baseUrl, f.file, f.weight)));
  return cache;
}
```

- [ ] **Step 7: Run test, verify it passes**

Run: `pnpm --filter web exec vitest run src/og/fonts.test.ts`
Expected: PASS.

- [ ] **Step 8: Create a minimal OG route that proves Takumi renders**

```tsx
// apps/web/src/routes/api/og/$.tsx
import { createFileRoute } from "@tanstack/react-router";
import ImageResponse from "takumi-js/response";

import { OG_SIZE, SITE } from "@/og/config";
import { loadOgFonts } from "@/og/fonts";

async function GET({ request }: { request: Request }) {
  const baseUrl = new URL(request.url).origin;
  const fonts = await loadOgFonts(baseUrl);

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: SITE.bg,
        color: SITE.fg,
        fontSize: 72,
        fontWeight: 700,
      }}
    >
      {SITE.name}
    </div>,
    { width: OG_SIZE.width, height: OG_SIZE.height, fonts },
  );
}

export const Route = createFileRoute("/api/og/$")({
  server: { handlers: { GET } },
});
```

- [ ] **Step 9: Verify the route renders a real PNG in dev**

```bash
pnpm --filter web dev &   # wait for "localhost:3005"
sleep 8
curl -s -D - -o /tmp/og-smoke.png http://localhost:3005/api/og/x | grep -i content-type
file /tmp/og-smoke.png    # expect: PNG image data, 1200 x 630
kill %1
```
Expected: `content-type: image/png` and a 1200×630 PNG. If WASM fails to init on the eventual Worker build, apply the `@takumi-rs/wasm` fallback noted in Step 1.

- [ ] **Step 10: Commit**

```bash
git add apps/web/public/fonts apps/web/src/og/config.ts apps/web/src/og/fonts.ts apps/web/src/og/fonts.test.ts apps/web/src/routes/api/og/\$.tsx apps/web/package.json pnpm-lock.yaml
git commit -m "feat(web): Takumi OG foundation — fonts loader + smoke render route"
```

---

### Task 2: OG template registry (default / post / profile)

**Files:**
- Create: `apps/web/src/og/templates/default.tsx`, `post.tsx`, `profile.tsx`, `apps/web/src/og/registry.ts`
- Test: `apps/web/src/og/registry.test.ts`

**Interfaces:**
- Consumes: `OG_SIZE`, `SITE`, `OgLocale` (Task 1).
- Produces:
  - `type OgTemplateName = "default" | "post" | "profile"`
  - `OG_TEMPLATES: Record<OgTemplateName, OgTemplate<any>>` where `OgTemplate<P> = { paramsSchema: z.ZodType<P>; render(params: P, locale: OgLocale): ReactElement }`
  - `parseOgParams(name: string, raw: Record<string, string>): { template: OgTemplateName; params: unknown }` (throws `ZodError` / `Error` on bad input)

- [ ] **Step 1: Write the three template renderers**

```tsx
// apps/web/src/og/templates/default.tsx
import type { ReactElement } from "react";

import { SITE } from "@/og/config";

const TAGLINE: Record<"en" | "de", string> = {
  en: "The full-stack Cloudflare starter",
  de: "Das Full-Stack-Cloudflare-Starterkit",
};

export function DefaultTemplate(
  params: { title: string; subtitle?: string },
  locale: "en" | "de",
): ReactElement {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 80,
        backgroundColor: SITE.bg,
        color: SITE.fg,
      }}
    >
      <span style={{ fontSize: 32, fontWeight: 700, color: SITE.accent }}>{SITE.name}</span>
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <span style={{ fontSize: 72, fontWeight: 700, lineHeight: 1.05 }}>{params.title}</span>
        <span style={{ fontSize: 36, fontWeight: 400, color: SITE.muted }}>
          {params.subtitle ?? TAGLINE[locale]}
        </span>
      </div>
    </div>
  );
}
```

```tsx
// apps/web/src/og/templates/post.tsx
import type { ReactElement } from "react";

import { SITE } from "@/og/config";

const BY: Record<"en" | "de", string> = { en: "by", de: "von" };

export function PostTemplate(
  params: { title: string; author: string; date?: string },
  locale: "en" | "de",
): ReactElement {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 80,
        backgroundColor: SITE.bg,
        color: SITE.fg,
      }}
    >
      <span style={{ fontSize: 30, fontWeight: 700, color: SITE.accent }}>{SITE.name}</span>
      <span style={{ fontSize: 68, fontWeight: 700, lineHeight: 1.05 }}>{params.title}</span>
      <span style={{ fontSize: 32, fontWeight: 400, color: SITE.muted }}>
        {BY[locale]} {params.author}
        {params.date ? ` · ${params.date}` : ""}
      </span>
    </div>
  );
}
```

```tsx
// apps/web/src/og/templates/profile.tsx
import type { ReactElement } from "react";

import { SITE } from "@/og/config";

function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((p) => p[0] ?? "")
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function ProfileTemplate(
  params: { name: string; handle: string; bio?: string },
  _locale: "en" | "de",
): ReactElement {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        gap: 48,
        padding: 80,
        backgroundColor: SITE.bg,
        color: SITE.fg,
      }}
    >
      <div
        style={{
          width: 220,
          height: 220,
          borderRadius: 9999,
          backgroundColor: SITE.accent,
          color: SITE.fg,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 88,
          fontWeight: 700,
        }}
      >
        {initials(params.name)}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <span style={{ fontSize: 64, fontWeight: 700 }}>{params.name}</span>
        <span style={{ fontSize: 34, fontWeight: 400, color: SITE.accent }}>@{params.handle}</span>
        {params.bio ? (
          <span style={{ fontSize: 30, fontWeight: 400, color: SITE.muted }}>{params.bio}</span>
        ) : null}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Write the failing test for the registry**

```ts
// apps/web/src/og/registry.test.ts
import { describe, expect, it } from "vitest";

import { OG_TEMPLATES, parseOgParams } from "./registry";

describe("OG registry", () => {
  it("exposes the three templates", () => {
    expect(Object.keys(OG_TEMPLATES).sort()).toEqual(["default", "post", "profile"]);
  });

  it("parses valid post params", () => {
    const out = parseOgParams("post", { title: "Hello", author: "Ada" });
    expect(out).toEqual({ template: "post", params: { title: "Hello", author: "Ada" } });
  });

  it("rejects an unknown template", () => {
    expect(() => parseOgParams("nope", { title: "x" })).toThrow(/unknown template/i);
  });

  it("rejects post params missing a required field", () => {
    expect(() => parseOgParams("post", { title: "Hello" })).toThrow();
  });

  it("renders without throwing for default", () => {
    const el = OG_TEMPLATES.default.render({ title: "Hi" }, "en");
    expect(el).toBeTruthy();
  });
});
```

- [ ] **Step 3: Run test, verify it fails**

Run: `pnpm --filter web exec vitest run src/og/registry.test.ts`
Expected: FAIL — `./registry` has no `OG_TEMPLATES`/`parseOgParams`.

- [ ] **Step 4: Implement `registry.ts`**

```ts
// apps/web/src/og/registry.ts
import type { ReactElement } from "react";
import { z } from "zod";

import type { OgLocale } from "@/og/config";
import { DefaultTemplate } from "@/og/templates/default";
import { PostTemplate } from "@/og/templates/post";
import { ProfileTemplate } from "@/og/templates/profile";

export type OgTemplateName = "default" | "post" | "profile";

export interface OgTemplate<P> {
  paramsSchema: z.ZodType<P>;
  render: (params: P, locale: OgLocale) => ReactElement;
}

function defineOgTemplate<P>(t: OgTemplate<P>): OgTemplate<P> {
  return t;
}

export const OG_TEMPLATES = {
  default: defineOgTemplate({
    paramsSchema: z.object({ title: z.string().min(1), subtitle: z.string().optional() }),
    render: DefaultTemplate,
  }),
  post: defineOgTemplate({
    paramsSchema: z.object({
      title: z.string().min(1),
      author: z.string().min(1),
      date: z.string().optional(),
    }),
    render: PostTemplate,
  }),
  profile: defineOgTemplate({
    paramsSchema: z.object({
      name: z.string().min(1),
      handle: z.string().min(1),
      bio: z.string().optional(),
    }),
    render: ProfileTemplate,
  }),
} satisfies Record<OgTemplateName, OgTemplate<any>>;

export function parseOgParams(
  name: string,
  raw: Record<string, string>,
): { template: OgTemplateName; params: unknown } {
  if (!(name in OG_TEMPLATES)) throw new Error(`Unknown template: ${name}`);
  const template = name as OgTemplateName;
  const params = OG_TEMPLATES[template].paramsSchema.parse(raw);
  return { template, params };
}
```

- [ ] **Step 5: Run test, verify it passes**

Run: `pnpm --filter web exec vitest run src/og/registry.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/og/templates apps/web/src/og/registry.ts apps/web/src/og/registry.test.ts
git commit -m "feat(web): OG template registry with default/post/profile + zod params"
```

---

### Task 3: OG render dispatch + ETag + cache headers + route wiring

**Files:**
- Create: `apps/web/src/og/og-etag.ts`, `apps/web/src/og/render.ts`
- Modify: `apps/web/src/routes/api/og/$.tsx`
- Test: `apps/web/src/og/og-etag.test.ts`

**Interfaces:**
- Consumes: `OG_TEMPLATES`, `parseOgParams`, `OgTemplateName` (Task 2); `loadOgFonts`, `OG_SIZE` (Task 1).
- Produces:
  - `ogETag(input: { template: string; locale: string; params: Record<string, string> }): string`
  - `renderOgImage(input: { template: OgTemplateName; params: unknown; locale: OgLocale; baseUrl: string }): Promise<Response>`

- [ ] **Step 1: Write the failing ETag test**

```ts
// apps/web/src/og/og-etag.test.ts
import { describe, expect, it } from "vitest";

import { ogETag } from "./og-etag";

describe("ogETag", () => {
  it("is stable for the same input regardless of key order", () => {
    const a = ogETag({ template: "post", locale: "en", params: { title: "Hi", author: "Ada" } });
    const b = ogETag({ template: "post", locale: "en", params: { author: "Ada", title: "Hi" } });
    expect(a).toBe(b);
    expect(a).toMatch(/^"[a-z0-9]+"$/);
  });

  it("differs by locale", () => {
    const en = ogETag({ template: "post", locale: "en", params: { title: "Hi", author: "Ada" } });
    const de = ogETag({ template: "post", locale: "de", params: { title: "Hi", author: "Ada" } });
    expect(en).not.toBe(de);
  });
});
```

- [ ] **Step 2: Run test, verify it fails**

Run: `pnpm --filter web exec vitest run src/og/og-etag.test.ts`
Expected: FAIL — `./og-etag` not found.

- [ ] **Step 3: Implement `og-etag.ts`**

```ts
// apps/web/src/og/og-etag.ts
// FNV-1a 32-bit — small, dependency-free, deterministic across runtimes.
function fnv1a(str: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

export function ogETag(input: {
  template: string;
  locale: string;
  params: Record<string, string>;
}): string {
  const sortedParams = Object.keys(input.params)
    .sort()
    .map((k) => `${k}=${input.params[k]}`)
    .join("&");
  return `"${fnv1a(`${input.template}|${input.locale}|${sortedParams}`)}"`;
}
```

- [ ] **Step 4: Run test, verify it passes**

Run: `pnpm --filter web exec vitest run src/og/og-etag.test.ts`
Expected: PASS.

- [ ] **Step 5: Implement `render.ts`**

```tsx
// apps/web/src/og/render.tsx
import ImageResponse from "takumi-js/response";

import type { OgLocale } from "@/og/config";
import { OG_SIZE } from "@/og/config";
import { loadOgFonts } from "@/og/fonts";
import type { OgTemplateName } from "@/og/registry";
import { OG_TEMPLATES } from "@/og/registry";

export async function renderOgImage(input: {
  template: OgTemplateName;
  params: unknown;
  locale: OgLocale;
  baseUrl: string;
}): Promise<Response> {
  const fonts = await loadOgFonts(input.baseUrl);
  const element = OG_TEMPLATES[input.template].render(input.params as never, input.locale);
  return new ImageResponse(element, {
    width: OG_SIZE.width,
    height: OG_SIZE.height,
    fonts,
  });
}
```

> Note: file is `render.tsx` (it returns JSX via the template). Update the import path accordingly.

- [ ] **Step 6: Replace the OG route with full dispatch + cache/validation**

```tsx
// apps/web/src/routes/api/og/$.tsx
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

  const etag = ogETag({ template, locale, params: templateParams });
  if (request.headers.get("if-none-match") === etag) {
    return new Response(null, { status: 304, headers: { ETag: etag } });
  }

  const image = await renderOgImage({
    template: parsed.template,
    params: parsed.params,
    locale,
    baseUrl: url.origin,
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
```

- [ ] **Step 7: Smoke-test all templates/locales in dev**

```bash
pnpm --filter web dev & sleep 8
for u in \
  "api/og/default?title=Hello" \
  "api/og/post?title=My%20Post&author=Ada&locale=de" \
  "api/og/profile?name=Ada%20Lovelace&handle=ada&locale=en"; do
  echo "$u"; curl -s -o /tmp/og.png -D - "http://localhost:3005/$u" | grep -iE "http/|content-type|etag"; file /tmp/og.png
done
curl -s -o /dev/null -w "%{http_code}\n" "http://localhost:3005/api/og/post?title=x"   # 400 (missing author)
kill %1
```
Expected: PNGs (1200×630) for valid requests, `etag` present, `400` for invalid.

- [ ] **Step 8: Commit**

```bash
git add apps/web/src/og/og-etag.ts apps/web/src/og/og-etag.test.ts apps/web/src/og/render.tsx apps/web/src/routes/api/og/\$.tsx
git commit -m "feat(web): OG render dispatch with zod validation, ETag, immutable caching"
```

---

### Task 4: Locale resolution + OG URL builder + `seo()` helper

**Files:**
- Modify: `packages/env/src/web.ts`
- Create: `apps/web/src/lib/seo/locale.ts`, `apps/web/src/lib/seo/og-url.ts`, `apps/web/src/lib/seo/seo.ts`
- Add SEO keys: `apps/web/src/locales/en.ts`, `apps/web/src/locales/de.ts`
- Test: `apps/web/src/lib/seo/seo.test.ts`, `apps/web/src/lib/seo/og-url.test.ts`

**Interfaces:**
- Consumes: `OgTemplateName` (Task 2); `i18n`, `languages` (`@template-cloudflare/intl`); `MessageKey` (`@/lib/i18n-keys`).
- Produces:
  - `resolveRequestLocale(): OgLocale` (server isomorphic; `?lang` not available server-side here → cookie → `"en"`; the client override is via `seo()` `locale` arg)
  - `buildOgUrl(input: { template: OgTemplateName; locale: OgLocale; params: Record<string, string> }): string` (absolute)
  - `seo(input: SeoInput): { meta: Array<Record<string, string>>; links: Array<Record<string, string>> }`
  - `type SeoInput = { path: string; locale: OgLocale; title?: string; titleKey?: MessageKey; description?: string; descriptionKey?: MessageKey; og?: { template: OgTemplateName; params: Record<string, string> }; type?: "website" | "article" | "profile" }`

- [ ] **Step 1: Add `VITE_SITE_URL` to web env**

```ts
// packages/env/src/web.ts
import { createEnv } from "@t3-oss/env-core";
import { z } from "zod";

export const env = createEnv({
  clientPrefix: "VITE_",
  client: {
    VITE_SITE_URL: z.url().default("http://localhost:3005"),
  },
  runtimeEnv: (import.meta as any).env,
  emptyStringAsUndefined: true,
});
```

- [ ] **Step 2: Add SEO i18n keys (en + de — both, or `locales.test.ts` fails)**

Append to `apps/web/src/locales/en.ts` (inside the object, before the closing `};`):

```ts
  // SEO
  SEO_DEFAULT_TITLE: "Acme Inc. — Full-stack Cloudflare starter",
  SEO_DEFAULT_DESC:
    "A production-ready TanStack Start template on Cloudflare Workers: auth, storage, i18n, and more.",
  SEO_HOME_TITLE: "Acme Inc. — Build on the edge",
  SEO_HOME_DESC: "Ship full-stack React apps on Cloudflare with auth, R2 storage, and i18n built in.",
  SEO_LOGIN_TITLE: "Sign in — Acme Inc.",
  SEO_LOGIN_DESC: "Sign in to your Acme Inc. account.",
```

Append the German equivalents to `apps/web/src/locales/de.ts`:

```ts
  // SEO
  SEO_DEFAULT_TITLE: "Acme Inc. — Full-Stack-Cloudflare-Starter",
  SEO_DEFAULT_DESC:
    "Eine produktionsreife TanStack-Start-Vorlage auf Cloudflare Workers: Auth, Storage, i18n und mehr.",
  SEO_HOME_TITLE: "Acme Inc. — Entwickeln am Edge",
  SEO_HOME_DESC:
    "Full-Stack-React-Apps auf Cloudflare ausliefern — mit Auth, R2-Storage und i18n von Haus aus.",
  SEO_LOGIN_TITLE: "Anmelden — Acme Inc.",
  SEO_LOGIN_DESC: "Melde dich bei deinem Acme-Inc.-Konto an.",
```

- [ ] **Step 3: Implement `locale.ts`**

```ts
// apps/web/src/lib/seo/locale.ts
import { createIsomorphicFn } from "@tanstack/react-start";
import { getCookie } from "@tanstack/react-start/server";
import { I18N_COOKIE_NAME, i18n } from "@template-cloudflare/intl";

import type { OgLocale } from "@/og/config";

function coerce(value: string | undefined): OgLocale {
  return value === "de" ? "de" : "en";
}

// Server: read the i18n cookie (same source as setSSRLanguage). Client: use the
// already-resolved i18n language. Either way → "en" | "de".
export const resolveRequestLocale = createIsomorphicFn()
  .server((): OgLocale => coerce(getCookie(I18N_COOKIE_NAME) || "en"))
  .client((): OgLocale => coerce(i18n.resolvedLanguage));
```

- [ ] **Step 4: Write the failing `buildOgUrl` test**

```ts
// apps/web/src/lib/seo/og-url.test.ts
import { describe, expect, it } from "vitest";

import { buildOgUrl } from "./og-url";

describe("buildOgUrl", () => {
  it("builds an absolute /api/og URL with locale + params", () => {
    const url = buildOgUrl({
      template: "post",
      locale: "de",
      params: { title: "Hallo Welt", author: "Ada" },
    });
    const parsed = new URL(url);
    expect(parsed.pathname).toBe("/api/og/post");
    expect(parsed.searchParams.get("locale")).toBe("de");
    expect(parsed.searchParams.get("title")).toBe("Hallo Welt");
    expect(parsed.searchParams.get("author")).toBe("Ada");
    expect(parsed.protocol).toMatch(/^https?:$/);
  });
});
```

- [ ] **Step 5: Run it, verify it fails**

Run: `pnpm --filter web exec vitest run src/lib/seo/og-url.test.ts`
Expected: FAIL — `./og-url` not found.

- [ ] **Step 6: Implement `og-url.ts`**

```ts
// apps/web/src/lib/seo/og-url.ts
import { env } from "@template-cloudflare/env/web";

import type { OgLocale } from "@/og/config";
import type { OgTemplateName } from "@/og/registry";

export function buildOgUrl(input: {
  template: OgTemplateName;
  locale: OgLocale;
  params: Record<string, string>;
}): string {
  const url = new URL(`/api/og/${input.template}`, env.VITE_SITE_URL);
  url.searchParams.set("locale", input.locale);
  for (const [k, v] of Object.entries(input.params)) url.searchParams.set(k, v);
  return url.toString();
}
```

- [ ] **Step 7: Run it, verify it passes**

Run: `pnpm --filter web exec vitest run src/lib/seo/og-url.test.ts`
Expected: PASS.

- [ ] **Step 8: Write the failing `seo()` test**

```ts
// apps/web/src/lib/seo/seo.test.ts
import { initIntl } from "@template-cloudflare/intl";
import { beforeAll, describe, expect, it } from "vitest";

import de from "@/locales/de";
import en from "@/locales/en";

import { seo } from "./seo";

beforeAll(() => {
  initIntl({ en: { translation: en }, de: { translation: de } });
});

function metaMap(meta: Array<Record<string, string>>) {
  const byName: Record<string, string> = {};
  for (const m of meta) {
    if (m.title) byName.title = m.title;
    if (m.name) byName[m.name] = m.content;
    if (m.property) byName[m.property] = m.content;
  }
  return byName;
}

describe("seo", () => {
  it("emits localized title/description + canonical + og + twitter for en", () => {
    const { meta, links } = seo({
      path: "/",
      locale: "en",
      titleKey: "SEO_HOME_TITLE",
      descriptionKey: "SEO_HOME_DESC",
      og: { template: "default", params: { title: "Home" } },
    });
    const m = metaMap(meta);
    expect(m.title).toContain("Build on the edge");
    expect(m["og:title"]).toBe(m.title);
    expect(m["og:type"]).toBe("website");
    expect(m["og:locale"]).toBe("en_US");
    expect(m["twitter:card"]).toBe("summary_large_image");
    expect(m["og:image"]).toContain("/api/og/default");

    const canonical = links.find((l) => l.rel === "canonical");
    expect(canonical?.href).toMatch(/\/$|\/\?lang=en$/);
    const hreflangs = links.filter((l) => l.rel === "alternate" && l.hreflang);
    expect(hreflangs.map((l) => l.hreflang).sort()).toEqual(["de", "en", "x-default"]);
  });

  it("localizes to German and sets article type", () => {
    const { meta } = seo({
      path: "/posts/hello",
      locale: "de",
      title: "Hallo",
      description: "Ein Beitrag",
      type: "article",
      og: { template: "post", params: { title: "Hallo", author: "Ada" } },
    });
    const m = metaMap(meta);
    expect(m.title).toBe("Hallo");
    expect(m["og:type"]).toBe("article");
    expect(m["og:locale"]).toBe("de_DE");
    expect(m["og:image"]).toContain("locale=de");
  });
});
```

- [ ] **Step 9: Run it, verify it fails**

Run: `pnpm --filter web exec vitest run src/lib/seo/seo.test.ts`
Expected: FAIL — `./seo` not found.

- [ ] **Step 10: Implement `seo.ts`**

```ts
// apps/web/src/lib/seo/seo.ts
import { env } from "@template-cloudflare/env/web";
import { i18n, languages } from "@template-cloudflare/intl";

import type { MessageKey } from "@/lib/i18n-keys";
import type { OgLocale } from "@/og/config";
import type { OgTemplateName } from "@/og/registry";

import { buildOgUrl } from "./og-url";

const OG_LOCALE: Record<OgLocale, string> = { en: "en_US", de: "de_DE" };

export interface SeoInput {
  path: string;
  locale: OgLocale;
  title?: string;
  titleKey?: MessageKey;
  description?: string;
  descriptionKey?: MessageKey;
  type?: "website" | "article" | "profile";
  og?: { template: OgTemplateName; params: Record<string, string> };
}

function abs(path: string, lang?: OgLocale): string {
  const url = new URL(path, env.VITE_SITE_URL);
  if (lang) url.searchParams.set("lang", lang);
  return url.toString();
}

export function seo(input: SeoInput): {
  meta: Array<Record<string, string>>;
  links: Array<Record<string, string>>;
} {
  const t = i18n.getFixedT(input.locale);
  const title = input.title ?? (input.titleKey ? t(input.titleKey) : t("SEO_DEFAULT_TITLE"));
  const description =
    input.description ?? (input.descriptionKey ? t(input.descriptionKey) : t("SEO_DEFAULT_DESC"));
  const type = input.type ?? "website";
  const image = input.og
    ? buildOgUrl({ template: input.og.template, locale: input.locale, params: input.og.params })
    : buildOgUrl({ template: "default", locale: input.locale, params: { title } });
  const canonical = abs(input.path, input.locale);

  const meta: Array<Record<string, string>> = [
    { title },
    { name: "description", content: description },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:type", content: type },
    { property: "og:url", content: canonical },
    { property: "og:image", content: image },
    { property: "og:site_name", content: "Acme Inc." },
    { property: "og:locale", content: OG_LOCALE[input.locale] },
    ...languages
      .filter((l) => l !== input.locale)
      .map((l) => ({ property: "og:locale:alternate", content: OG_LOCALE[l as OgLocale] })),
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: title },
    { name: "twitter:description", content: description },
    { name: "twitter:image", content: image },
  ];

  const links: Array<Record<string, string>> = [
    { rel: "canonical", href: canonical },
    ...languages.map((l) => ({
      rel: "alternate",
      hreflang: l,
      href: abs(input.path, l as OgLocale),
    })),
    { rel: "alternate", hreflang: "x-default", href: abs(input.path, "en") },
  ];

  return { meta, links };
}
```

- [ ] **Step 11: Run it, verify it passes**

Run: `pnpm --filter web exec vitest run src/lib/seo`
Expected: PASS (both files). Also run `pnpm --filter web exec vitest run src/locales/locales.test.ts` → PASS (en/de key parity).

- [ ] **Step 12: Commit**

```bash
git add packages/env/src/web.ts apps/web/src/lib/seo apps/web/src/locales
git commit -m "feat(web): seo() helper, locale resolver, OG URL builder + localized meta keys"
```

---

### Task 5: Wire root + home + login head()

**Files:**
- Modify: `apps/web/src/routes/__root.tsx`, `apps/web/src/routes/index.tsx`, `apps/web/src/routes/login.tsx`

**Interfaces:**
- Consumes: `seo`, `resolveRequestLocale` (Task 4).

- [ ] **Step 1: Update root `head()` to merge base tags + default seo**

In `apps/web/src/routes/__root.tsx`, add imports:

```tsx
import { resolveRequestLocale } from "@/lib/seo/locale";
import { seo } from "@/lib/seo/seo";
```

Replace the `head: () => ({ ... })` block with:

```tsx
  head: () => {
    const locale = resolveRequestLocale();
    const s = seo({ path: "/", locale });
    return {
      meta: [
        { charSet: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        ...s.meta,
      ],
      links: [{ rel: "stylesheet", href: appCss }, ...s.links],
    };
  },
```

- [ ] **Step 2: Add `head()` to the home route**

In `apps/web/src/routes/index.tsx`, extend the route definition:

```tsx
import { resolveRequestLocale } from "@/lib/seo/locale";
import { seo } from "@/lib/seo/seo";

export const Route = createFileRoute("/")({
  head: () => {
    const locale = resolveRequestLocale();
    return seo({
      path: "/",
      locale,
      titleKey: "SEO_HOME_TITLE",
      descriptionKey: "SEO_HOME_DESC",
      og: { template: "default", params: { title: "Acme Inc." } },
    });
  },
  component: HomeComponent,
});
```

- [ ] **Step 3: Add `head()` to the login route**

In `apps/web/src/routes/login.tsx`, add the same imports and a `head` returning:

```tsx
  head: () => {
    const locale = resolveRequestLocale();
    return seo({
      path: "/login",
      locale,
      titleKey: "SEO_LOGIN_TITLE",
      descriptionKey: "SEO_LOGIN_DESC",
    });
  },
```

- [ ] **Step 4: Verify rendered head in dev (SSR HTML)**

```bash
pnpm --filter web dev & sleep 8
curl -s http://localhost:3005/ | grep -iE '<title>|og:title|og:image|hreflang|canonical' | head
curl -s --cookie "i18nextLng=de" http://localhost:3005/ | grep -iE '<title>|og:locale' | head
kill %1
```
Expected: localized `<title>`, `og:image` pointing at `/api/og/default`, canonical + hreflang en/de/x-default; German cookie → German title + `og:locale de_DE`.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/routes/__root.tsx apps/web/src/routes/index.tsx apps/web/src/routes/login.tsx
git commit -m "feat(web): localized SEO head on root, home, and login routes"
```

---

### Task 6: Example public routes (posts/$slug, u/$handle) + mock data

**Files:**
- Create: `apps/web/src/data/posts.ts`, `apps/web/src/data/profiles.ts`, `apps/web/src/routes/posts/$slug.tsx`, `apps/web/src/routes/u/$handle.tsx`
- Test: `apps/web/src/data/posts.test.ts`

**Interfaces:**
- Consumes: `seo`, `resolveRequestLocale` (Task 4); `NotFound` (`@/components/errors/not-found`).
- Produces: `getPost(slug: string): Post | undefined`, `POSTS: Post[]`; `getProfile(handle: string): Profile | undefined`, `PROFILES: Profile[]`.

- [ ] **Step 1: Write mock data modules**

```ts
// apps/web/src/data/posts.ts
export interface Post {
  slug: string;
  title: string;
  excerpt: string;
  author: string;
  date: string; // ISO yyyy-mm-dd
  body: string;
}

export const POSTS: Post[] = [
  {
    slug: "hello-edge",
    title: "Hello from the edge",
    excerpt: "Why we built this template on Cloudflare Workers.",
    author: "Ada Lovelace",
    date: "2026-06-01",
    body: "This is a demo post used to showcase dynamic OG images.",
  },
  {
    slug: "type-safe-rpc",
    title: "End-to-end type-safe RPC",
    excerpt: "oRPC ties the API and the client together.",
    author: "Alan Turing",
    date: "2026-06-10",
    body: "Another demo post for the template.",
  },
];

export function getPost(slug: string): Post | undefined {
  return POSTS.find((p) => p.slug === slug);
}
```

```ts
// apps/web/src/data/profiles.ts
export interface Profile {
  handle: string;
  name: string;
  bio: string;
}

export const PROFILES: Profile[] = [
  { handle: "ada", name: "Ada Lovelace", bio: "Building on the edge." },
  { handle: "alan", name: "Alan Turing", bio: "Type-safety enthusiast." },
];

export function getProfile(handle: string): Profile | undefined {
  return PROFILES.find((p) => p.handle === handle);
}
```

- [ ] **Step 2: Write the failing data test**

```ts
// apps/web/src/data/posts.test.ts
import { describe, expect, it } from "vitest";

import { getPost } from "./posts";
import { getProfile } from "./profiles";

describe("mock data", () => {
  it("finds a known post and returns undefined for an unknown slug", () => {
    expect(getPost("hello-edge")?.author).toBe("Ada Lovelace");
    expect(getPost("nope")).toBeUndefined();
  });
  it("finds a known profile", () => {
    expect(getProfile("ada")?.name).toBe("Ada Lovelace");
    expect(getProfile("nope")).toBeUndefined();
  });
});
```

- [ ] **Step 3: Run it, verify it fails then passes**

Run: `pnpm --filter web exec vitest run src/data/posts.test.ts`
Expected: FAIL (modules not found) → after Step 1 files exist, PASS. (Write order: create Step 1 files, then this passes.)

- [ ] **Step 4: Create the post route**

```tsx
// apps/web/src/routes/posts/$slug.tsx
import { createFileRoute, notFound } from "@tanstack/react-router";

import { getPost } from "@/data/posts";
import { resolveRequestLocale } from "@/lib/seo/locale";
import { seo } from "@/lib/seo/seo";

export const Route = createFileRoute("/posts/$slug")({
  loader: ({ params }) => {
    const post = getPost(params.slug);
    if (!post) throw notFound();
    return post;
  },
  head: ({ loaderData }) => {
    const locale = resolveRequestLocale();
    if (!loaderData) return {};
    return seo({
      path: `/posts/${loaderData.slug}`,
      locale,
      title: loaderData.title,
      description: loaderData.excerpt,
      type: "article",
      og: {
        template: "post",
        params: { title: loaderData.title, author: loaderData.author, date: loaderData.date },
      },
    });
  },
  component: PostComponent,
});

function PostComponent() {
  const post = Route.useLoaderData();
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <h1 className="text-3xl font-bold">{post.title}</h1>
      <p className="mt-2 text-muted-foreground">
        {post.author} · {post.date}
      </p>
      <p className="mt-6">{post.body}</p>
    </main>
  );
}
```

- [ ] **Step 5: Create the profile route**

```tsx
// apps/web/src/routes/u/$handle.tsx
import { createFileRoute, notFound } from "@tanstack/react-router";

import { getProfile } from "@/data/profiles";
import { resolveRequestLocale } from "@/lib/seo/locale";
import { seo } from "@/lib/seo/seo";

export const Route = createFileRoute("/u/$handle")({
  loader: ({ params }) => {
    const profile = getProfile(params.handle);
    if (!profile) throw notFound();
    return profile;
  },
  head: ({ loaderData }) => {
    const locale = resolveRequestLocale();
    if (!loaderData) return {};
    return seo({
      path: `/u/${loaderData.handle}`,
      locale,
      title: `${loaderData.name} (@${loaderData.handle})`,
      description: loaderData.bio,
      type: "profile",
      og: {
        template: "profile",
        params: { name: loaderData.name, handle: loaderData.handle, bio: loaderData.bio },
      },
    });
  },
  component: ProfileComponent,
});

function ProfileComponent() {
  const profile = Route.useLoaderData();
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <h1 className="text-3xl font-bold">{profile.name}</h1>
      <p className="mt-1 text-primary">@{profile.handle}</p>
      <p className="mt-4 text-muted-foreground">{profile.bio}</p>
    </main>
  );
}
```

- [ ] **Step 6: Verify routes + their OG meta in dev**

```bash
pnpm --filter web dev & sleep 8
curl -s http://localhost:3005/posts/hello-edge | grep -iE '<title>|og:image|og:type'
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3005/posts/does-not-exist   # not-found
curl -s http://localhost:3005/u/ada | grep -iE '<title>|og:image|og:type'
kill %1
```
Expected: post page → `og:type article`, `og:image` `/api/og/post?...`; profile → `og:type profile`, `/api/og/profile?...`; unknown slug → notFound component (200 with not-found UI per TanStack).

- [ ] **Step 7: Commit**

```bash
git add apps/web/src/data apps/web/src/routes/posts apps/web/src/routes/u
git commit -m "feat(web): demo posts/$slug + u/$handle routes with per-page dynamic OG"
```

---

### Task 7: Sitemap + robots + full verification

**Files:**
- Create: `apps/web/src/routes/sitemap[.]xml.tsx`
- Modify: `apps/web/public/robots.txt`
- Test: `apps/web/src/routes/sitemap.test.ts`

**Interfaces:**
- Consumes: `POSTS` (Task 6), `PROFILES` (Task 6), `env.VITE_SITE_URL`, `languages`.
- Produces: `buildSitemapXml(origin: string): string` (exported from the route module for testing).

- [ ] **Step 1: Write the failing sitemap test**

```ts
// apps/web/src/routes/sitemap.test.ts
import { describe, expect, it } from "vitest";

import { buildSitemapXml } from "./sitemap[.]xml";

describe("buildSitemapXml", () => {
  it("lists public + demo URLs with hreflang alternates", () => {
    const xml = buildSitemapXml("https://example.com");
    expect(xml).toContain("<urlset");
    expect(xml).toContain("https://example.com/");
    expect(xml).toContain("https://example.com/posts/hello-edge");
    expect(xml).toContain("https://example.com/u/ada");
    expect(xml).toContain('hreflang="de"');
    expect(xml).toContain('hreflang="x-default"');
  });
});
```

- [ ] **Step 2: Run it, verify it fails**

Run: `pnpm --filter web exec vitest run src/routes/sitemap.test.ts`
Expected: FAIL — module/function not found.

- [ ] **Step 3: Implement the sitemap route**

```tsx
// apps/web/src/routes/sitemap[.]xml.tsx
import { createFileRoute } from "@tanstack/react-router";
import { languages } from "@template-cloudflare/intl";

import { POSTS } from "@/data/posts";
import { PROFILES } from "@/data/profiles";

export function buildSitemapXml(origin: string): string {
  const paths = [
    "/",
    "/login",
    ...POSTS.map((p) => `/posts/${p.slug}`),
    ...PROFILES.map((p) => `/u/${p.handle}`),
  ];
  const urls = paths
    .map((path) => {
      const loc = new URL(path, origin).toString();
      const alts = [...languages, "x-default"]
        .map((lang) => {
          const href = new URL(path, origin);
          href.searchParams.set("lang", lang === "x-default" ? "en" : lang);
          return `    <xhtml:link rel="alternate" hreflang="${lang}" href="${href.toString()}" />`;
        })
        .join("\n");
      return `  <url>\n    <loc>${loc}</loc>\n${alts}\n  </url>`;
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
```

> Note: confirm the generated route id is `/sitemap.xml` after `routeTree.gen.ts` regenerates (TanStack treats `[.]` as a literal dot). If the generated `createFileRoute` path string differs, match it exactly.

- [ ] **Step 4: Run it, verify it passes**

Run: `pnpm --filter web exec vitest run src/routes/sitemap.test.ts`
Expected: PASS.

- [ ] **Step 5: Point robots.txt at the sitemap**

Replace `apps/web/public/robots.txt` with:

```text
User-agent: *
Allow: /
Disallow: /api/

Sitemap: /sitemap.xml
```

- [ ] **Step 6: Full local verification**

```bash
pnpm --filter web exec vitest run        # all web tests green
pnpm --filter web check-types            # types clean
pnpm check                               # oxlint + oxfmt clean (run at repo root)
pnpm --filter web dev & sleep 8
curl -s http://localhost:3005/sitemap.xml | head -20
curl -s http://localhost:3005/robots.txt
kill %1
```
Expected: all tests pass, types clean, lint/format clean, sitemap + robots serve correctly.

- [ ] **Step 7: Production build sanity (Worker bundle + WASM)**

```bash
pnpm --filter web build   # @cloudflare/vite-plugin builds the Worker; must succeed
# Confirm the Worker bundle (dist/server) builds with Takumi WASM included and is within size limits.
```
Expected: build succeeds. If WASM init fails on the Worker target, apply the `@takumi-rs/wasm` + `initSync` fallback from Task 1 Step 1 in `render.tsx`, then rebuild.

- [ ] **Step 8: Commit**

```bash
git add apps/web/src/routes/sitemap\[.\]xml.tsx apps/web/src/routes/sitemap.test.ts apps/web/public/robots.txt
git commit -m "feat(web): localized sitemap.xml + robots sitemap reference"
```

---

## Self-Review

**Spec coverage:**
- seo() helper + per-route localized meta → Tasks 4, 5, 6. ✓
- hreflang / canonical / og / twitter → Task 4 (seo) + verified Task 5. ✓
- Takumi WASM on workerd + Node dev → Task 1 (foundation, both runtimes) + Task 7 Step 7 (Worker build). ✓
- 3 templates + typed registry → Task 2. ✓
- Dynamic OG route + per-(template,locale,params) caching + ETag → Task 3. ✓
- Fully localized incl. OG image text → templates take `locale` (Task 2); OG URL carries `locale` (Task 4); cache key includes locale (Task 3). ✓
- Example public routes + mock data → Task 6. ✓
- Sitemap + robots → Task 7. ✓
- Fonts (Inter TTF, German glyphs) → Task 1. ✓

**Placeholder scan:** No TBD/TODO; every code step has full code. ✓

**Type consistency:** `OgTemplateName`, `OgLocale`, `seo`/`SeoInput`, `buildOgUrl`, `renderOgImage`, `ogETag`, `loadOgFonts`, `getPost`/`getProfile`, `POSTS`/`PROFILES`, `buildSitemapXml` are defined once and consumed with matching signatures. `render.tsx` (not `.ts`) noted because it returns JSX. ✓

**Open risk carried into execution:** exact Takumi import for workerd (`takumi-js/response` vs `@takumi-rs/wasm` + `initSync`) is verified empirically in Task 1 Step 9 and Task 7 Step 7, with the fallback documented.
