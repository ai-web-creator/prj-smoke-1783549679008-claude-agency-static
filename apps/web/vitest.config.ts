import { defineConfig } from "vitest/config";

export default defineConfig({
  // Resolve the `@/*` tsconfig path alias (same as vite.config.ts) so tests can
  // import via `@/...` exactly like app code.
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
  },
});
