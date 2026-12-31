// End-to-end: the list of all journal entries, one note, the feed and the sitemap.
import { test, expect } from "@playwright/test";

const NOTE = "/journal/frontend-tools-map/";

test("a reader goes from the homepage to all journal, a note, and back", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "All journal" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Journal");
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(["2026", "2025"]);
  await page.locator(`a[href="${NOTE}"]`).click();
  await expect(page).toHaveURL(new RegExp(`${NOTE}$`));
  await expect(page.getByRole("heading", { level: 1 })).toHaveAttribute("lang", "id");
  await expect(page.locator(".top .meta abbr")).toHaveText("ID");
  await page.getByRole("link", { name: "Atalariq", exact: true }).click();
  await expect(page.locator(".stage")).toBeVisible();
});

test("the outline jumps to a heading", async ({ page }) => {
  await page.goto(NOTE);
  await page.getByText("On this page").click();
  const link = page.locator(".outline a").nth(3);
  const text = await link.textContent();
  await link.click();
  await expect(page.locator(".prose").getByRole("heading", { name: text, exact: true })).toBeInViewport();
});

test("wide tables scroll in their own box, never the page", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const path of ["/journal/", NOTE, "/journal/2026-w24/", "/journal/menulis-itu-susah/"]) {
    await page.goto(path);
    const [scroll, client] = await page.evaluate(() => [document.scrollingElement.scrollWidth, document.scrollingElement.clientWidth]);
    expect(scroll, path).toBeLessThanOrEqual(client);
  }
  await page.goto(NOTE);
  const table = page.getByRole("group", { name: "Table" }).first();
  expect(await table.evaluate((box) => box.scrollWidth > box.clientWidth)).toBe(true);
  await table.focus();
  await expect(table).toBeFocused();
});

test("the feed and the sitemap list the same pages, and all of them exist", async ({ page, request }) => {
  const paths = async (file, tag) =>
    [...(await (await request.get(file)).text()).matchAll(new RegExp(`<${tag}>(https://[^<]*)</${tag}>`, "g"))]
      .map(([, url]) => new URL(url).pathname)
      .filter((path) => /^\/journal\/./.test(path));
  const feed = await paths("/rss.xml", "link");
  expect(feed.length).toBeGreaterThan(0);
  expect(await paths("/sitemap.xml", "loc")).toEqual(feed);
  for (const path of feed) expect((await request.get(path)).status(), path).toBe(200);
  await page.goto("/journal/");
  const listed = await page.locator(".shelves li").count();
  expect(listed).toBe(feed.length);
});

for (const colorScheme of ["light", "dark"])
  test(`text is readable in the ${colorScheme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    for (const path of ["/journal/", NOTE, "/works/themr-studio/"]) {
      await page.goto(path);
      const low = await page.evaluate(() => {
        const context = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", {
          willReadFrequently: true,
        });
        const rgb = (color) => {
          context.clearRect(0, 0, 1, 1);
          context.fillStyle = color;
          context.fillRect(0, 0, 1, 1);
          return [...context.getImageData(0, 0, 1, 1).data];
        };
        const light = (color) => {
          const [r, g, b] = rgb(color).map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        return [...document.querySelectorAll("body *")]
          .filter((el) => el.checkVisibility() && [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim()))
          .filter((el) => {
            let box = el;
            while (box.parentElement && rgb(getComputedStyle(box).backgroundColor)[3] < 255) box = box.parentElement;
            const style = getComputedStyle(el);
            const [a, b] = [light(style.color), light(getComputedStyle(box).backgroundColor)];
            return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) < (parseFloat(style.fontSize) >= 24 ? 3 : 4.5);
          })
          .map((el) => el.textContent.trim().slice(0, 40));
      });
      expect(low, path).toEqual([]);
    }
  });

test("the list shows one kind at a time, and the address remembers it", async ({ page }) => {
  await page.goto("/journal/");
  const items = page.locator(".shelves li:visible");
  const all = await items.count();
  await page.getByRole("navigation", { name: "Kinds of journal entries" }).getByRole("link", { name: "Essays" }).click();
  await expect(page).toHaveURL(/#essay$/);
  await expect(items).toHaveCount(4);
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(["2025"]);
  await page.reload();
  await expect(items).toHaveCount(4);
  await page.getByRole("link", { name: "All 7" }).click();
  await expect(items).toHaveCount(all);
});
