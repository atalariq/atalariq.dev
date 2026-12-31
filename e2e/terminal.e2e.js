import { expect, test } from "@playwright/test";

const open = async (page, path = "/terminal/") => {
  await page.goto(path);
  await page.locator("[data-ready]").waitFor({ timeout: 20_000 });
  return page.locator(".xterm-rows");
};
const type = async (page, ...lines) => {
  for (const line of lines) {
    await page.keyboard.type(line);
    await page.keyboard.press("Enter");
  }
};

test("runs what you type, as bash would", async ({ page }) => {
  const rows = await open(page);
  await type(page, "clear", "sort -rn hobby/artists.tsv | head -2 | wc -l", "cd work && pwd", "nope");
  await expect(rows).toContainText("/home/guest/work");
  await expect(rows).toContainText("~/work ❯");
  await expect(rows).toContainText("bash: nope: command not found");
});

test("Tab completes, even while a command still runs", async ({ page }) => {
  const rows = await open(page);
  await type(page, "clear", "ls");
  await page.keyboard.type("cat hobby/ar");
  await page.keyboard.press("Tab");
  await expect(rows).toContainText("cat hobby/artists.tsv");
  expect(new URL(page.url()).pathname).toBe("/terminal/");
});

test("Vim edits a file, and bash sees the change", async ({ page }) => {
  const rows = await open(page);
  await type(page, "vim about.md");
  await expect(rows).toContainText("NORMAL");
  await page.keyboard.type("Gohello from vim");
  await expect(rows).toContainText("INSERT");
  await page.keyboard.press("Escape");
  await type(page, ":wq", "clear", "tail -1 about.md");
  await expect(rows).toContainText("hello from vim");
});

test("the keyboard can always leave the terminal", async ({ page, isMobile }) => {
  test.skip(isMobile);
  await open(page);
  const inside = () => page.evaluate(() => !!document.activeElement.closest(".xterm"));
  expect(await inside()).toBe(true);
  await page.keyboard.press("Tab");
  expect(await inside()).toBe(false);
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.type("ls wo");
  await page.keyboard.press("Shift+Tab");
  expect(await inside()).toBe(false);
});

test("the homepage terminal runs its suggestions, and doesn't take the focus", async ({ page }) => {
  const rows = await open(page, "/#terminal");
  expect(await page.evaluate(() => !!document.activeElement.closest(".xterm"))).toBe(false);
  await page.getByRole("button", { name: "sort -rn" }).click();
  await expect(rows).toContainText("❯ sort -rn hobby/artists.tsv | head -3");
  await expect(rows).toContainText("1");
});

test("the theme command changes the page", async ({ page }) => {
  await open(page);
  await type(page, "theme light");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("text stays inside the window, and nothing logs an error", async ({ page }) => {
  const errors = [];
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  page.on("pageerror", (error) => errors.push(error.message));
  await open(page);
  await type(page, "echo $(seq 200)");
  const [screen, box] = await Promise.all([page.locator(".xterm-screen").boundingBox(), page.locator(".term .screen").boundingBox()]);
  expect(screen.x + screen.width).toBeLessThanOrEqual(box.x + box.width);
  expect(errors).toEqual([]);
});
