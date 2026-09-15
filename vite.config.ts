// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import type { Plugin } from "vite";

// src/lib/solanaTx.ts pulls in the Solana wallet SDKs, which only ship
// "browser"/"node" export conditions and therefore cannot be resolved by the
// worker/SSR build. The module is only ever imported lazily inside browser event
// handlers, so replace it with an inert stub outside the client build.
const STUB_ID = "\0solana-tx-browser-stub";
const SOLANA_TX = /(^|\/)lib\/solanaTx(\.ts)?$/;

const stubSolanaTxOnServer = (): Plugin => ({
  name: "stub-solana-tx-on-server",
  enforce: "pre",
  resolveId(source) {
    if (this.environment?.name === "client") return null;
    if (!SOLANA_TX.test(source.replace(/^@\//, ""))) return null;
    return STUB_ID;
  },
  load(id) {
    if (id !== STUB_ID) return null;
    return `const browserOnly = () => {
  throw new Error("Solana wallet actions run in the browser only.");
};
export const submitBase64Transaction = browserOnly;
export const sendSolchatTransfer = browserOnly;
export const postOnChainMemo = browserOnly;`;
  },
});

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  vite: {
    plugins: [stubSolanaTxOnServer()],
  },
});
