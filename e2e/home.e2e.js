// End-to-end: the homepage, old links into the terminal, and the redirects.
import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

const NAME = "Atalariq Barra Hadinugraha";

const SECTIONS = ["About", "Work", "Writing", "Film", "Music", "Books", "Free"];
const stageTo = (page, share) =>
  page.evaluate((share) => {
    const stage = document.querySelector(".stage");
    scrollTo({ top: share * (stage.offsetHeight - innerHeight), behavior: "instant" });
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
      await expect(works).toHaveCount(3);
      for (const [i, work] of ["wana", "agents.fn", "dev-journey"].entries())
        await expect(works.nth(i)).toContainText(work);
      await expect(page.getByRole("link", { name: "hi@atalariq.dev" })).toHaveAttribute(
        "href",
        "mailto:hi@atalariq.dev",
      );
      if (options.javaScriptEnabled === false) await expect(page.locator("#cmd")).toBeHidden();
    });
  });
}

test("scrolling erases Windows, then fills the disk", async ({ page }) => {
  await page.goto("/");
  const windows = page.locator(".windows");
  const size = async () => {
    const { width, height } = await windows.boundingBox();
    return width * height;
  };
  const full = await size();
  await stageTo(page, 0.25);
  await expect(page.locator(".line.on")).toContainText("dual boot");
  expect(await size()).toBeCloseTo(full * 0.6, -4);
  await stageTo(page, 0.52);
  await expect(page.locator(".line.on")).toHaveText("Windows was gone.");
  await expect(windows).toBeHidden();
  await stageTo(page, 0.82);
  for (const part of await page.locator(".new .part").all())
    expect((await part.boundingBox()).width).toBeGreaterThan(20);
  await stageTo(page, 0);
  await expect(windows).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("the word Windows never leaves its partition", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  for (const share of [0, 0.12, 0.15, 0.25, 0.36, 0.42]) {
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
  for (const name of ["Work", "Film", "Free", "About"]) {
    await bar.getByRole("link", { name }).click();
    await expect(bar.locator("[aria-current]")).toHaveText(name, { timeout: 10_000 });
    await expect(bar).toBeVisible();
  }
});

test("the film strip can reach the last film", async ({ page, isMobile }) => {
  await page.goto("/");
  const last = page.locator(".films li").last();
  if (isMobile) await page.locator(".films").evaluate((strip) => (strip.scrollLeft = strip.scrollWidth));
  else
    await page.evaluate(() => {
      const reel = document.querySelector(".reel");
      scrollTo({ top: reel.offsetTop + reel.offsetHeight - innerHeight, behavior: "instant" });
    });
  await page.waitForTimeout(200);
  const { x, width } = await last.boundingBox();
  expect(x + width).toBeLessThanOrEqual(page.viewportSize().width);
});

test("the prompt runs the terminal's commands", async ({ page }) => {
  await page.goto("/#contact");
  const input = page.locator("#cmd");
  const log = page.getByRole("log");
  const type = async (command) => {
    await input.fill(command);
    await input.press("Enter");
  };
  await type("hello");
  await expect(log).toContainText("command not found: hello");
  await type("cd projects");
  await expect(page.locator(".shell label")).toContainText("~/projects");
  await input.press("ArrowUp");
  await expect(input).toHaveValue("cd projects");
  await type("ls");
  await expect(log).toContainText("agents.fn");
  await type("clear");
  await expect(log).toBeEmpty();
});

for (const tab of ["linktree", "vision"]) {
  test(`/#${tab} ends up in the terminal on that tab`, async ({ page }) => {
    await page.goto(`/#${tab}`);
    await expect(page).toHaveURL(new RegExp(`/terminal/#${tab}$`));
    await expect(page.locator(`[data-tab="${tab}"]`)).toHaveAttribute("aria-selected", "true");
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
  ["/#terminal", /\/#contact$/],
  ["/#link-lama", /\/lab\/link-lama\/$/],
]) {
  test(`the old address ${old} still leads somewhere`, async ({ page }) => {
    await page.goto(old);
    await expect(page).toHaveURL(now);
  });
}

for (const [width, height] of [
  [1280, 720],
  [1024, 600],
  [844, 390],
]) {
  test(`film captions fit a ${width}x${height} screen`, async ({ page, isMobile }) => {
    test.skip(isMobile);
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    const strip = page.locator(".films");
    if (height >= 576)
      await page.evaluate(() => scrollTo({ top: document.querySelector(".reel").offsetTop, behavior: "instant" }));
    else await strip.evaluate((el) => scrollBy({ top: el.getBoundingClientRect().bottom - innerHeight, behavior: "instant" }));
    await page.waitForTimeout(300);
    const lowest = await page.locator(".films li").evaluateAll((films) => Math.max(...films.map((li) => li.getBoundingClientRect().bottom)));
    expect(lowest).toBeLessThanOrEqual(height + 1);
  });
}

test("clicking Books marks Books", async ({ page }) => {
  await page.goto("/");
  await stageTo(page, 1.02);
  await page.locator(".bar").getByRole("link", { name: "Books" }).click();
  await expect(page.locator(".bar [aria-current]")).toHaveText("Books", { timeout: 10_000 });
});

test("the story stays in the accessibility tree while it plays", async ({ page }) => {
  await page.goto("/");
  await stageTo(page, 1.02);
  await expect(page.getByRole("heading", { level: 1, name: NAME })).toHaveCount(1);
  expect(await page.locator("main").ariaSnapshot()).toContain("I knew nothing about partitions.");
});
