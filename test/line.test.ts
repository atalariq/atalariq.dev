import { describe, expect, test } from "bun:test";
import { cells, common, Line, quote, unquote, wordAt, wrap } from "../src/terminal/line";

const type = (line: Line, ...keys: string[]) => keys.flatMap((key) => [...line.feed(key)]);
const UP = "\x1b[A";
const DOWN = "\x1b[B";
const LEFT = "\x1b[D";

describe("the input line", () => {
  test("types, moves and deletes", () => {
    const line = new Line();
    type(line, "echo", LEFT, LEFT, "XY", "\x7f");
    expect([line.text, line.at]).toEqual(["ecXho", 3]);
    type(line, "\x01", "\x1b[3~", "\x05", "!");
    expect(line.text).toBe("cXho!");
  });

  test("cuts words and pastes them back", () => {
    const line = new Line();
    type(line, "cat about.md", "\x17");
    expect(line.text).toBe("cat ");
    type(line, "\x15", "\x19");
    expect(line.text).toBe("cat ");
    type(line, "a b", "\x1bb", "\x1bb", "\x0b");
    expect(line.text).toBe("cat ");
  });

  test("submits, and each line of a paste is a command", () => {
    const line = new Line();
    expect(type(line, "ls\rpwd\r").filter((key) => key.type === "submit")).toEqual([
      { type: "submit", line: "ls" },
      { type: "submit", line: "pwd" },
    ]);
    expect(line.history).toEqual(["ls", "pwd"]);
  });

  test("up finds commands that start the same way, down comes back", () => {
    const line = new Line();
    type(line, "cat a\r", "ls\r", "cat b\r", "cat b\r");
    type(line, "ca", UP);
    expect(line.text).toBe("cat b");
    type(line, UP, UP, UP);
    expect(line.text).toBe("cat a");
    type(line, DOWN, DOWN);
    expect(line.text).toBe("ca");
    type(line, DOWN);
    expect(line.text).toBe("ca");
  });

  test("suggests from the history, and right accepts", () => {
    const line = new Line();
    type(line, "git log\r", "gi");
    expect(line.suggestion).toBe("t log");
    type(line, "\x1b[C");
    expect(line.text).toBe("git log");
    expect(line.suggestion).toBe("");
  });

  test("ignores escape sequences it doesn't know", () => {
    const line = new Line();
    type(line, "a", "\x1b[15~", "\x1b[200~", "b");
    expect(line.text).toBe("ab");
  });

  test("Ctrl+D leaves only an empty line", () => {
    const line = new Line();
    expect(type(line, "\x04")).toEqual([{ type: "leave" }]);
    expect(type(line, "a", "\x04").at(-1)).toEqual({ type: "change" });
  });
});

test("an emoji is one character", () => {
  const line = new Line();
  type(line, "a😀b", LEFT, "\x7f");
  expect(line.text).toBe("ab");
  type(line, "😀", LEFT, "\x1b[3~");
  expect(line.text).toBe("ab");
});

test("counts screen cells", () => expect(cells("a漢b")).toBe(4));

describe("completion", () => {
  test("a name with spaces is one word", () => {
    const line = new Line();
    line.set("cat my\\ no");
    expect(wordAt(line).word).toBe("my\\ no");
    expect(quote("a b;c")).toBe("a\\ b\\;c");
    expect(unquote("a\\ b\\;c")).toBe("a b;c");
  });

  test("knows where a command goes", () => {
    const line = new Line();
    line.set("cat ab");
    expect(wordAt(line)).toEqual({ word: "ab", first: false });
    line.set("cat a | so");
    expect(wordAt(line)).toEqual({ word: "so", first: true });
    line.set("");
    expect(wordAt(line)).toEqual({ word: "", first: true });
  });
  test("finds the shared start", () => {
    expect(common(["films.tsv", "files"])).toBe("fil");
    expect(common([])).toBe("");
  });
});

test("long lines break between words, and colours take no room", () => {
  expect(wrap("one two three", 7)).toBe("one two\nthree");
  expect(wrap("\x1b[32mone\x1b[0m two three", 7)).toBe("\x1b[32mone\x1b[0m two\nthree");
  expect(wrap("- one two", 6)).toBe("- one\n  two");
  expect(wrap("abcdefghij", 4)).toBe("abcdefghij");
  expect(wrap(" 892  Pink Floyd\n1043  Rumahsakit\n", 40)).toBe(" 892  Pink Floyd\n1043  Rumahsakit\n");
});
