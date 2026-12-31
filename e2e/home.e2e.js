// End-to-end: the homepage, old links into the terminal, and the redirects.
import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

const NAME = "Atalariq Barra Hadinugraha";

const SECTIONS = ["About", "Works & Projects", "Experiences", "Writing", "Gallery", "Hobby", "Terminal", "Contact"];

// Tests must not depend on what is playing right now.
test.beforeEach(({ page }) =>
  page.route("https://api.listenbrainz.org/**", (route) => route.fulfill({ json: { payload: { listens: [] } } })),
);

/** Whether this browser draws WebGL on a graphics card. Without one the letters stay flat. */
const hasCard = (page) =>
  page.evaluate(() => document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true }) !== null);
/** The story plays on a wide screen with a mouse. A phone reads it. */
const stageTo = (page, share) =>
  page.evaluate((share) => {
    const stage = document.querySelector(".stage");
    scrollTo({ top: share * (stage.offsetHeight - 2 * innerHeight), behavior: "instant" });
    // The page answers a scroll in the next frame.
    return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
  }, share);

for (const [name, options] of [
  ["without JavaScript", { javaScriptEnabled: false }],
  ["with reduced motion", { reducedMotion: "reduce" }],
]) {
  test.describe(name, () => {
    test.use(options);
    test("the story reads as text, with the work and the email", async ({ page }) => {
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(NAME);
      for (const line of await page.locator(".line").all()) await expect(line).toBeVisible();
      const works = page.locator("#works a.pane");
      for (const [i, work] of ["themr studio", "wana", "agents.fn"].entries())
        await expect(works.nth(i)).toContainText(work);
      await expect(page.getByRole("link", { name: "hi@atalariq.dev" }).last()).toHaveAttribute(
        "href",
        "mailto:hi@atalariq.dev",
      );
      await expect(page.locator(".new svg").first()).toBeVisible();
    });
  });
}

test("the name comes first, then Windows takes the disk and loses it", async ({ page, isMobile }) => {
  test.skip(isMobile);
  await page.goto("/");
  const windows = page.locator(".windows");
  const letters = page.locator(".new .part");
  await expect(windows).toBeHidden();
  await expect(letters).toHaveCount(8);
  const wide = async (locator) => (await locator.boundingBox())?.width ?? 0;
  for (const letter of await letters.all()) expect(await wide(letter)).toBeGreaterThan(20);
  const disk = await wide(page.locator(".disk"));
  await stageTo(page, 0.18);
  await expect(page.locator(".line.on")).toContainText("belajarlinux.org");
  expect(await wide(windows)).toBeCloseTo(disk, 0);
  await stageTo(page, 0.38);
  await expect(page.locator(".line.on")).toContainText("dual boot");
  expect(await wide(windows)).toBeLessThan(disk * 0.7);
  await stageTo(page, 0.58);
  await expect(page.locator(".line.on")).toHaveText("Windows was gone.");
  await expect(windows).toBeHidden();
  await stageTo(page, 0.98);
  for (const letter of await letters.all()) expect(await wide(letter)).toBeGreaterThan(20);
  await stageTo(page, 0);
  await expect(page.locator(".line.on h1")).toBeVisible();
});

test("scrolling through the story never lays the page out again", async ({ page, isMobile, browserName }) => {
  test.skip(isMobile || browserName !== "chromium");
  await page.goto("/");
  test.skip(!(await hasCard(page)), "no graphics card in this browser");
  await expect(page.locator(".standing canvas.letters")).toBeVisible({ timeout: 15_000 });
  await page.evaluate(() => {
    window.shift = 0;
    new PerformanceObserver((list) => list.getEntries().forEach((entry) => (shift += entry.value))).observe({ type: "layout-shift" });
  });
  for (let share = 0; share <= 1; share += 0.05) await stageTo(page, share);
  expect(await page.evaluate(() => window.shift)).toBeLessThan(0.01);
});

