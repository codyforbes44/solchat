// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { fileURLToPath } from "node:url";

import { defineConfig } from "@lovable.dev/vite-tanstack-config";

// Some @solana/* packages (pulled in transitively by @solana/spl-token) only declare
// "browser"/"node" export conditions, so the worker build cannot resolve them.
// Point them at their browser ESM builds by absolute path instead.
const solanaCodecAliases = [
  "codecs",
  "codecs-core",
  "codecs-data-structures",
  "codecs-numbers",
  "codecs-strings",
  "options",
].map((name) => ({
  find: new RegExp(`^@solana/${name}$`),
  replacement: fileURLToPath(
    new URL(`./node_modules/@solana/${name}/dist/index.browser.mjs`, import.meta.url),
  ),
}));

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  vite: {
    resolve: {
      alias: solanaCodecAliases,
    },
  },
});
