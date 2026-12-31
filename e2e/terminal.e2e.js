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
  await type(page, "clear", "sort -rn hobby/artists.txt | head -2 | wc -l", "cd works && pwd", "nope");
  await expect(rows).toContainText("/home/guest/works");
  await expect(rows).toContainText("~/works ❯");
  await expect(rows).toContainText("bash: nope: command not found");
});

test("Tab completes, even while a command still runs", async ({ page }) => {
  const rows = await open(page);
  await type(page, "clear", "ls");
  await page.keyboard.type("cat hobby/ar");
  await page.keyboard.press("Tab");
  await expect(rows).toContainText("cat hobby/artists.txt");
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
  await open(page, "/#terminal");
  await page.locator(".xterm-screen").click();
  await page.keyboard.type("ls wo");
  expect(await inside()).toBe(true);
  await page.keyboard.press("Shift+Tab");
  expect(await inside()).toBe(false);
});

test("the homepage terminal runs its suggestions, and doesn't take the focus", async ({ page, isMobile }) => {
  test.skip(isMobile); // A phone gets a link to the terminal's own page.
  const rows = await open(page, "/#terminal");
  expect(await page.evaluate(() => !!document.activeElement.closest(".xterm"))).toBe(false);
  await page.getByRole("button", { name: "sort -rn" }).click();
  await expect(rows).toContainText("❯ sort -rn hobby/artists.txt | head -5");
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

test("a paste that opens Vim types the rest into Vim", async ({ page }) => {
  const rows = await open(page);
  // A real paste: Firefox empties the clipboard of an event made by a script.
  await page.evaluate(() => {
    const area = Object.assign(document.createElement("textarea"), { value: "vim new.md\nibroken > other.md" });
    document.body.prepend(area);
    area.select();
  });
  await page.keyboard.press("Control+c");
  await page.locator(".xterm-helper-textarea").focus();
  await page.keyboard.press("Control+v");
  await expect(rows).toContainText("INSERT");
  await expect(rows).toContainText("broken > other.md");
});

test("a button doesn't throw away what was typed in Vim", async ({ page }) => {
  const rows = await open(page);
  await type(page, "vim about.md");
  await page.keyboard.type("ihello");
  await page.getByRole("button", { name: "help" }).click();
  await expect(rows).toContainText("Unsaved changes");
  await expect(rows).toContainText("hello");
});

test("a strange Tab doesn't freeze the terminal", async ({ page }) => {
  const rows = await open(page);
  await page.keyboard.type("cat about.md/");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Control+c");
  await type(page, "echo still here | tr a-z A-Z");
  await expect(rows).toContainText("STILL HERE");
});

test("the full screen terminal follows the theme", async ({ page }) => {
  await open(page);
  const colour = () => page.locator(".term").evaluate((term) => getComputedStyle(term).backgroundColor);
  await type(page, "theme light");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  const light = await colour();
  await type(page, "theme dark");
  await expect.poll(colour).not.toBe(light);
});

test("a pager keeps the lines as they are", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const rows = await open(page);
  await type(page, "echo this line has enough filler for a search test | less");
  await expect(rows).toContainText("(pipe)");
  await type(page, "/for a");
  await expect(rows).not.toContainText("E486");
});
