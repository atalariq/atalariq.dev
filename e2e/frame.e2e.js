// End-to-end: what every page has around it. The cursor, the status line, the
// keys, the terminal behind ":", the things to find, accessibility and headers.
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PAGES = ["/", "/journal/", "/journal/frontend-tools-map/", "/journal/menulis-itu-susah/", "/works/themr-studio/", "/terminal/", "/404.html"];

test.beforeEach(({ page }) =>
  page.route("https://api.listenbrainz.org/**", (route) => route.fulfill({ json: { payload: { listens: [] } } })),
);

for (const path of PAGES)
  test(`${path} has no accessibility problems that axe can find`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const colorScheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme });
      await page.goto(path, { waitUntil: "networkidle" });
      const { violations } = await new AxeBuilder({ page }).exclude(".xterm").analyze();
      expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ target }) => target).join(" | ")}`), colorScheme).toEqual([]);
    }
  });

for (const path of PAGES)
  test(`${path} runs under the security policy, and fits a small phone`, async ({ page }) => {
    const errors = [];
    page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 320, height: 568 });
    const response = await page.goto(path, { waitUntil: "networkidle" });
    expect(response.headers()["content-security-policy"]).toContain("script-src 'self' 'sha256-");
    const realErrors = path === "/404.html" ? errors.filter((e) => !e.includes("404 (Not Found)")) : errors;
    expect(realErrors).toEqual([]);
    expect(await page.evaluate(() => document.scrollingElement.scrollWidth)).toBeLessThanOrEqual(320);
  });

test("a script that isn't ours doesn't run", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    const script = document.createElement("script");
    script.textContent = "window.hacked = true";
    document.head.append(script);
  });
  expect(await page.evaluate(() => window.hacked)).toBeUndefined();
});

test("the menu of a small screen keeps the keyboard inside", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "Safari skips links with Tab by default");
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto("/");
  await page.getByRole("button", { name: "Menu" }).click();
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => document.activeElement === document.body || !!document.activeElement.closest("header"))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(page.locator("main")).not.toHaveAttribute("inert");
});

test("the skip link doesn't change which kind of journal shows", async ({ page }) => {
  await page.goto("/journal/#note");
  await expect(page.locator(".shelves li:visible")).toHaveCount(1);
  await page.locator(".skip").focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#content:text$/);
  await expect(page.locator(".shelves li:visible")).toHaveCount(1);
});

test.describe("on a wide screen", () => {
  test.beforeEach(({ isMobile }) => test.skip(isMobile));

  test("the keys move the page, and a number opens a section", async ({ page }) => {
    await page.goto("/writing/frontend-tools-map/");
    const y = () => page.evaluate(() => scrollY);
    await page.keyboard.press("j");
    await expect.poll(y).toBeGreaterThan(50);
    await page.keyboard.press("G");
    await expect(page.locator(".status .percent")).toHaveText("Bot", { timeout: 10_000 });
    await page.keyboard.press("g");
    await page.keyboard.press("g");
    await expect(page.locator(".status .percent")).toHaveText("Top", { timeout: 10_000 });
    await page.keyboard.press("2");
    await expect(page).toHaveURL(/\/#works$/);
  });

  test("the keys can be turned off, and stay off", async ({ page }) => {
    await page.goto("/writing/");
    await page.keyboard.press("?");
    await page.getByLabel("Use these keys").uncheck();
    await page.reload();
    await page.keyboard.press("G");
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await page.getByRole("button", { name: "? keys" }).click();
    await expect(page.getByLabel("Use these keys")).not.toBeChecked();
  });

  test("a colon opens the terminal, exit closes it, and the focus comes back", async ({ page }) => {
    await page.goto("/writing/");
    const link = page.getByRole("link", { name: "Notes 1" });
    await link.focus();
    await page.keyboard.press(":");
    const drawer = page.getByRole("dialog", { name: "Terminal" });
    await expect(drawer.locator("[data-ready]")).toBeAttached({ timeout: 20_000 });
    await expect(page.locator(".status .mode")).toHaveText("INSERT");
    // The title, the terminal and the status line stand on each other.
    const [title, term, status] = await Promise.all([".drawer .title", ".drawer .term", ".status"].map((part) => page.locator(part).boundingBox()));
    expect(term.y).toBeCloseTo(title.y + title.height, 0);
    expect(status.y).toBeCloseTo(term.y + term.height, 0);
    await page.keyboard.type("echo hi | tr a-z A-Z");
    await page.keyboard.press("Enter");
    await expect(drawer.locator(".xterm-rows")).toContainText("HI");
    await page.keyboard.type("exit");
    await page.keyboard.press("Enter");
    await expect(drawer).toBeHidden();
    await expect(link).toBeFocused();
    // A slash searches: the start of the command is already there.
    await page.keyboard.press("/");
    await expect(drawer.locator(".xterm-rows")).toContainText('grep -ri "" ~');
    await page.keyboard.type("tumbler");
    await page.keyboard.press("Enter");
    await expect(drawer.locator(".xterm-rows")).toContainText('grep -ri "tumbler" ~');
  });

  test("a search never lands in a file that is open in Vim", async ({ page }) => {
    await page.goto("/journal/");
    await page.keyboard.press(":");
    const drawer = page.locator(".drawer");
    await drawer.locator("[data-ready]").waitFor({ timeout: 20_000 });
    await page.keyboard.type("vim about.md");
    await page.keyboard.press("Enter");
    await expect(drawer.locator(".xterm-rows")).toContainText("NORMAL");
    await page.keyboard.type("i");
    await expect(drawer.locator(".xterm-rows")).toContainText("INSERT");
    await drawer.getByRole("button", { name: "Close" }).click();
    await page.keyboard.press("/");
    await page.waitForTimeout(500);
    await expect(drawer.locator(".xterm-rows")).not.toContainText("grep");
  });

  test("keys typed while the terminal loads go to the terminal", async ({ page }) => {
    await page.route("**/terminal/files.json", async (route) => {
      await new Promise((done) => setTimeout(done, 1200));
      await route.continue();
    });
    await page.goto("/");
    await page.keyboard.press(":");
    await page.keyboard.type("echo 2 is not a section");
    await page.keyboard.press("Enter");
    await expect(page.locator(".drawer .xterm-rows")).toContainText("❯ echo 2 is not a section2 is not a section", { timeout: 20_000 });
    expect(new URL(page.url()).hash).toBe("");
  });

  test("keys keep their order while the terminal loads, also after a slash", async ({ page }) => {
    await page.route("**/terminal/files.json", async (route) => {
      await new Promise((done) => setTimeout(done, 900));
      await route.continue();
    });
    await page.goto("/journal/");
    await page.keyboard.press("/");
    await page.keyboard.type("abcdefghijklmnopqrstuvwxyz0123456789", { delay: 50 });
    await expect(page.locator(".drawer .xterm-rows")).toContainText('grep -ri "abcdefghijklmnopqrstuvwxyz0123456789" ~', { timeout: 20_000 });
  });

  test("a search looks everywhere, wherever the shell is", async ({ page }) => {
    await page.goto("/journal/");
    await page.keyboard.press(":");
    const drawer = page.locator(".drawer");
    await drawer.locator("[data-ready]").waitFor({ timeout: 20_000 });
    await page.keyboard.type("cd works");
    await page.keyboard.press("Enter");
    await expect(drawer.locator(".xterm-rows")).toContainText("~/works ❯");
    await drawer.getByRole("button", { name: "Close" }).click();
    await page.keyboard.press("/");
    await page.keyboard.type("Menulislah untuk");
    await page.keyboard.press("Enter");
    await expect(drawer.locator(".xterm-rows")).toContainText("journal/menulis-itu-susah.md");
  });

  test("closing and reopening while the drawer loads drops stale search and early keys", async ({ page }) => {
    await page.route("**/terminal/files.json", async (route) => {
      await new Promise((done) => setTimeout(done, 1000));
      await route.continue();
    });
    await page.goto("/journal/");
    const drawer = page.locator(".drawer");
    await page.keyboard.press("/");
    await page.keyboard.type("stale");
    await drawer.getByRole("button", { name: "Close" }).click();
    await page.keyboard.press(":");
    await drawer.locator("[data-ready]").waitFor({ timeout: 20_000 });
    await page.waitForTimeout(300);
    await expect(drawer.locator(".xterm-rows")).not.toContainText("stale");
    await expect(drawer.locator(".xterm-rows")).not.toContainText("grep -ri");
  });

  test("the drawer goes away when the keyboard moves on into the page", async ({ page }) => {
    await page.goto("/journal/");
    await page.keyboard.press(":");
    const drawer = page.locator(".drawer");
    await drawer.locator("[data-ready]").waitFor({ timeout: 20_000 });
    await drawer.getByRole("button").last().focus();
    await page.keyboard.press("Tab");
    await expect(drawer).toBeHidden();
    expect(await page.evaluate(() => document.activeElement !== document.body)).toBe(true);
  });

  test("which-key chords and Telescope fuzzy finder open, filter, and stay readable on #contact", async ({ page }) => {
    await page.goto("/");
    // Press Space -> which-key leader menu
    await page.keyboard.press(" ");
    const wk = page.getByRole("dialog", { name: "Key chords" });
    await expect(wk).toBeVisible();
    await expect(page.locator(".status .mode")).toHaveText("LEADER");
    // Press f -> +find submenu, then f -> Telescope modal
    await page.keyboard.press("f");
    await expect(wk).toContainText("Find anything");
    await page.keyboard.press("f");
    const tele = page.getByRole("dialog", { name: "Telescope fuzzy finder" });
    await expect(tele).toBeVisible();
    await expect(page.locator(".status .mode")).toHaveText("FIND");
    await tele.locator("input").fill("dotfiles");
    await expect(tele.locator(".tele-results")).toContainText("dotfiles-old");
    await expect(tele.locator(".tele-preview")).toContainText("2021");
    await page.keyboard.press("Escape");
    await expect(tele).toBeHidden();

    // Jump to #contact and verify statusbar NORMAL badge has high contrast (>= 4.5:1)
    await page.keyboard.press("8");
    await expect(page).toHaveURL(/\/#contact$/);
    const ratio = await page.evaluate(() => {
      const ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
      const lum = (css) => {
        ctx.fillStyle = css;
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b] = [...ctx.getImageData(0, 0, 1, 1).data].map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const el = document.querySelector(".status .mode");
      const s = getComputedStyle(el);
      const [a, b] = [lum(s.color), lum(s.backgroundColor)];
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    });
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });

  test("a choice counts even when storage is blocked", async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(window, "localStorage", { get: () => { throw new Error("blocked"); } }));
    await page.goto("/journal/");
    await page.keyboard.press("?");
    await page.getByLabel("Use these keys").uncheck();
    await page.keyboard.press("Escape");
    await page.keyboard.press("G");
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });

  test("open takes this tab to a page of the site", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press(":");
    await page.locator(".drawer [data-ready]").waitFor({ timeout: 20_000 });
    await page.keyboard.type("open works/wana.md");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/works\/wana\/$/);
  });

  test("the block cursor follows the mouse, and stops when asked", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".caret")).toHaveCount(0);
    await page.mouse.move(300, 600);
    await page.mouse.move(360, 648);
    const caret = page.locator(".caret");
    await expect(caret).toBeAttached();
    expect(await caret.evaluate((element) => element.style.transform)).toBe("translate(360px, 648px)");
    await expect(page.locator(".status .ruler")).toHaveText("28,31");
    // It never takes a click away from the page.
    await page.getByRole("link", { name: "See my works" }).hover();
    await expect(caret).toHaveClass(/link/);
    await page.keyboard.press("?");
    await page.getByLabel("Draw the block cursor").uncheck();
    await expect(caret).toHaveCount(0);
    expect(await page.evaluate(() => getComputedStyle(document.body).cursor)).toBe("auto");
  });

  test("nobody gets a drawn cursor who asked for less motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.mouse.move(300, 600);
    await page.mouse.move(360, 648);
    await expect(page.locator(".caret")).toHaveCount(0);
  });

  test("the favicon takes the colour of the section", async ({ page }) => {
    await page.goto("/");
    const icon = () => page.evaluate(() => document.querySelector('link[rel="icon"][type="image/svg+xml"]').href);
    expect(await icon()).toMatch(/favicon\.svg$/);
    await page.keyboard.press("2");
    await expect.poll(icon, { timeout: 10_000 }).toMatch(/^data:image\/svg\+xml/);
    const works = await icon();
    await page.keyboard.press("4");
    await expect.poll(icon, { timeout: 10_000 }).not.toBe(works);
  });

  test("a pane fills with ink, and the words stay readable", async ({ page }) => {
    await page.goto("/#works");
    const pane = page.locator("#works a.pane").nth(1);
    const colour = () => pane.evaluate((element) => getComputedStyle(element).color);
    const rest = await colour();
    await pane.hover();
    await expect.poll(colour).not.toBe(rest);
    expect(await pane.evaluate((element) => getComputedStyle(element, "::before").transform)).not.toContain("NaN");
  });

  test("rm -rf / wipes the page, and the page comes back", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press(":");
    await page.locator(".drawer [data-ready]").waitFor({ timeout: 20_000 });
    await page.keyboard.type("rm -rf /");
    await page.keyboard.press("Enter");
    await expect(page.locator(".wipe")).toBeVisible();
    await expect(page.locator(".wipe")).toHaveCount(0, { timeout: 12_000 });
    await expect(page.locator(".drawer .xterm-rows")).toContainText("Already did that once");
  });
});
