import { describe, expect, test } from "bun:test";
import { type Outcome, Vim } from "../src/terminal/vim";

const press = (vim: Vim, ...keys: string[]) => {
  let last: Outcome = { type: "stay" };
  for (const key of keys) last = vim.press(key);
  return last;
};
const type = (vim: Vim, text: string) => press(vim, ...text);

describe("vim", () => {
  test("inserts, and :wq saves", () => {
    const vim = new Vim("a", "one\ntwo\n");
    type(vim, "ohi");
    press(vim, "\x1b");
    expect(vim.lines).toEqual(["one", "hi", "two"]);
    type(vim, ":wq");
    expect(press(vim, "\r")).toEqual({ type: "save", text: "one\nhi\ntwo\n", quit: true });
  });

  test(":q refuses to lose changes, :q! doesn't", () => {
    const vim = new Vim("a", "one\n");
    type(vim, "x:q");
    expect(press(vim, "\r").type).toBe("stay");
    expect(vim.message).toStartWith("E37");
    type(vim, ":q!");
    expect(press(vim, "\r").type).toBe("quit");
  });

  test("moves, deletes, copies and undoes", () => {
    const vim = new Vim("a", "one two\nthree\n");
    type(vim, "wdw");
    expect(vim.lines[0]).toBe("one ");
    type(vim, "u");
    expect(vim.lines[0]).toBe("one two");
    type(vim, "yyGp");
    expect(vim.lines).toEqual(["one two", "three", "one two"]);
    type(vim, "ggdddddddd");
    expect(vim.lines).toEqual([""]);
  });

  test("the cursor never leaves the text", () => {
    const vim = new Vim("a", "ab\n\n");
    type(vim, "kkhh$llljjjj");
    expect([vim.row, vim.col]).toEqual([1, 0]);
    type(vim, "xD");
    expect(vim.lines).toEqual(["ab", ""]);
  });

  test("searches", () => {
    const vim = new Vim("a", "one\ntwo\nThree\n");
    type(vim, "/three");
    press(vim, "\r");
    expect(vim.row).toBe(2);
    type(vim, "/nope");
    press(vim, "\r");
    expect(vim.message).toContain("Pattern not found");
  });

  test("n and N stop at every match, also on one line", () => {
    const vim = new Vim("a", "a fox, a fox\nnone\nfox\n");
    const at = () => [vim.row, vim.col];
    type(vim, "/fox");
    press(vim, "\r");
    expect(at()).toEqual([0, 2]);
    const went = (key: string) => (press(vim, key), at());
    expect([went("n"), went("n"), went("n")]).toEqual([[0, 9], [2, 0], [0, 2]]);
    expect([went("N"), went("N"), went("N")]).toEqual([[2, 0], [0, 9], [0, 2]]);
  });

  test("less is Vim that only reads", () => {
    const vim = new Vim("a", "one\n", true);
    type(vim, "xoiA");
    expect(vim.lines).toEqual(["one"]);
    expect(type(vim, "ZZ").type).toBe("quit");
    expect(type(vim, "q").type).toBe("quit");
  });

  test("fits any screen", () => {
    const vim = new Vim("a-very-long-name.md", "x".repeat(300) + "\n");
    type(vim, "$");
    // eslint-disable-next-line no-control-regex
    const rows = vim.draw(30, 10).replace(/\x1b\[[?\d;]* ?[a-zA-Z]/g, "").split("\r\n");
    expect(rows).toHaveLength(10);
    for (const row of rows) expect(row.length).toBeLessThanOrEqual(30);
  });
});
