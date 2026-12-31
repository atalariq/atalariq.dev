import { beforeEach, describe, expect, test } from "bun:test";
import { HOME, Shell } from "../src/terminal/shell";

let shell: Shell;
let opened: string[];
const run = async (line: string) => {
  const { out, code } = await shell.run(line, 80);
  // eslint-disable-next-line no-control-regex
  return { out: out.replace(/\x1b\[[\d;]*m/g, ""), code };
};

beforeEach(async () => {
  opened = [];
  shell = new Shell(
    { "about.md": "# Hi\nlinux\n", "works/wana.md": "# wana\n\nhttps://example.com/wana\n", ".commits": "abc1234\t2026-12-30\twana\tfix: x\n" },
    { open: (url) => opened.push(url), theme: (mode) => (mode === "dark" ? "dark" : null) },
  );
  await shell.start();
});

test("a commit message cannot control the terminal", async () => {
  const evil = new Shell({ ".commits": "abc1234\t2026-12-30\twana\t\x1b[2Jgone\x07\n" }, { open() {}, theme: () => null });
  const { out } = await evil.run("git log", 80);
  expect(out).not.toContain("\x1b[2J");
  expect(out).not.toContain("\x07");
});

describe("the shell", () => {
  test("keeps the folder and the variables between commands", async () => {
    await run("cd works; X=5");
    expect(shell.cwd).toBe(`${HOME}/works`);
    expect((await run("echo $X; pwd")).out).toBe(`5\n${HOME}/works\n`);
    await run("cd");
    expect(shell.cwd).toBe(HOME);
  });

  test("pipes, loops and exit codes are bash's own", async () => {
    expect((await run("grep -rl linux . | wc -l")).out.trim()).toBe("1");
    expect((await run("for i in a b; do echo $i; done")).out).toBe("a\nb\n");
    expect(await run("nope")).toEqual({ out: "bash: nope: command not found\n", code: 127 });
  });

  test("ls hides dotfiles, and passes harder questions on to bash", async () => {
    expect((await run("ls")).out.trim().split(/\s+/)).toEqual(["about.md", "works"]);
    expect((await run("ls -a")).out).toContain(".commits");
    expect((await run("ls -l")).out).toMatch(/^total|^[-d]rw/);
    expect((await run("ls nowhere")).code).not.toBe(0);
    expect((await run("ls | wc -l")).out.trim()).toBe("2");
  });

  test("open follows the link in a file", async () => {
    await run("open works/wana.md");
    await run("open https://example.com/");
    expect(opened).toEqual(["https://example.com/wana", "https://example.com/"]);
    expect((await run("open about.md")).code).toBe(1);
    expect((await run("open works")).code).toBe(1);
  });

  test("a script address is not a link", async () => {
    await run("open javascript:alert(1)");
    expect(opened).toEqual([]);
  });

  test("its own commands", async () => {
    expect((await run("help")).out).toContain("vim about.md");
    expect((await run("git log")).out).toBe("abc1234 2026-12-30 wana fix: x\n");
    expect((await run("theme dark")).out).toBe("Theme: dark\n");
    expect((await run("theme blue")).code).toBe(2);
    expect((await run("whoami")).out).toBe("guest\n");
    expect((await run("sudo ls")).out).toContain("sudoers");
  });

  test("rm works here, except on everything", async () => {
    await run("rm about.md");
    expect((await run("cat about.md")).code).toBe(1);
    expect((await run("rm -rf /")).out).toBe("Already did that once, to Windows.\n");
    expect((await run("ls works")).out).toContain("wana.md");
  });

  test("completes commands and paths", async () => {
    expect(await shell.complete("neof", true)).toEqual(["neofetch "]);
    expect(await shell.complete("wo", false)).toEqual(["works/"]);
    expect(await shell.complete("works/w", false)).toEqual(["works/wana.md "]);
    expect(await shell.complete("~/ab", false)).toEqual(["~/about.md "]);
    expect(await shell.complete("missing/x", false)).toEqual([]);
    expect(await shell.complete("about.md/", false)).toEqual([]);
    await run("touch 'demo; echo second'");
    expect(await shell.complete("dem", false)).toEqual(["demo\\;\\ echo\\ second "]);
  });

  test("reads and writes files for Vim", async () => {
    expect(await shell.read("nothing")).toBeNull();
    await shell.write("new.md", "a\n");
    expect((await run("cat new.md")).out).toBe("a\n");
    expect(shell.read("works")).rejects.toThrow("Is a directory");
  });
});
