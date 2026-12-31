import { expect, test } from "bun:test";
import { decideSyncAction, hashContent, parseMarkdownFile, serializeMarkdownFile } from "../scripts/sync.mjs";

test("3-way sync decision handles push, pull, noop, and fail-safe conflicts", () => {
  const a = hashContent("version A");
  const b = hashContent("version B");
  const c = hashContent("version C");

  expect(decideSyncAction({ base: a, local: a, remote: a })).toBe("noop");
  expect(decideSyncAction({ base: undefined, local: a, remote: undefined })).toBe("push");
  expect(decideSyncAction({ base: undefined, local: undefined, remote: a })).toBe("pull");
  expect(decideSyncAction({ base: a, local: b, remote: a })).toBe("push");
  expect(decideSyncAction({ base: a, local: a, remote: b })).toBe("pull");

  // Both sides changed differently -> halt with conflict unless explicit preference is given.
  expect(decideSyncAction({ base: a, local: b, remote: c })).toBe("conflict");
  expect(decideSyncAction({ base: a, local: b, remote: c, prefer: "local" })).toBe("push");
  expect(decideSyncAction({ base: a, local: b, remote: c, prefer: "remote" })).toBe("pull");
});

test("Markdown frontmatter round-trips cleanly", () => {
  const raw = serializeMarkdownFile(
    { title: "Test Post", summary: "Short line", date: "2026-12-31", kind: "note", lang: "en" },
    "## Heading\n\nBody paragraph.",
  );
  const parsed = parseMarkdownFile(raw);
  expect(parsed.data.title).toBe("Test Post");
  expect(parsed.data.kind).toBe("note");
  expect(parsed.body).toContain("## Heading");
});
