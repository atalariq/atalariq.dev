import { fileURLToPath } from "node:url";
import { defineConfig } from "astro/config";
import { noteLinks } from "./src/lib/links.mjs";
import { wide } from "./src/lib/wide.mjs";

export default defineConfig({
  site: "https://www.atalariq.dev",
  trailingSlash: "always",
  // Code takes its colours from the Wana tokens: see post.css.
  markdown: { rehypePlugins: [wide, noteLinks()], shikiConfig: { theme: "css-variables" } },
  vite: {
    resolve: { alias: { "node:zlib": fileURLToPath(new URL("./src/terminal/no-zlib.ts", import.meta.url)) } },
    build: { chunkSizeWarningLimit: 2000 },
  },
});
