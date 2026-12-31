import { expect, test } from "bun:test";
import { fuzzyScore } from "../src/scripts/telescope";

test("fuzzyScore matches subsequences, prefers word boundaries, and rejects non-matches", () => {
  expect(fuzzyScore("", "Anything")).toEqual({ score: 1, indices: [] });
  expect(fuzzyScore("xyz", "Rust")).toBeNull();

  const exact = fuzzyScore("wana", "wana design system");
  const scattered = fuzzyScore("wana", "working around new apps");
  expect(exact).not.toBeNull();
  expect(scattered).not.toBeNull();
  expect(exact!.score).toBeGreaterThan(scattered!.score);
  expect(exact!.indices).toEqual([0, 1, 2, 3]);
});
