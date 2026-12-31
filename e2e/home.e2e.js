// End-to-end: the homepage, 5-chapter story, 8 sections, 6 After Hours tabs,
// Now Server Island, old links, and Worker redirects.
import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

const NAME = "Atalariq Barra Hadinugraha";

const SECTIONS = ["Story", "Works", "Journey", "Journal", "Frames", "After Hours", "Now", "Contact"];

test.beforeEach(({ page }) =>
  page.route("https://api.listenbrainz.org/**", (route) => route.fulfill({ json: { payload: { listens: [] } } })),
);

const hasCard = (page) =>
  page.evaluate(() => document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true }) !== null);

const stageTo = (page, share) =>
  page.evaluate((share) => {
    const stage = document.querySelector(".stage");
    scrollTo({ top: share * (stage.offsetHeight - 2 * innerHeight), behavior: "instant" });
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
      await expect(page.locator(".new .part b")).toHaveCount(0);
      for (const line of await page.locator(".line").all()) await expect(line).toBeVisible();
      const works = page.locator("#works a.pane");
      for (const [i, work] of ["themr studio", "wana", "agents.fn"].entries())
        await expect(works.nth(i)).toContainText(work);
      await expect(page.getByRole("link", { name: "hi@atalariq.dev" }).last()).toHaveAttribute("href", "mailto:hi@atalariq.dev");
      await expect(page.locator(".new svg").first()).toBeVisible();
    });
  });
}

