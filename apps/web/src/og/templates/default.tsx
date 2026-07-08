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
