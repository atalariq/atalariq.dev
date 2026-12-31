// End-to-end: the homepage, old links into the terminal, and the redirects.
import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

const NAME = "Atalariq Barra Hadinugraha";

const SECTIONS = ["About", "Work", "Experience", "Writing", "Gallery", "Hobby", "Terminal", "Free"];

// Tests must not depend on what is playing right now.
test.beforeEach(({ page }) =>
  page.route("https://api.listenbrainz.org/**", (route) => route.fulfill({ json: { payload: { listens: [] } } })),
);

const stageTo = (page, share) =>
  page.evaluate((share) => {
    const stage = document.querySelector(".stage");
    scrollTo({ top: share * (stage.offsetHeight - innerHeight), behavior: "instant" });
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
      const works = page.locator("#work .works > li");
      await expect(works).toHaveCount(4);
      for (const [i, work] of ["themr studio", "wana", "agents.fn", "journey"].entries())
        await expect(works.nth(i)).toContainText(work);
      await expect(page.getByRole("link", { name: "hi@atalariq.dev" }).last()).toHaveAttribute(
        "href",
        "mailto:hi@atalariq.dev",
      );
      await expect(page.locator(".new svg").first()).toBeVisible();
    });
  });
}

test("the name comes first, then Windows takes the disk and loses it", async ({ page }) => {
  await page.goto("/");
  const windows = page.locator(".windows");
  const letters = page.locator(".new .part");
  await expect(windows).toBeHidden();
  await expect(letters).toHaveCount(8);
  for (const letter of await letters.all()) expect((await letter.boundingBox()).width).toBeGreaterThan(20);
  const area = async (locator) => {
    const { width, height } = await locator.boundingBox();
    return width * height;
  };
  await stageTo(page, 0.15);
  await expect(page.locator(".line.on")).toContainText("belajarlinux.org");
  expect(await area(windows)).toBeCloseTo(await area(page.locator(".disk")), -4);
  await stageTo(page, 0.34);
  await expect(page.locator(".line.on")).toContainText("dual boot");
  expect(await area(windows)).toBeLessThan((await area(page.locator(".disk"))) * 0.7);
  await stageTo(page, 0.57);
  await expect(page.locator(".line.on")).toHaveText("Windows was gone.");
  await expect(windows).toBeHidden();
  await stageTo(page, 0.84);
  for (const letter of await letters.all()) expect((await letter.boundingBox()).width).toBeGreaterThan(20);
  await stageTo(page, 0);
  await expect(page.locator(".line.on h1")).toBeVisible();
});

test("the partition under the pointer grows", async ({ page, isMobile }) => {
  test.skip(isMobile);
  await page.goto("/");
  const letter = page.locator(".new .part").nth(5);
  const width = async () => (await letter.boundingBox()).width;
  await page.mouse.move(40, 100);
  await page.waitForTimeout(700);
  const small = await width();
  const { x, y } = await letter.boundingBox();
  await page.mouse.move(x + 20, y + 100);
  await expect.poll(width).toBeGreaterThan(small * 1.5);
});

test("the word Windows never leaves its partition", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  for (const share of [0.1, 0.13, 0.2, 0.25, 0.34, 0.42, 0.48]) {
    await stageTo(page, share);
    await page.waitForTimeout(100);
    const [box, word] = await Promise.all(
      [".windows", ".windows b"].map((selector) => page.locator(selector).boundingBox()),
    );
    expect(word.x + word.width, `at ${share}`).toBeLessThanOrEqual(box.x + box.width + 1);
  }
});

