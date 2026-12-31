import { afterAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isPublished, publishedOnly } from "../src/lib/published.mjs";

const vault = mkdtempSync(join(tmpdir(), "vault-"));
afterAll(() => rmSync(vault, { recursive: true }));

describe("only notes marked publish: true are loaded", () => {
  test("needs the flag in the frontmatter", () => {
    expect(isPublished("---\ntitle: a\npublish: true\n---\n")).toBe(true);
    for (const text of ["---\npublish: false\n---\n", "---\ntitle: a\n---\npublish: true\n", "publish: true", "", "---\n---\n```yaml\npublish: true\n---\n```\n", "---\ntitle: [\npublish: true\n---\n"])
      expect(isPublished(text)).toBe(false);
  });

  test("an empty or private vault matches no note", () => {
    expect(publishedOnly(join(vault, "missing"))).toEqual(["nothing-is-published.md"]);
    writeFileSync(join(vault, "private.md"), "---\npublish: false\n---\n");
    expect(publishedOnly(vault)).toEqual(["nothing-is-published.md"]);
  });

  test("finds nested notes and escapes glob characters", () => {
    mkdirSync(join(vault, "deep"));
    writeFileSync(join(vault, "deep", "a (1).md"), "---\npublish: true\n---\n");
    expect(publishedOnly(vault)).toEqual(["deep/a \\(1\\).md"]);
  });
});
