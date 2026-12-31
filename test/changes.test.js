import { expect, test } from "bun:test";
import { changes, pages } from "../src/lib/changes.mjs";

const sitemap = (...paths) =>
  `<urlset>${paths.map((path) => `<url><loc>https://www.atalariq.dev${path}</loc></url>`).join("\n")}</urlset>`;

test("publishing names the pages that appear and disappear", () => {
  const live = pages(sitemap("/", "/log/old/"));
  const next = pages(sitemap("/", "/notes/new/"));
  expect(changes(live, next)).toEqual({ added: ["/notes/new/"], removed: ["/log/old/"] });
  expect(changes(live, live)).toEqual({ added: [], removed: [] });
});

test("an error page is not taken for an empty site", () => {
  expect(() => pages("<html>Sign in</html>")).toThrow();
  expect(() => pages("<urlset></urlset>")).toThrow();
});
