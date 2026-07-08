import { fromJsx } from "takumi-js/helpers/jsx";

import type { OgLocale } from "@/og/config";
import { OG_SIZE } from "@/og/config";
import type { OgTemplateName } from "@/og/registry";
import { OG_TEMPLATES } from "@/og/registry";

// Minimal renderer surface shared by both Takumi backends. Note: the WASM
// backend's `render` is synchronous while the native one is async — awaiting the
// result (below) handles both.
interface TakumiRenderer {
  render(node: unknown, options: Record<string, unknown>): Uint8Array | Promise<Uint8Array>;
}

// One Takumi engine, two backends — selected at build time so each environment
// only ever loads the backend it can run:
//   - DEV (`vite dev`, Node): the native NAPI binding `@takumi-rs/core`. We avoid
//     `@takumi-rs/wasm` here because its Node export entry has a broken
//     extensionless import that 500s Vite's SSR loader.
//   - PROD (workerd): `@takumi-rs/wasm` via a lazily-imported LOCAL chunk
//     (./render-wasm) — Cloudflare bundles local dynamic-import chunks, but can't
//     resolve a runtime dynamic import of the engine package itself.
// `import.meta.env.DEV` is a compile-time constant, so the unused branch (and its
// imports) is dead-code-eliminated from each build.
//
// Font: both backends use Takumi's built-in default (Geist in core / Manrope in
// wasm) via `loadDefaultFonts`. We ship no custom TTF because (1) inlining ~0.8
// MiB of font bytes pushes the Worker over the 3 MiB free-plan limit, and (2) a
// Worker can't fetch its own static assets at runtime (404s on the real edge).
// Both default fonts cover Latin + German diacritics. The OG preview font differs
// slightly between dev and prod as a result; prod (Manrope) is what ships.
let rendererPromise: Promise<TakumiRenderer> | undefined;

function getRenderer(): Promise<TakumiRenderer> {
  rendererPromise ??= (async (): Promise<TakumiRenderer> => {
    if (import.meta.env.DEV) {
      const { Renderer } = await import("@takumi-rs/core");
      return new Renderer({ loadDefaultFonts: true }) as unknown as TakumiRenderer;
    }
    const { createWasmRenderer } = await import("./render-wasm");
    return (await createWasmRenderer()) as unknown as TakumiRenderer;
  })();
  return rendererPromise;
}

export async function renderOgImage(input: {
  template: OgTemplateName;
  params: unknown;
  locale: OgLocale;
}): Promise<Response> {
  const renderer = await getRenderer();
  const element = OG_TEMPLATES[input.template].render(input.params as never, input.locale);
  const { node, stylesheets } = await fromJsx(element);
  const png = await renderer.render(node, {
    width: OG_SIZE.width,
    height: OG_SIZE.height,
    format: "png",
    stylesheets,
  });
  // `png` is a Uint8Array (a valid BufferSource body); the cast satisfies the
  // generic BodyInit typing across the DOM/workers lib mismatch.
  return new Response(png as BodyInit, { headers: { "Content-Type": "image/png" } });
}