test("the name comes first, without duplicate labels, then the 5-chapter story plays", async ({ page, isMobile }) => {
  test.skip(isMobile);
  await page.goto("/");
  const windows = page.locator(".windows");
  const letters = page.locator(".new .part");
  await expect(windows).toBeHidden();
  await expect(letters).toHaveCount(8);
  await expect(page.locator(".new .part b")).toHaveCount(0);
  const wide = async (locator) => (await locator.boundingBox())?.width ?? 0;
  for (const letter of await letters.all()) expect(await wide(letter)).toBeGreaterThan(20);
  const disk = await wide(page.locator(".disk"));
  await stageTo(page, 0.18);
  await expect(page.locator(".line.on")).toContainText("TK");
  expect(await wide(windows)).toBeCloseTo(disk, 0);
  await stageTo(page, 0.36);
  await expect(page.locator(".line.on")).toContainText("SD");
  expect(await wide(windows)).toBeLessThan(disk * 0.7);
  await stageTo(page, 0.56);
  await expect(page.locator(".line.on")).toContainText("SMP");
  await expect(windows).toBeHidden();
  await stageTo(page, 0.98);
  await expect(page.locator(".line.on")).toContainText("Kuliah");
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

test("the first section slides over the disk, not under it", async ({ page, isMobile }) => {
  test.skip(isMobile);
  await page.goto("/");
  for (const share of [1.1, 1.2, 1.3]) {
    await stageTo(page, share);
    // Everything from the top edge of the section down has to belong to it.
    const under = await page.evaluate(() => {
      const section = document.querySelector(".stage + .block");
      const top = Math.max(section.getBoundingClientRect().top, document.querySelector(".bar").offsetHeight);
      const found = [];
      for (let y = top + 6; y < innerHeight - 40; y += 40)
        for (let x = 20; x < innerWidth; x += 90) if (!section.contains(document.elementFromPoint(x, y))) found.push(`${x},${Math.round(y)}`);
      return { visible: top < innerHeight - 100, found };
    });
    expect(under).toEqual({ visible: true, found: [] });
  }
});

test("every coloured section has its pattern, and its first words keep their distance", async ({ page }) => {
  await page.goto("/");
  const plain = await page.locator("main > .block:not(.free)").evaluateAll((sections) =>
    sections.filter((section) => getComputedStyle(section).backgroundImage === "none").map(({ id }) => id));
  expect(plain).toEqual([]);
  const gaps = await page.locator(".block > .top + *").evaluateAll((lists) =>
    lists.map((list) => list.getBoundingClientRect().top - list.previousElementSibling.lastElementChild.getBoundingClientRect().bottom));
  expect(gaps.length).toBeGreaterThan(0);
  for (const gap of gaps) expect(gap).toBeGreaterThanOrEqual(16);
});

test("a phone reads the story in one go, without WebGL", async ({ page, isMobile }) => {
  test.skip(!isMobile);
  await page.goto("/", { waitUntil: "networkidle" });
  for (const line of await page.locator(".line").all()) await expect(line).toBeVisible();
  await expect(page.locator("canvas.letters")).toHaveCount(0);
  const screens = await page.evaluate(() => (document.querySelector("#story").getBoundingClientRect().top + scrollY) / innerHeight);
  expect(screens).toBeLessThan(2.5);
});

test("the navigation says where you are, and takes you elsewhere", async ({ page, isMobile }) => {
  await page.goto("/");
  if (isMobile) {
    const menu = page.getByRole("navigation", { name: "Menu" });
    for (const name of ["Works", "After Hours", "Contact", "Story"]) {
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
  for (const name of ["Works", "After Hours", "Contact", "Story"]) {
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

for (const [dir, target] of [
  ["personal-picks", "https://atalariq-labs.github.io/ppw-personal-picks/"],
  ["PPW1", "https://atalariq-labs.github.io/PPW1/"],
]) {
  test(`/${dir}/ keeps its meta refresh`, async ({ request }) => {
    const response = await request.get(`/${dir}/`);
    expect(response.ok()).toBe(true);
    const served = await response.text();
    expect(served).toContain(`<meta http-equiv="refresh" content="0; url=${target}" />`);
    expect(served).toBe(await readFile(new URL(`../public/${dir}/index.html`, import.meta.url), "utf8"));
  });
}

test("the 404 page leads home", async ({ page }) => {
  await page.goto("/404.html");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("404");
  await page.getByRole("link", { name: "Go to the homepage" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(NAME);
});

for (const [old, now] of [
  ["/#about", /\/#story$/],
  ["/#projects", /\/#works$/],
  ["/#work", /\/#works$/],
  ["/#experience", /\/#journey$/],
  ["/#experiences", /\/#journey$/],
  ["/#writing", /\/#journal$/],
  ["/#gallery", /\/#frames$/],
  ["/#hobby", /\/#after-hours$/],
  ["/#music", /\/#sound$/],
  ["/#film", /\/#cinema$/],
  ["/#terminal", /\/terminal\/$/],
  ["/#link-lama", /\/lab\/link-lama\/$/],
]) {
  test(`the old address ${old} still leads somewhere`, async ({ page }) => {
    await page.goto(old);
    await expect(page).toHaveURL(now);
  });
}

test("the Worker serves HTTP 301/302 redirects for legacy paths", async ({ request }) => {
  const r1 = await request.get("/writing/", { maxRedirects: 0 });
  expect(r1.status()).toBe(301);
  expect(r1.headers()["location"]).toMatch(/\/journal\/$/);

  const r2 = await request.get("/work/wana/", { maxRedirects: 0 });
  expect(r2.status()).toBe(301);
  expect(r2.headers()["location"]).toMatch(/\/works\/wana\/$/);

  const r3 = await request.get("/wana/", { maxRedirects: 0 });
  expect(r3.status()).toBe(302);
  expect(r3.headers()["location"]).toBe("https://atalariq.github.io/wana/?from=atalariq.dev");
});

test("the story stays in the accessibility tree while it plays", async ({ page }) => {
  await page.goto("/");
  await stageTo(page, 1);
  await expect(page.getByRole("heading", { level: 1, name: NAME })).toHaveCount(1);
  expect(await page.locator("main").ariaSnapshot()).toContain("Plants vs. Zombies");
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

test("the sound section shows what is playing", async ({ page }) => {
  await page.route("https://api.listenbrainz.org/**/playing-now", (route) =>
    route.fulfill({ json: { payload: { listens: [{ track_metadata: { track_name: "Alison", artist_name: "Slowdive" } }] } } }),
  );
  await page.goto("/#sound");
  await expect(page.locator(".playing")).toHaveText(/Playing now\s*Alison\s*Slowdive/);
});

test("the sound section survives without ListenBrainz", async ({ page }) => {
  await page.route("https://api.listenbrainz.org/**", (route) => route.abort());
  await page.goto("/#sound");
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
    const { y, height: tall } = await page.locator(width === 320 ? ".quick .button" : ".quick").boundingBox();
    expect(y + tall).toBeLessThanOrEqual(height);
  });
}

test("After Hours has six tabs that stay in reach", async ({ page }) => {
  await page.goto("/#sound");
  const tab = (name) => page.getByRole("tab", { name });
  await expect(tab("@sound")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#sound")).toBeVisible();
  await expect(page.locator("#cinema")).toBeHidden();
  await page.locator("#sound .more").scrollIntoViewIfNeeded();
  await page.evaluate(() => scrollBy({ top: 200, behavior: "instant" }));
  await expect(page.getByRole("tablist")).toBeInViewport({ ratio: 1 });
  await tab("@cinema").click();
  await expect(page.locator("#cinema h3")).toBeInViewport();
  await expect(page.locator("#sound")).toBeHidden();
  await tab("@cinema").press("ArrowRight");
  await expect(tab("@sound")).toBeFocused();
  await tab("@sound").press("End");
  await expect(page.locator("#cafes")).toBeVisible();
});

test("without JavaScript every After Hours panel is on the page", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/");
  for (const id of ["cinema", "sound", "library", "gaming", "trails", "cafes"]) await expect(page.locator(`#${id}`)).toBeVisible();
  await context.close();
});

const settled = (page) =>
  page.evaluate(async () => {
    for (let still = 0, last = -1; still < 20; last = scrollY) {
      await new Promise(requestAnimationFrame);
      still = scrollY === last ? still + 1 : 0;
    }
  });

test("a tab chosen while the page still glides stays on screen", async ({ page, isMobile }) => {
  test.skip(isMobile);
  await page.goto("/#sound");
  await page.mouse.move(600, 500);
  await page.mouse.wheel(0, 900);
  await page.waitForTimeout(80);
  await page.getByRole("tab", { name: "@cinema" }).click();
  await page.waitForTimeout(900);
  await expect(page.locator("#cinema h3")).toBeInViewport();
  await page.getByRole("tab", { name: "@cinema" }).press("ArrowRight");
  await expect(page).toHaveURL(/#sound$/);
});

test("a link to one tab shows its heading below the tabs", async ({ page }) => {
  await page.goto("/#sound");
  await settled(page);
  const gap = await page.evaluate(
    () =>
      document.querySelector("#sound h3").getBoundingClientRect().top -
      document.querySelector("[data-tabs]").getBoundingClientRect().bottom,
  );
  expect(gap).toBeGreaterThan(0);
});

test("the Now section renders live focus and activity", async ({ page }) => {
  await page.goto("/#now");
  await expect(page.locator("#now")).toContainText("Now");
  await expect(page.locator("#now .now-focus li").first()).toBeVisible();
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

for (const id of ["works", "after-hours", "now"])
  test(`a link to #${id} lands on it`, async ({ page }) => {
    await page.goto(`/#${id}`);
    await page.evaluate(() => document.fonts.ready);
    const top = () => page.locator(`#${id}`).evaluate((section) => Math.abs(section.getBoundingClientRect().top - 44));
    await expect.poll(top).toBeLessThan(20);
  });

for (const late of [60, 200, 900])
  test(`a link to a tab lands on it when the fonts come after ${late} ms`, async ({ page }) => {
    await page.route("**/*.woff2", async (route) => {
      await new Promise((done) => setTimeout(done, late));
      await route.continue();
    });
    await page.goto("/#sound");
    await page.evaluate(() => document.fonts.ready);
    await settled(page);
    const gap = await page.evaluate(
      () => document.querySelector("#sound h3").getBoundingClientRect().top - document.querySelector("[data-tabs]").getBoundingClientRect().bottom,
    );
    expect(gap).toBeGreaterThan(0);
    expect(gap).toBeLessThan(200);
  });

test("every section fits one screen on a laptop, with nothing cut off", async ({ page, isMobile }) => {
  test.skip(isMobile);
  for (const [width, height] of [
    [1280, 720],
    [1440, 900],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const blocks = await page.evaluate(() =>
      [...document.querySelectorAll("main > .block")].map((block) => ({
        id: block.id,
        screens: block.offsetHeight / innerHeight,
        cut: [...block.querySelectorAll(".pane")].filter((pane) => pane.scrollHeight > pane.clientHeight + 1).length,
      })),
    );
    expect(blocks).toHaveLength(SECTIONS.length);
    for (const { id, screens, cut } of blocks) {
      expect(screens, `${id} at ${width}`).toBeGreaterThan(0.85);
      expect(screens, `${id} at ${width}`).toBeLessThan(1.1);
      expect(cut, `${id} at ${width}`).toBe(0);
    }
  }
});

test("the disk shows what was on it in each era", async ({ page, isMobile }) => {
  test.skip(isMobile);
  await page.setViewportSize({ width: 1366, height: 650 }); // the least room there is
  await page.goto("/");
  await expect(page.locator(".on-disk.on")).toHaveCount(0);
  for (const [at, first] of [
    [0.18, "Plants vs. Zombies"],
    [0.4, "Point Blank"],
    [0.6, "Linux Mint"],
    [0.75, "Competitive programming"],
  ]) {
    await stageTo(page, at);
    await expect(page.locator(".on-disk.on")).toHaveCount(1);
    const items = page.locator(".on-disk.on li");
    await expect(items.first()).toHaveText(first);
    await expect(items.last()).toHaveCSS("transform", "none"); // the last one has landed
    // Nothing falls off the disk, or onto the word Windows.
    const inside = await page.evaluate(() => {
      const list = document.querySelector(".on-disk.on");
      const disk = document.querySelector(".disk").getBoundingClientRect();
      const word = document.querySelector(".windows:not([hidden]) b")?.getBoundingClientRect();
      const items = [...list.children].map((li) => li.getBoundingClientRect());
      const floor = word && ["TK", "SD"].includes(list.dataset.era) ? word.top : disk.bottom;
      return items.every((item) => item.bottom <= floor + 1 && item.right <= disk.right);
    });
    expect(inside, first).toBe(true);
  }
  await stageTo(page, 0.98);
  await expect(page.locator(".on-disk.on")).toHaveCount(0);
});