test("a phone reads the story in one go, without WebGL", async ({ page, isMobile }) => {
  test.skip(!isMobile);
  await page.goto("/", { waitUntil: "networkidle" });
  for (const line of await page.locator(".line").all()) await expect(line).toBeVisible();
  await expect(page.locator("canvas.letters")).toHaveCount(0);
  const screens = await page.evaluate(() => (document.querySelector("#about").getBoundingClientRect().top + scrollY) / innerHeight);
  expect(screens).toBeLessThan(2.5);
});

test("the navigation says where you are, and takes you elsewhere", async ({ page, isMobile }) => {
  await page.goto("/");
  if (isMobile) {
    const menu = page.getByRole("navigation", { name: "Menu" });
    for (const name of ["Works & Projects", "Hobby", "Contact", "About"]) {
      await page.getByRole("button", { name: "Menu" }).click();
      await expect(menu.getByRole("link")).toHaveText(SECTIONS);
      for (const link of await menu.getByRole("link").all()) expect((await link.boundingBox()).height).toBeGreaterThanOrEqual(44);
      await menu.getByRole("link", { name }).click();
      await expect(menu).toBeHidden();
      await expect(page.locator(".bar .here")).toHaveText(name, { timeout: 10_000 });
    }
    return;
  }
  const bar = page.getByRole("navigation", { name: "Sections" });
  await expect(bar.getByRole("link")).toHaveText(SECTIONS);
  for (const name of ["Works & Projects", "Hobby", "Contact", "About"]) {
    await bar.getByRole("link", { name }).click();
    await expect(bar.locator("[aria-current]")).toHaveText(name, { timeout: 10_000 });
  }
});

for (const [tab, command] of [
  ["linktree", "cat links.txt"],
  ["vision", "cat vision.md"],
]) {
  test(`/#${tab} ends up in the terminal`, async ({ page }) => {
    await page.goto(`/#${tab}`);
    await expect(page).toHaveURL(new RegExp(`/terminal/#${tab}$`));
    await expect(page.locator(".xterm-rows")).toContainText(command, { timeout: 15_000 });
  });
}

test("every text on a flat colour reaches AA contrast", async ({ page }) => {
  for (const colorScheme of ["light", "dark"]) {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.goto("/");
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
      const found = [];
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) {
        const element = walk.currentNode.parentElement;
        if (!walk.currentNode.data.trim() || !element.checkVisibility() || /SCRIPT|STYLE/.test(element.tagName)) continue;
        let box = element;
        while (box.parentElement && rgb(getComputedStyle(box).backgroundColor)[3] < 255) box = box.parentElement;
        const style = getComputedStyle(element);
        const [a, b] = [light(style.color), light(getComputedStyle(box).backgroundColor)];
        const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        if (ratio < (parseFloat(style.fontSize) >= 24 ? 3 : 4.5))
          found.push(`${ratio.toFixed(2)} ${walk.currentNode.data.trim().slice(0, 40)}`);
      }
      return found;
    });
    expect(low, colorScheme).toEqual([]);
  }
});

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
      await readFile(new URL(`../public/${dir}/index.html`, import.meta.url), "utf8"),
    );
  });
}

