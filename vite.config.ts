// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import type { Plugin } from "vite";

// The Solana wallet SDKs (@solana/web3.js, @solana/spl-token and their transitive
// deps) only ship "browser"/"node" export conditions, so the worker/SSR build
// cannot resolve them. They are only ever imported lazily inside browser event
// handlers, so replace them with an inert stub outside the client build.
const SERVER_STUBBED = /^(@solana\/(web3\.js|spl-token|spl-token-group|spl-token-metadata|codecs|codecs-core|codecs-numbers|codecs-strings|codecs-data-structures|options|errors|buffer-layout-utils)|rpc-websockets)(\/.*)?$/;

const stubBrowserSolanaOnServer = (): Plugin => ({
  name: "stub-browser-solana-on-server",
  enforce: "pre",
  resolveId(source) {
    if (this.environment?.name === "client") return null;
    if (!SERVER_STUBBED.test(source)) return null;
    return "\0solana-browser-stub";
  },
  load(id) {
    if (id !== "\0solana-browser-stub") return null;
    return `const unavailable = () => { throw new Error("Solana wallet libraries are browser-only."); };
export default new Proxy({}, { get: () => unavailable });
export const __browserOnly = true;`;
  },
});

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  vite: {
    plugins: [stubBrowserSolanaOnServer()],
  },
});
