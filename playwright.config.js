// Playwright config — end-to-end tests run the built Cloudflare Worker
// inside local `workerd` (`wrangler dev`) in real Chrome desktop + mobile.
import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 4321);

const args = ["--ignore-gpu-blocklist", "--enable-gpu", "--use-angle=vulkan"];
const browser = process.env.CHROME_PATH
  ? { launchOptions: { executablePath: process.env.CHROME_PATH, args } }
  : { channel: "chrome", launchOptions: { args } };

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.e2e.js",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: "on-first-retry",
  },
  webServer: {
    command: `CI=1 bunx wrangler dev --config dist/server/wrangler.json --port ${PORT} --ip 127.0.0.1 --var CMS_URL:`,
    url: `http://127.0.0.1:${PORT}/`,
    reuseExistingServer: false,
    timeout: 60_000,
    stdout: "ignore",
    stderr: "pipe",
  },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], ...browser },
    },
    {
      name: "mobile",
      use: { ...devices["Pixel 7"], ...browser },
    },
  ],
});