test("the disk becomes the navigation", async ({ page }) => {
  await page.goto("/");
  const bar = page.getByRole("navigation", { name: "Sections" });
  await expect(bar).toBeHidden();
  await stageTo(page, 1.02);
  await expect(bar.getByRole("link")).toHaveText(SECTIONS);
  for (const name of ["Work", "Hobby", "Free", "About"]) {
    await bar.getByRole("link", { name }).click();
    await expect(bar.locator("[aria-current]")).toHaveText(name, { timeout: 10_000 });
    await expect(bar).toBeVisible();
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
  ["/#projects", /\/#work$/],
  ["/#link-lama", /\/lab\/link-lama\/$/],
]) {
  test(`the old address ${old} still leads somewhere`, async ({ page }) => {
    await page.goto(old);
    await expect(page).toHaveURL(now);
  });
}

test("the story stays in the accessibility tree while it plays", async ({ page }) => {
  await page.goto("/");
  await stageTo(page, 1.02);
  await expect(page.getByRole("heading", { level: 1, name: NAME })).toHaveCount(1);
  expect(await page.locator("main").ariaSnapshot()).toContain("I knew nothing about partitions.");
});

test("the theme button cycles, and the choice survives a reload", async ({ page }) => {
  await page.goto("/");
  const button = page.locator(".intro .theme");
  const root = page.locator("html");
  await expect(button).toHaveAccessibleName("Theme: system");
  await button.click();
  await expect(root).toHaveAttribute("data-theme", "light");
  await button.click();
  await expect(button).toHaveAccessibleName("Theme: dark");
  await page.reload();
  await expect(root).toHaveAttribute("data-theme", "dark");
  await page.locator(".intro .theme").click();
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
    const { y, height: tall } = await page.locator(".quick").boundingBox();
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

for (const name of ["Writing", "Gallery"])
  test(`the ${name} carousel moves with its buttons, and the page stays put`, async ({ page }) => {
    await page.goto(`/#${name.toLowerCase()}`);
    const track = page.getByRole("list", { name, exact: true });
    const [back, on] = [page.getByRole("button", { name: `Previous: ${name}` }), page.getByRole("button", { name: `Next: ${name}` })];
    const left = () => track.evaluate((element) => element.scrollLeft);
    await expect(back).toHaveAttribute("aria-disabled", "true");
    await on.click();
    await expect.poll(left).toBeGreaterThan(100);
    await expect(back).toHaveAttribute("aria-disabled", "false");
    await track.evaluate((element) => element.scrollTo({ left: 1e6, behavior: "instant" }));
    await expect(on).toHaveAttribute("aria-disabled", "true");
    await back.click();
    await expect(on).toHaveAttribute("aria-disabled", "false");
  });

test("dragging a carousel doesn't open the card under the mouse", async ({ page, isMobile }) => {
  test.skip(isMobile);
  await page.goto("/#writing");
  const track = page.getByRole("list", { name: "Writing", exact: true });
  await track.scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  const box = await track.boundingBox();
  await page.mouse.move(box.x + 700, box.y + 150);
  await page.mouse.down();
  await page.mouse.move(box.x + 300, box.y + 150, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => track.evaluate((element) => element.scrollLeft)).toBeGreaterThan(100);
  await expect(page).toHaveURL(/\/#writing$/);
  // The drag is over: Enter opens a card again.
  await track.locator('a[href^="/log/"]').first().focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/log\//);
});

test("a sideways wheel moves the carousel, not the page", async ({ page, isMobile }) => {
  test.skip(isMobile);
  await page.goto("/#writing");
  const track = page.getByRole("list", { name: "Writing", exact: true });
  await track.scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  const box = await track.boundingBox();
  await page.mouse.move(box.x + 300, box.y + 100);
  const before = await page.evaluate(() => scrollY);
  for (let i = 0; i < 6; i++) await page.mouse.wheel(90, 2);
  await expect.poll(() => track.evaluate((element) => element.scrollLeft)).toBeGreaterThan(100);
  expect(Math.abs((await page.evaluate(() => scrollY)) - before)).toBeLessThan(30);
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
    for (const link of [document.querySelector("#tab-books"), document.querySelector('header a[href$="#work"], nav a[href$="#work"]')]) {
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

test("the letters stand up, or stay flat without WebGL", async ({ page, browserName }) => {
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
  test.skip(browserName !== "chromium", "no WebGL in this test browser");
  await page.goto("/");
  await expect(page.locator(".standing canvas.letters")).toBeVisible({ timeout: 15_000 });
  await expect(page.locator(".new svg").first()).toBeHidden();
});

test("letters measured while the disk was folded still fill it later", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "no WebGL in this test browser");
  await page.goto("/#work");
  await expect(page.locator("canvas.letters")).toBeAttached({ timeout: 15_000 });
  await stageTo(page, 0);
  await expect
    .poll(() => page.evaluate(() => document.querySelector("canvas.letters").clientHeight - document.querySelector(".disk").clientHeight))
    .toBeGreaterThanOrEqual(0);
});
