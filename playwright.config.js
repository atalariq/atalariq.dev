// Playwright config — end-to-end tests run the real site in a real browser.
// Specs live in e2e/ and are named *.e2e.js so `bun test` (which matches
// *.test.js) never tries to load them with the wrong runner.
import { defineConfig, devices } from "@playwright/test";

const PORT = 4321;

// Use the system browser instead of downloading one. Where Chrome is not at
// its usual path (NixOS), point CHROME_PATH at a Chromium-based binary.
// The arguments let it use the graphics card without a window.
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
    baseURL: `http://localhost:${PORT}`,
    trace: "on-first-retry",
  },
  // Serve the built site for the duration of the run: `bun run build` first.
  webServer: {
    command: `bun e2e/serve.mjs ${PORT}`,
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: false,
    stdout: "ignore",
    stderr: "ignore",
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
