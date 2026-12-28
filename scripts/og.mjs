// Writes assets/og.png, the card that chat apps show for a link: the opening of
// the homepage without its form. Serve the site first, then run
//   bun scripts/og.mjs http://localhost:3000/
import { chromium } from "@playwright/test";

const browser = await chromium.launch(
  process.env.CHROME_PATH
    ? { executablePath: process.env.CHROME_PATH }
    : { channel: "chrome" },
);
const page = await browser.newPage({
  // 1200 x 630 with everything half as big again: cards are shown small.
  viewport: { width: 800, height: 420 },
  deviceScaleFactor: 1.5,
  colorScheme: "light",
});
await page.goto(process.argv[2]);
await page.addStyleTag({
  content: ".install :is(form, nav) { display: none }",
});
await page.screenshot({ path: "assets/og.png" });
await browser.close();
