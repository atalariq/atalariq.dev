import { expect, test } from "bun:test";
import { readFileSync, readdirSync } from "node:fs";

test("addresses that were public before still lead to a page", () => {
  const rules = readFileSync("public/_redirects", "utf8").split("\n").filter((line) => line.startsWith("/")).map((line) => line.split(/\s+/));
  const files = (folder: string) => readdirSync(`src/${folder}`).filter((file) => file.endsWith(".md")).map((file) => `/${folder}/${file.slice(0, -3)}/`);
  const real = new Set([...files("works"), ...files("writing")]);
  const lead = (path: string) => {
    for (const [from, to] of rules) {
      if (from === path) return to;
      if (from.endsWith("*") && path.startsWith(from.slice(0, -1))) return to.replace(":splat", path.slice(from.length - 1));
    }
  };
  for (const old of ["/work/wana/", "/work/agents-fn/", "/work/themr-studio/", "/log/2026-w24/", "/notes/frontend-tools-map/"])
    expect(real).toContain(lead(old)!);
  expect(lead("/work/journey/")).toBe("/#works");
});
