// End-to-end: the old-link scene, three fixes against three ways of arriving.
import { test, expect } from "@playwright/test";

const OLD = "atalariq.github.io/personal-picks";
const NEW = "atalariq-labs.github.io/ppw-personal-picks";
const PATHS = ["Profil", "Pesan baru di grup", "Bookmark atau chat lama"];

// Mirrors FIXES in lab/link-lama/scene.js, written out so a change there fails.
const FIXES = [
  {
    choice: /Ganti link di profil/,
    reach: ["Sampai", "404", "404"],
    title: "Baru satu jalur yang tertolong",
  },
  {
    choice: /Kirim pesan baru ke grup/,
    reach: ["404", "Sampai", "404"],
    title: "Baru pembaca pesan itu yang tertolong",
  },
  {
    choice: /Pasang petunjuk pindah di alamat lama/,
    reach: ["Sampai", "Sampai", "Sampai"],
    title: "Semua jalur sampai",
  },
];

async function expectResult(page, fix) {
  const rows = page.locator("#paths tr");
  await expect(rows).toHaveCount(PATHS.length);
  for (const [i, path] of PATHS.entries()) {
    await expect(rows.nth(i).locator("th")).toHaveText(path);
    await expect(rows.nth(i).locator("td")).toHaveText(fix.reach[i]);
  }
  await expect(page.locator(".wana-callout-title")).toHaveText(fix.title);
}

async function expectStart(page) {
  await expect(page.locator("#result")).toBeHidden();
  await expect(page.locator("#again")).toBeHidden();
  await expect(page.locator("#try")).toBeDisabled();
  await expect(page.locator("#address")).toHaveText("Browser simulasi");
  await expect(page.locator("#screen")).toHaveText("Buka tautan di chat.");
  await expect(page.locator('input[name="fix"]:checked')).toHaveCount(0);
}

test.beforeEach(async ({ page }) => {
  await page.goto("/lab/link-lama/");
});

for (const fix of FIXES) {
  test(`fix ${fix.choice.source}: result, then Ulangi resets`, async ({
    page,
  }) => {
    await expectStart(page);
    await page.getByRole("radio", { name: fix.choice }).check();
    await page.getByRole("button", { name: "Coba perbaikan ini" }).click();
    await expectResult(page, fix);
    await expect(page.locator("#address")).toHaveText(
      fix.reach[2] === "Sampai" ? NEW : OLD,
    );
    await page.getByRole("button", { name: "Ulangi" }).click();
    await expectStart(page);
  });
}

test("can be played with the keyboard alone", async ({ page }) => {
  const tabTo = async (target) => {
    for (let i = 0; i < 20; i++) {
      if (await target.evaluate((el) => el === document.activeElement)) return;
      await page.keyboard.press("Tab");
    }
    await expect(target).toBeFocused();
  };
  const radios = page.getByRole("radio");

  await tabTo(page.locator("#open"));
  await page.keyboard.press("Enter");
  await expect(page.locator("#screen")).toContainText("404");

  for (const [i, fix] of FIXES.entries()) {
    // First round tabs into the group; after Ulangi the first radio has focus.
    if (i === 0) await tabTo(radios.first());
    await expect(radios.first()).toBeFocused();
    await page.keyboard.press("Space");
    for (let step = 0; step < i; step++) {
      await page.keyboard.press("ArrowDown");
    }
    await expect(radios.nth(i)).toBeChecked();
    await tabTo(page.locator("#try"));
    await page.keyboard.press("Enter");
    await expect(page.locator("#result-title")).toBeFocused();
    await expectResult(page, fix);

    if (i === FIXES.length - 1) {
      await tabTo(page.locator("#more"));
      await page.keyboard.press("Enter");
      await expect(page.locator("#dialog")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.locator("#dialog")).toBeHidden();
    }

    // Ulangi sits before the result, so walk backwards to it.
    const again = page.locator("#again");
    for (let n = 0; n < 20; n++) {
      if (await again.evaluate((el) => el === document.activeElement)) break;
      await page.keyboard.press("Shift+Tab");
    }
    await expect(again).toBeFocused();
    await page.keyboard.press("Enter");
    await expectStart(page);
  }
});

test("the theme choice is stored under the terminal's key", async ({ page }) => {
  await page.locator("#theme").click();
  const chosen = await page.locator("html").getAttribute("data-theme");
  expect(await page.evaluate(() => localStorage.getItem("theme"))).toBe(chosen);
  await page.goto("/terminal/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", chosen);
});
