// Builds the whole site from an invented vault, with the notes that could go
// wrong: nothing private may come out, and everything published must.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { walk } from "../src/lib/published.mjs";

const repo = join(import.meta.dir, "..");
const site = mkdtempSync(join(tmpdir(), "site-"));
const note = (path, text) => {
  const file = join(site, "src/content", path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
};
const front = (title, more = "") =>
  `---\ntitle: ${title}\ndate: 2026-01-02\nsummary: s\ndescription: d\ntopic: t\npublish: true\n${more}---\n`;
const build = () => Bun.spawnSync(["bun", "run", "build"], { cwd: site, stdout: "pipe", stderr: "pipe" });
const read = (path) => readFileSync(join(site, "dist", path), "utf8");
// The smallest PNG, with a different end so that no two files are equal.
const png = (end) =>
  Buffer.concat([
    Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"),
    Buffer.from(end),
  ]);

beforeAll(() => {
  for (const path of ["src", "public", "scripts", "astro.config.mjs", "package.json"])
    cpSync(join(repo, path), join(site, path), { recursive: true, filter: (file) => !file.startsWith(join(repo, "src/content/")) });
  symlinkSync(join(repo, "node_modules"), join(site, "node_modules"));
  note("log/2026-W01.md", `${front("Week one")}Short.\n`);
  note(
    "notes/guides/start.md",
    `${front("Start", "lang: en\n")}## Text\n\n[Next](./Other%20one.md#more) and [Hidden words](../secret-plan.md) and [Web](https://example.com/a.md)\n\n![shown](../img/public-picture.png)\n`,
  );
  note("notes/guides/Other one.md", `${front("Other", 'slug: own-name\n')}Text.\n`);
  note("notes/refs/book.md", `${front("Reference")}Never.\n`);
  note("notes/secret-plan.md", "---\ntitle: Secret\npublish: false\n---\n![x](./img/private-picture.png)\n");
  // Not published: the flag is only an example inside the text.
  note("notes/fake.md", "---\n---\n```yaml\npublish: true\n---\n```\n![x](./img/fake-picture.png)\n");
  for (const name of ["public", "private", "fake"]) note(`notes/img/${name}-picture.png`, png(name));
});
afterAll(() => rmSync(site, { recursive: true, force: true }));

test("only what is published comes out", () => {
  const { success, stderr } = build();
  expect(stderr.toString() + success).toEndWith("true");
  const files = walk(join(site, "dist")).join("\n");
  expect(files).toContain("public-picture");
  expect(files).not.toMatch(/private-picture|fake-picture|secret|notes\/fake|refs/);

  const start = read("notes/guides/start/index.html");
  expect(start).toContain('<html lang="en">');
  expect(start).toContain('href="/notes/own-name/#more"');
  expect(start).toContain('href="https://example.com/a.md"');
  expect(start).toContain("<span>Hidden words</span>");
  expect(start).not.toContain("secret-plan");
  expect(existsSync(join(site, "dist/notes/own-name/index.html"))).toBe(true);
  expect(read("sitemap.xml")).toContain("/notes/own-name/</loc>");
}, 120_000);

test("a withdrawn note disappears, even when it was the last one", () => {
  note("log/2026-W01.md", front("Week one").replace("publish: true", "publish: false") + "Short.\n");
  expect(build().success).toBe(true);
  expect(existsSync(join(site, "dist/log"))).toBe(false);
  for (const file of ["rss.xml", "sitemap.xml", "writing/index.html", "index.html", "terminal/files.json"])
    expect(read(file), file).not.toMatch(/Week one|2026-w01/i);
}, 120_000);

test("the build stops when a published note would be lost", () => {
  note("notes/same.md", `${front("One")}One.\n`);
  note("notes/same/index.md", `${front("Two")}Two.\n`);
  const { success, stderr } = build();
  expect(success).toBe(false);
  expect(stderr.toString()).toContain("published notes, but");
  rmSync(join(site, "src/content/notes/same.md"));
  note("notes/odd.md", `${front("Odd", 'slug: "r&d#2"\n')}Odd.\n`);
  expect(build().stderr.toString()).toContain('a "slug" may hold only');
}, 120_000);
