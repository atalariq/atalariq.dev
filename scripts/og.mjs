// Writes public/assets/og.png, the card that chat apps show for a link: the disk
// with the name under it. Run `bun run build` and `bun run preview` first, then
//   bun scripts/og.mjs http://localhost:4321/
import { chromium } from "@playwright/test";

const browser = await chromium.launch(
  process.env.CHROME_PATH
    ? { executablePath: process.env.CHROME_PATH }
    : { channel: "chrome" },
);
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, colorScheme: "light", reducedMotion: "reduce" });
await page.goto(process.argv[2], { waitUntil: "networkidle" });
// Cards are shown small, so everything that isn't the name goes.
await page.addStyleTag({
  content: `
    .bar, .status, .quick, .story, .new .part b { display: none !important }
    .pin { padding: 0 !important }
    .disk { height: 28.4rem !important }
    .says { padding: 1.5rem 2rem !important }
    .line { font-size: 4.5rem !important }
    .intro p { font-size: 2rem !important; max-width: none !important }`,
});
await page.evaluate(() => {
  document.querySelector(".intro p").textContent = "Backend and DevOps, mostly from a terminal.";
});
await page.waitForTimeout(500);
await page.screenshot({ path: "public/assets/og.png" });
await browser.close();
