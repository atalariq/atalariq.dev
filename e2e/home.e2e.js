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

  test("hides what only works with JavaScript", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".install form")).toBeHidden();
    await expect(page.locator(".shell")).toBeHidden();
  });
});

const PARTS = ["terminal", "tools", "old links", "unallocated"];
const install = (page) =>
  page.getByRole("button", { name: "Install now" }).click();

for (const [answer, title] of [
  [/Install Linux next to Windows/, "Windows is gone anyway."],
  [/Erase the disk and install Linux/, "Windows is gone."],
]) {
  test(`${answer.source}: Windows is lost, then Try again resets`, async ({
    page,
  }) => {
    await page.goto("/");
    const question = page.locator("#question");
    await page.getByRole("radio", { name: answer }).check();
    await install(page);
    await expect(question).toHaveText(title, { timeout: 10_000 });
    await expect(question).toBeFocused();
    await expect(page.locator(".windows")).toBeHidden();
    await expect(page.locator(".disk .part")).toHaveText(PARTS);

    await page.getByRole("button", { name: "Try again" }).click();
    await expect(question).toHaveText("What do you want to do with this disk?");
    await expect(page.locator(".windows")).toBeVisible();
    await expect(page.locator(".disk .part")).toHaveCount(0);
    await expect(page.getByRole("radio", { name: answer })).toBeEnabled();
  });
}

test("the disk is on screen while it is erased, even on a short phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  await install(page);
  await expect(page.locator(".disk")).toBeInViewport({ ratio: 1 });
  await expect(page.locator(".windows")).toBeVisible();
});

test("reduced motion skips straight to the result", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await install(page);
  await expect(page.locator("#question")).toHaveText("Windows is gone anyway.", {
    timeout: 500,
  });
});

test("the map marks the chapter on screen and leaves the last part empty", async ({
  page,
}) => {
  await page.goto("/");
  const map = page.locator(".map");
  await expect(map.locator(".part")).toHaveText(PARTS);
  for (const name of PARTS) {
    await map.getByRole("link", { name }).click();
    await expect(map.locator("[aria-current]")).toHaveText(name);
  }
  await expect(map.locator("[data-written]")).toHaveText(PARTS.slice(0, -1));
});

test("the prompt answers typed and suggested commands", async ({ page }) => {
  await page.goto("/");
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
  await type("clear");
  await expect(log).toBeEmpty();
  await page.getByRole("button", { name: "ls", exact: true }).click();
  await expect(log).toContainText("agents.fn");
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
