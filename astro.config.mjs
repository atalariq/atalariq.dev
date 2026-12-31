import { fileURLToPath } from "node:url";
import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://www.atalariq.dev",
  trailingSlash: "always",
  vite: {
    resolve: { alias: { "node:zlib": fileURLToPath(new URL("./src/terminal/no-zlib.ts", import.meta.url)) } },
    build: { chunkSizeWarningLimit: 2000 },
  },
});
