import { describe, expect, it } from "vitest";

import { buildSitemapXml } from "./sitemap[.]xml";

describe("buildSitemapXml", () => {
  it("lists the landing URL with hreflang alternates", () => {
    const xml = buildSitemapXml("https://example.com");
    expect(xml).toContain("<urlset");
    expect(xml).toContain("https://example.com/");
    expect(xml).toContain('hreflang="de"');
    expect(xml).toContain('hreflang="x-default"');
  });
});