test("the 404 page leads home", async ({ page }) => {
  await page.goto("/404.html");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("404");
  await page.getByRole("link", { name: "Go to the homepage" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(NAME);
});

for (const [old, now] of [
  ["/#projects", /\/#works$/],
  ["/#work", /\/#works$/],
  ["/#experience", /\/#experiences$/],
  ["/#link-lama", /\/lab\/link-lama\/$/],
]) {
  test(`the old address ${old} still leads somewhere`, async ({ page }) => {
    await page.goto(old);
    await expect(page).toHaveURL(now);
  });
}

test("the story stays in the accessibility tree while it plays", async ({ page }) => {
  await page.goto("/");
  await stageTo(page, 1);
  await expect(page.getByRole("heading", { level: 1, name: NAME })).toHaveCount(1);
  expect(await page.locator("main").ariaSnapshot()).toContain("I knew nothing about partitions.");
});

test("the theme button cycles, and the choice survives a reload", async ({ page }) => {
  await page.goto("/");
  const button = page.locator(".bar .theme");
  const root = page.locator("html");
  await expect(button).toHaveAccessibleName("Theme: system");
  await button.click();
  await expect(root).toHaveAttribute("data-theme", "light");
  await button.click();
  await expect(button).toHaveAccessibleName("Theme: dark");
  await page.reload();
  await expect(root).toHaveAttribute("data-theme", "dark");
  await page.locator(".bar .theme").click();
  await expect(root).not.toHaveAttribute("data-theme");
});

test("the music section shows what is playing", async ({ page }) => {
  await page.route("https://api.listenbrainz.org/**/playing-now", (route) =>
    route.fulfill({ json: { payload: { listens: [{ track_metadata: { track_name: "Alison", artist_name: "Slowdive" } }] } } }),
  );
  await page.goto("/#music");
  await expect(page.locator(".playing")).toHaveText(/Playing now\s*Alison\s*Slowdive/);
});

test("the music section survives without ListenBrainz", async ({ page }) => {
  await page.route("https://api.listenbrainz.org/**", (route) => route.abort());
  await page.goto("/#music");
  await expect(page.locator(".playing")).toContainText("Last played");
});

for (const [width, height] of [
  [320, 480],
  [360, 640],
  [844, 390],
  [1024, 600],
]) {
  test(`the introduction fits a ${width}x${height} screen`, async ({ page, isMobile }) => {
    test.skip(isMobile);
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    // The smallest one has room for the first button only.
    const { y, height: tall } = await page.locator(width === 320 ? ".quick .button" : ".quick").boundingBox();
    expect(y + tall).toBeLessThanOrEqual(height);
  });
}

test("the hobbies are tabs that stay in reach", async ({ page }) => {
  await page.goto("/#music");
  const tab = (name) => page.getByRole("tab", { name });
  await expect(tab("@music")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#music")).toBeVisible();
  await expect(page.locator("#film")).toBeHidden();
  await page.locator("#music .more").scrollIntoViewIfNeeded();
  await page.evaluate(() => scrollBy({ top: 200, behavior: "instant" }));
  await expect(page.getByRole("tablist")).toBeInViewport({ ratio: 1 });
  // Changing the tab from deep in one shows the next from its top.
  await tab("@film").click();
  await expect(page.locator("#film h3")).toBeInViewport();
  await expect(page.locator("#music")).toBeHidden();
  await tab("@film").press("ArrowRight");
  await expect(tab("@music")).toBeFocused();
  await tab("@music").press("End");
  await expect(page.locator("#others")).toBeVisible();
});

test("without JavaScript every hobby is on the page", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/");
  for (const id of ["film", "music", "books", "others"]) await expect(page.locator(`#${id}`)).toBeVisible();
  await context.close();
});

test("a tab chosen while the page still glides stays on screen", async ({ page, isMobile }) => {
  test.skip(isMobile);
  await page.goto("/#music");
  await page.mouse.move(600, 500);
  await page.mouse.wheel(0, 900);
  await page.waitForTimeout(80);
  await page.getByRole("tab", { name: "@film" }).click();
  await page.waitForTimeout(900);
  await expect(page.locator("#film h3")).toBeInViewport();
  await page.getByRole("tab", { name: "@film" }).press("ArrowRight");
  await expect(page).toHaveURL(/#music$/);
});

/** Waits until the page has stopped scrolling. */
const settled = (page) =>
  page.evaluate(async () => {
    for (let still = 0, last = -1; still < 20; last = scrollY) {
      await new Promise(requestAnimationFrame);
      still = scrollY === last ? still + 1 : 0;
    }
  });

test("a tab chosen just before the page glides past it stays on screen", async ({ page, isMobile }) => {
  test.skip(isMobile);
  await page.goto("/#hobby");
  await settled(page);
  await page.mouse.move(600, 500);
  const wheel = page.mouse.wheel(0, 1000); // more moves past the tabs in one frame
  // As soon as the page moves, while the tabs are still where they were.
  await page.evaluate(
    () =>
      new Promise((done) =>
        addEventListener("scroll", () => (document.querySelector("#tab-film").click(), done()), { once: true }),
      ),
  );
  await wheel;
  await page.waitForTimeout(1200);
  await expect(page.locator("#film h3")).toBeInViewport();
});

test("a link to one tab shows its heading below the tabs", async ({ page }) => {
  await page.goto("/#music");
  await settled(page);
  const gap = await page.evaluate(
    () =>
      document.querySelector("#music h3").getBoundingClientRect().top -
      document.querySelector("[data-tabs]").getBoundingClientRect().bottom,
  );
  expect(gap).toBeGreaterThan(0);
});

test("a link opened in a new tab leaves this page where it is", async ({ page, isMobile }) => {
  test.skip(isMobile);
  await page.goto("/#hobby");
  await settled(page);
  const before = await page.evaluate(() => scrollY);
  await page.evaluate(() => {
    addEventListener("click", (event) => event.preventDefault(), true); // no real new tab in the test
    for (const link of [document.querySelector("#tab-books"), document.querySelector('.tabs a[href$="#works"]')]) {
      link.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, composed: true, ctrlKey: true }));
    }
  });
  await page.waitForTimeout(900);
  expect(await page.evaluate(() => scrollY)).toBe(before);
});

test("the social links are at the bottom", async ({ page }) => {
  await page.goto("/#contact");
  await expect(page.locator(".social a")).toHaveText(["GitHub", "LinkedIn", "Instagram", "YouTube", "Threads", "GitLab", "Codeberg"]);
});

test("the letters stand up, or stay flat without WebGL", async ({ page, browserName, isMobile }) => {
  test.skip(isMobile);
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      return /webgl/.test(type) && location.search === "?flat" ? null : real.call(this, type, ...rest);
    };
  });
  await page.goto("/?flat");
  await page.waitForLoadState("networkidle");
  await expect(page.locator(".new svg").first()).toBeVisible();
  await expect(page.locator(".standing")).toHaveCount(0);
  await page.goto("/");
  test.skip(browserName !== "chromium" || !(await hasCard(page)), "no graphics card in this browser");
  await expect(page.locator(".standing canvas.letters")).toBeVisible({ timeout: 15_000 });
  await expect(page.locator(".new svg").first()).toBeHidden();
});

for (const id of ["works", "hobby", "terminal"])
  test(`a link to #${id} lands on it`, async ({ page }) => {
    await page.goto(`/#${id}`);
    await page.evaluate(() => document.fonts.ready);
    const top = () => page.locator(`#${id}`).evaluate((section) => Math.abs(section.getBoundingClientRect().top - 44));
    await expect.poll(top).toBeLessThan(20);
  });

// The browser glides to the section, and a font that arrives on the way moves it.
for (const late of [60, 120, 200, 900])
  test(`a link to a tab lands on it when the fonts come after ${late} ms`, async ({ page }) => {
    await page.route("**/*.woff2", async (route) => {
      await new Promise((done) => setTimeout(done, late));
      await route.continue();
    });
    await page.goto("/#music");
    await page.evaluate(() => document.fonts.ready);
    await settled(page);
    const gap = await page.evaluate(
      () => document.querySelector("#music h3").getBoundingClientRect().top - document.querySelector("[data-tabs]").getBoundingClientRect().bottom,
    );
    expect(gap).toBeGreaterThan(0);
    expect(gap).toBeLessThan(200);
  });
