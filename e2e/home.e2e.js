// End-to-end: the homepage, old links into the terminal, and the redirects.
import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

const NAME = "Atalariq Barra Hadinugraha";

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("shows the name, three projects, and the email", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(NAME);
    const projects = page.locator("#projects li");
    await expect(projects).toHaveCount(3);
    for (const [i, name] of ["agents.fn", "wana", "dev-journey"].entries()) {
      await expect(projects.nth(i)).toBeVisible();
      await expect(projects.nth(i)).toContainText(name);
    }
    await expect(
      page.getByRole("link", { name: "hi@atalariq.dev" }),
    ).toHaveAttribute("href", "mailto:hi@atalariq.dev");
  });
});

for (const tab of ["about", "linktree", "vision"]) {
  test(`/#${tab} ends up in the terminal on that tab`, async ({ page }) => {
    await page.goto(`/#${tab}`);
    await expect(page).toHaveURL(new RegExp(`/terminal/#${tab}$`));
    await expect(page.locator(`[data-tab="${tab}"]`)).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });
}

for (const hash of ["#projects", "#contact"]) {
  test(`/${hash} stays on the homepage`, async ({ page }) => {
    await page.goto(`/${hash}`);
    await expect(page).toHaveURL(new RegExp(`/${hash}$`));
    await expect(page.locator(hash)).toBeVisible();
  });
}

test("does not scroll sideways at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  const overflow = await page.evaluate(() => {
    const el = document.scrollingElement;
    return el.scrollWidth - el.clientWidth;
  });
  expect(overflow).toBeLessThanOrEqual(0);
});

test("logs no errors", async ({ page }) => {
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/", { waitUntil: "networkidle" });
  expect(errors).toEqual([]);
});

// Read the files instead of visiting them: a browser would follow the refresh
// to another site.
for (const [dir, target] of [
  ["personal-picks", "https://atalariq-labs.github.io/ppw-personal-picks/"],
  ["PPW1", "https://atalariq-labs.github.io/PPW1/"],
]) {
  test(`/${dir}/ keeps its meta refresh`, async ({ request }) => {
    const response = await request.get(`/${dir}/`);
    expect(response.ok()).toBe(true);
    const served = await response.text();
    expect(served).toContain(
      `<meta http-equiv="refresh" content="0; url=${target}" />`,
    );
    expect(served).toBe(
      await readFile(new URL(`../${dir}/index.html`, import.meta.url), "utf8"),
    );
  });
}
