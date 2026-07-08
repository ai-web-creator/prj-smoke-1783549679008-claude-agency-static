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
    expect(m["twitter:site"]).toBe("@acme");
    expect(m["og:image"]).toContain("/api/og/default");
    expect(m["og:image:width"]).toBe("1200");
    expect(m["og:image:height"]).toBe("630");
    expect(m["og:image:alt"]).toBe(m.title);

    // en is the default locale → clean canonical, NOT `?lang=en`.
    const canonical = links.find((l) => l.rel === "canonical");
    expect(canonical?.href).toMatch(/\/$/);
    expect(canonical?.href).not.toContain("lang=");
    const hreflangs = links.filter((l) => l.rel === "alternate" && l.hreflang);
    expect(hreflangs.map((l) => l.hreflang).sort()).toEqual(["de", "en", "x-default"]);
    // en/x-default hreflang are the clean URL; only de carries `?lang=de`.
    expect(hreflangs.find((l) => l.hreflang === "de")?.href).toContain("lang=de");
    expect(hreflangs.find((l) => l.hreflang === "en")?.href).not.toContain("lang=");
  });

  it("siteWide: true emits no canonical/hreflang links and no og:url, but keeps site-wide defaults", () => {
    const { meta, links } = seo({ path: "/", locale: "en", siteWide: true });

    // No page-specific links at all (no canonical, no hreflang alternates)
    expect(links).toEqual([]);
    expect(links.find((l) => l.rel === "canonical")).toBeUndefined();
    expect(links.filter((l) => l.rel === "alternate" && l.hreflang)).toHaveLength(0);

    // No og:url meta entry
    expect(meta.find((m) => m.property === "og:url")).toBeUndefined();

    // Site-wide defaults remain
    const m = metaMap(meta);
    expect(m.title).toBe("Acme Inc. — Full-stack Cloudflare starter");
    expect(m["og:site_name"]).toBe("Acme Inc.");
    expect(m["twitter:card"]).toBe("summary_large_image");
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
