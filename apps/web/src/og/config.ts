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
