import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { FORTUNES } from "../src/terminal/shell";

test("every fortune is a line from the essay it names", () => {
  for (const [line, file] of FORTUNES) {
    const text = readFileSync(`src/writing/${file}.md`, "utf8").replace(/[*_]/g, "").replace(/\s+/g, " ");
    expect(text.includes(line) ? line : `${file}: not in the essay`).toBe(line);
  }
});
