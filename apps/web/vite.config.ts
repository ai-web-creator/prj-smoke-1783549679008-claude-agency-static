import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";
import { devtools } from "@tanstack/devtools-vite";

// Landing template, two runtimes (mirrors template-cloudflare, the proven setup):
//  - DEV (`vite dev`): Nitro serves SSR in Node.
//  - BUILD (`vite build` -> `wrangler deploy`): the Cloudflare plugin builds the
//    deployable Worker (dist/server) + bundles deps; `wrangler deploy` ships it.
// The page is server-rendered on the Worker (fast + edge-cacheable) rather than
// prerendered: TanStack Start's prerender step requires Nitro's preview server,
// which the Cloudflare build plugin doesn't produce, so the two can't be combined.
// SSR-on-Worker is what makes the deploy actually work end-to-end.
export default defineConfig(({ command }) => ({
  server: {
    port: 3005,
    strictPort: true,
  },
  resolve: {
    tsconfigPaths: true,
    dedupe: ["react", "react-dom", "react/jsx-runtime"],
  },
  ssr: {
    // Bundle the workspace packages (and their React-using deps) into the SSR
    // build so they share the single React above instead of being externalized.
    noExternal: [
      "@template-cloudflare/ui",
      "@template-cloudflare/intl",
      "@template-cloudflare/errors",
      "@template-cloudflare/env",
      "react-i18next",
      "i18next",
      "next-themes",
      "sonner",
    ],
  },
  plugins:
    command === "build"
      ? [
          cloudflare({ viteEnvironment: { name: "ssr" } }),
          tailwindcss(),
          tanstackStart(),
          viteReact(),
        ]
      : [
          devtools(),
          tailwindcss(),
          tanstackStart(),
          nitro({ compatibilityDate: "2026-06-06" }),
          viteReact(),
        ],
}));
