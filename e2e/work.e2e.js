// End-to-end: the case studies.
import { test, expect } from "@playwright/test";

const WORK = ["themr-studio", "wana", "agents-fn", "journey"];

test("every project has a case study, and each leads to the next", async ({ page }) => {
  await page.goto("/#work");
  await page.getByRole("link", { name: "Case study: themr studio" }).click();
  for (const [i, slug] of WORK.entries()) {
    await expect(page).toHaveURL(new RegExp(`/work/${slug}/$`));
    await expect(page.getByRole("heading", { level: 2, name: "Decisions" })).toBeVisible();
    for (const image of await page.locator(".shots img").all()) expect(await image.getAttribute("alt")).toBeTruthy();
    const next = WORK[(i + 1) % WORK.length];
    await expect(page.locator(".next a")).toHaveAttribute("href", `/work/${next}/`);
    await page.locator(".next a").click();
  }
});

test("a case study fits a small phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const slug of WORK) {
    await page.goto(`/work/${slug}/`);
    const [scroll, client] = await page.evaluate(() => [document.scrollingElement.scrollWidth, document.scrollingElement.clientWidth]);
    expect(scroll, slug).toBeLessThanOrEqual(client);
  }
});
