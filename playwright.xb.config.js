import { defineConfig } from "@playwright/test";

const PORT = 4332;

export default defineConfig({
  testDir: "./e2e",
  testMatch: ["home.e2e.js", "terminal.e2e.js", "journal.e2e.js", "works.e2e.js", "frame.e2e.js"],
  workers: 3,
  timeout: 45_000,
  reporter: "list",
  use: { baseURL: `http://127.0.0.1:${PORT}` },
  webServer: {
    command: `CI=1 bunx wrangler dev --config dist/server/wrangler.json --port ${PORT} --ip 127.0.0.1 --var CMS_URL:`,
    url: `http://127.0.0.1:${PORT}/`,
    reuseExistingServer: false,
    timeout: 60_000,
    stdout: "ignore",
    stderr: "pipe",
  },
  projects: [
    { name: "firefox", use: { browserName: "firefox", viewport: { width: 1280, height: 720 } } },
    { name: "webkit", use: { browserName: "webkit", viewport: { width: 1280, height: 720 } } },
    { name: "webkit-phone", use: { browserName: "webkit", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } },
  ],
});
