import { expect, test } from "bun:test";
import { readFileSync, readdirSync } from "node:fs";

const read = (folder: string) =>
  readdirSync(folder, { recursive: true })
    .map(String)
    .filter((file) => /\.(astro|css|js|ts)$/.test(file))
    .map((file) => [`${folder}/${file}`, readFileSync(`${folder}/${file}`, "utf8")] as const);

// A section that gets a new name loses every rule that still has the old one.
test("every id in the stylesheets is on some page", () => {
  const ids = new Set(
    [...read("src/pages"), ...read("src/components"), ...read("src/layouts")].flatMap(([, text]) => [...text.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1])),
  );
  const lost = read("src/styles").flatMap(([file, css]) =>
    css
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .split("\n")
      .filter((line) => /[{,]\s*$/.test(line))
      .flatMap((line) => [...line.matchAll(/#([a-z][\w-]*)/g)].map((match) => match[1]))
      .filter((id) => !ids.has(id))
      .map((id) => `${file}: #${id}`),
  );
  expect(lost).toEqual([]);
});
