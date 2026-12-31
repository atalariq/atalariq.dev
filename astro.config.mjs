import { fileURLToPath } from "node:url";
import cloudflare from "@astrojs/cloudflare";
import { defineConfig, sessionDrivers } from "astro/config";
import { wide } from "./src/lib/wide.mjs";

const noZlib = fileURLToPath(new URL("./src/terminal/no-zlib.ts", import.meta.url));

export default defineConfig({
  site: "https://atalariq.dev",
  trailingSlash: "always",
  output: "server",
  session: {
    driver: sessionDrivers.memory(),
  },
  adapter: cloudflare({
    imageService: "compile",
  }),
  // Code takes its colours from the Wana tokens: see post.css.
  markdown: { rehypePlugins: [wide], shikiConfig: { theme: "css-variables" } },
  vite: {
    plugins: [
      {
        name: "client-only-no-zlib",
        enforce: "pre",
        resolveId(id, _importer, options) {
          if (id === "node:zlib" && !options?.ssr) return noZlib;
        },
      },
    ],
    build: { chunkSizeWarningLimit: 2000 },
  },
});
