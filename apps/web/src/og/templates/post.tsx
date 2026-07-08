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
