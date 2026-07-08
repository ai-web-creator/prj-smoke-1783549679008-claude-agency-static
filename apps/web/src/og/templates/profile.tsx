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
