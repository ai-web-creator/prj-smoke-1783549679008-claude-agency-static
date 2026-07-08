// Generates the favicon / app-icon set from a single branded source, using the
// project's own Takumi engine (native @takumi-rs/core in Node — no extra tooling).
// Run: `node apps/web/scripts/generate-icons.mjs` (or `pnpm --filter web icons`).
// Outputs land in apps/web/public/ and are committed.
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { render } from "takumi-js";

const ACCENT = "#6366f1";
const FG = "#ffffff";
const publicDir = join(dirname(fileURLToPath(import.meta.url)), "..", "public");

// Full-bleed square (no border-radius → no transparent corners → safe as an
// apple-touch-icon, which iOS masks itself). A single bold "A" on the brand color.
function markup(size) {
  return `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:${ACCENT};color:${FG};font-weight:700;font-size:${Math.round(
    size * 0.62,
  )}px">A</div>`;
}

const PNGS = {
  "favicon-16x16.png": 16,
  "favicon-32x32.png": 32,
  "apple-touch-icon.png": 180,
  "icon-192.png": 192,
  "icon-512.png": 512,
};

await mkdir(publicDir, { recursive: true });

for (const [file, size] of Object.entries(PNGS)) {
  const buf = await render(markup(size), { width: size, height: size, format: "png" });
  await writeFile(join(publicDir, file), buf);
  console.log(`✓ ${file} (${size}x${size})`);
}

// Multi-purpose .ico (Google Search / legacy browsers).
const ico = await render(markup(32), { width: 32, height: 32, format: "ico" });
await writeFile(join(publicDir, "favicon.ico"), ico);
console.log("✓ favicon.ico");

// Crisp scalable favicon for modern browsers (hand-authored, no rasterization).
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="${ACCENT}"/><text x="16" y="23" font-family="ui-sans-serif,system-ui,sans-serif" font-size="20" font-weight="700" fill="${FG}" text-anchor="middle">A</text></svg>\n`;
await writeFile(join(publicDir, "favicon.svg"), svg);
console.log("✓ favicon.svg");

// PWA / install manifest.
const manifest = {
  name: "Acme Inc.",
  short_name: "Acme",
  description: "The full-stack Cloudflare starter.",
  start_url: "/",
  display: "standalone",
  background_color: "#0b0b0f",
  theme_color: ACCENT,
  icons: [
    { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
    { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
  ],
};
await writeFile(join(publicDir, "site.webmanifest"), `${JSON.stringify(manifest, null, 2)}\n`);
console.log("✓ site.webmanifest");

console.log("\nDone. Replace the brand mark in this script with your own logo to rebrand.");
