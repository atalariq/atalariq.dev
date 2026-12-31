// End-to-end: the case studies and works cards.
import { expect, test } from "@playwright/test";

const STUDIES = ["themr-studio", "wana", "agents-fn", "translations", "dotfiles-old"];

test("every case study opens from the homepage, and leads to the next", async ({ page }) => {
  await page.goto("/#works");
  await page.locator('#works a.pane[href="/works/themr-studio/"]').click();
  for (const [i, slug] of STUDIES.entries()) {
    await expect(page).toHaveURL(new RegExp(`/works/${slug}/$`));
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    for (const image of await page.locator(".shots img").all()) expect(await image.getAttribute("alt")).toBeTruthy();
    const next = STUDIES[(i + 1) % STUDIES.length];
    await expect(page.locator(".next a")).toHaveAttribute("href", `/works/${next}/`);
    await page.locator(".next a").click();
  }
});

test("every work leads somewhere", async ({ page }) => {
  await page.goto("/");
  const names = page.locator("#works .panes > li").filter({ hasText: /works\/[\w-]+\.md/ });
  await expect(names).toHaveCount(10);
  for (const pane of await names.all()) expect(await pane.locator("a").count()).toBeGreaterThan(0);
});
