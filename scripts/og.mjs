// Writes public/assets/og.png, the card that chat apps show for a link: the disk
// after it is partitioned, with the name under it. Run `bun run dev` first, then
//   bun scripts/og.mjs http://localhost:4321/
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
await page.evaluate(() => {
  const stage = document.querySelector(".stage");
  scrollTo({ top: 0.835 * (stage.offsetHeight - innerHeight), behavior: "instant" });
});
await page.addStyleTag({
  content: `
    .stage .pin { grid-template-rows: 1fr 8.5rem !important }
    .line { display: none }
    .line.intro { display: block; opacity: 1 !important; visibility: visible !important; transform: none !important; transition: none !important }
    .quick, .intro .quick { display: none !important }`,
});
await page.evaluate(() => {
  document.querySelector(".intro p").textContent = "Software engineering student at UGM, Yogyakarta.";
});
await page.waitForTimeout(500);
await page.screenshot({ path: "public/assets/og.png" });
await browser.close();
