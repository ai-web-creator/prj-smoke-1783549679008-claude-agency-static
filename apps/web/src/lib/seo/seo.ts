import { i18n, languages } from "@template-cloudflare/intl";

import type { MessageKey } from "@/lib/i18n-keys";
import type { OgLocale } from "@/og/config";
import { OG_SIZE } from "@/og/config";
import type { OgTemplateName } from "@/og/registry";

import { buildOgUrl, resolveSiteOrigin } from "./og-url";

const OG_LOCALE: Record<OgLocale, string> = { en: "en_US", de: "de_DE" };

// Twitter @handle for the site. Placeholder for the template — replace with your
// own (or wire to an env var). Emitting the tag at all is what social cards check.
const TWITTER_SITE = "@acme";

export interface SeoInput {
  path: string;
  locale: OgLocale;
  title?: string;
  titleKey?: MessageKey;
  description?: string;
  descriptionKey?: MessageKey;
  type?: "website" | "article" | "profile";
  og?: { template: OgTemplateName; params: Record<string, string> };
  /**
   * When true, emit only site-wide defaults: no page-specific canonical link,
   * no hreflang alternates, and no `og:url` meta. Intended for the root route,
   * which provides fallbacks that leaf routes override via name/property dedup.
   * Leaf routes must keep this falsy so they own their canonical/hreflang/og:url.
   */
  siteWide?: boolean;
}

function abs(path: string, lang?: OgLocale): string {
  const url = new URL(path, resolveSiteOrigin());
  // "en" is the default locale, served at the clean URL (no `?lang`). Only the
  // non-default locale gets a query param. This keeps the canonical a clean,
  // self-referencing URL instead of `?lang=en`.
  if (lang && lang !== "en") url.searchParams.set("lang", lang);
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
    ...(input.siteWide ? [] : [{ property: "og:url", content: canonical }]),
    { property: "og:image", content: image },
    { property: "og:image:width", content: String(OG_SIZE.width) },
    { property: "og:image:height", content: String(OG_SIZE.height) },
    { property: "og:image:alt", content: title },
    { property: "og:site_name", content: "Acme Inc." },
    { property: "og:locale", content: OG_LOCALE[input.locale] },
    ...languages
      .filter((l) => l !== input.locale)
      .map((l) => ({ property: "og:locale:alternate", content: OG_LOCALE[l as OgLocale] })),
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:site", content: TWITTER_SITE },
    { name: "twitter:title", content: title },
    { name: "twitter:description", content: description },
    { name: "twitter:image", content: image },
    { name: "twitter:image:alt", content: title },
  ];

  const links: Array<Record<string, string>> = input.siteWide
    ? []
    : [
        { rel: "canonical", href: canonical },
        // Lowercase `hreflang` is the SEO-standard attribute name; TanStack's
        // HeadContent renders link-object keys verbatim, so this emits the
        // canonical `hreflang="…"` attribute crawlers expect.
        ...languages.map((l) => ({
          rel: "alternate",
          hreflang: l,
          href: abs(input.path, l as OgLocale),
        })),
        { rel: "alternate", hreflang: "x-default", href: abs(input.path, "en") },
      ];

  return { meta, links };
}
