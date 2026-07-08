// Workerd (production) renderer. Statically imports @takumi-rs/wasm so the engine
// + WASM binary are bundled into the Worker — Cloudflare can't resolve a runtime
// dynamic import of the engine. This module is loaded ONLY via a lazy import from
// render.tsx's production branch; `vite dev` never transforms it, which avoids the
// @takumi-rs/wasm Node-resolution failure that 500s the dev server.
import init, { Renderer } from "@takumi-rs/wasm";
// Per-bundler WASM binary: Cloudflare's `workerd` export condition yields a
// bundled WebAssembly.Module.
import wasmBinary from "@takumi-rs/wasm/auto";

export async function createWasmRenderer(): Promise<Renderer> {
  await init({ module_or_path: await wasmBinary });
  return new Renderer({ loadDefaultFonts: true });
}
