// A bash that runs in the browser (just-bash), with a home directory and a few
// commands of its own. Returns text with ANSI colours; knows nothing about the DOM.
import { Bash, type CustomCommand, defineCommand } from "just-bash/browser";
import { quote, unquote } from "./line";

export const HOME = "/home/guest";
const HOST = "atalariq.dev";
const ok = (stdout: string) => ({ stdout, stderr: "", exitCode: 0 });
const fail = (stderr: string, exitCode = 1) => ({ stdout: "", stderr, exitCode });
const blue = (text: string) => `\x1b[34;1m${text}\x1b[0m`;
const green = (text: string) => `\x1b[32m${text}\x1b[0m`;
const orange = (text: string) => `\x1b[33m${text}\x1b[0m`;
const dim = (text: string) => `\x1b[90m${text}\x1b[0m`;
/** Commit messages and titles come from elsewhere: none may control the terminal. */
// eslint-disable-next-line no-control-regex
const plain = (text: string) => text.replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, "");

export interface Host {
  open(url: string): void;
  theme(mode?: string): string | null;
  /** Something for the whole page. Says whether it happened. */
  effect?(name: string): boolean;
}

const HELP: [string, string][] = [
  ["ls, cd, tree, cat", "look around"],
  ["vim about.md", "read or edit a file. Changes last until you reload"],
  ["grep -ri linux .", "search. Pipes, loops and variables work too"],
  ["open works/wana.md", "open the link in a file"],
  ["git log", "my latest commits"],
  ["neofetch", "about this machine"],
  ["theme dark", "system, light or dark"],
  ["cv", "my CV as a PDF"],
];

export class Shell {
  #bash: Bash;
  #env: Record<string, string>;
  names: string[] = [];
  cwd = HOME;

  constructor(
    files: Record<string, string>,
    readonly host: Host,
  ) {
    this.#env = { HOME, USER: "guest", HOSTNAME: HOST, SHELL: "/bin/bash", TERM: "xterm-256color", EDITOR: "vim", TZ: "Asia/Jakarta" };
    const own = this.#commands();
    this.#bash = new Bash({
      cwd: HOME,
      env: this.#env,
      files: {
        ...Object.fromEntries(Object.entries(files).map(([path, text]) => [`${HOME}/${path}`, plain(text)])),
        "/tmp/.keep": "",
        "/etc/os-release": 'NAME=NixOS\nPRETTY_NAME="NixOS, in a browser"\n',
      },
      customCommands: own,
    });
  }

  async start() {
    const { stdout } = await this.#bash.exec("ls /bin /usr/bin 2>/dev/null");
    const builtins = ["cd", "export", "history", "clear", "vim", "less", "exit"];
    this.names = [...new Set([...stdout.split(/\s+/).filter((name) => /^[\w-]+$/.test(name)), ...builtins])].sort();
  }

  #commands(): CustomCommand[] {
    const { host } = this;
    return [
      defineCommand("whoami", async () => ok("guest\n")),
      defineCommand("hostname", async () => ok(`${HOST}\n`)),
      defineCommand("uname", async (args) => ok(args.includes("-a") ? `Linux ${HOST} in-your-browser x86_64 GNU/Linux\n` : "Linux\n")),
      defineCommand("open", async (args, { fs, cwd }) => {
        if (!args[0]) return fail("open: which file or address?\n", 2);
        let url = args[0];
        if (!/^(https?:|mailto:)/.test(url)) {
          const path = fs.resolvePath(cwd, url);
          if (!(await fs.exists(path)) || (await fs.stat(path)).isDirectory) return fail(`open: ${url}: No such file\n`);
          url = (await fs.readFile(path)).match(/(https?:|mailto:)[^\s)]+/)?.[0] ?? "";
          if (!url) return fail(`open: ${args[0]}: there is no link in this file\n`);
        }
        host.open(url);
        return ok(`Opening ${url}\n`);
      }),
      defineCommand("cv", async () => {
        const url = "https://github.com/atalariq/atalariq/blob/main/cv/main.pdf";
        host.open(url);
        return ok(`Opening ${url}\n`);
      }),
      defineCommand("theme", async (args) => {
        const mode = host.theme(args[0]);
        return mode ? ok(`Theme: ${mode}\n`) : fail("usage: theme system|light|dark\n", 2);
      }),
      defineCommand("git", async (args, { fs }) => {
        if (args[0] !== "log") return fail("git: only `git log` works here. The rest is on https://github.com/atalariq\n");
        const commits = (await fs.readFile(`${HOME}/.commits`)).trim().split("\n");
        return ok(
          commits
            .map((commit) => commit.split("\t"))
            .map(([sha, date, repo, message]) => `${orange(sha)} ${dim(date)} ${green(repo)} ${message}\n`)
            .join(""),
        );
      }),
      ...eggs(host),
      defineCommand("neofetch", async () => ok(neofetch())),
      defineCommand("fastfetch", async () => ok(neofetch())),
      defineCommand("sudo", async () => fail("guest is not in the sudoers file. This incident will be reported.\n")),
      defineCommand("man", async (args, ctx) => {
        if (!args[0]) return fail("What manual page do you want?\n");
        const result = await ctx.exec!(`${args[0].replace(/[^\w-]/g, "")} --help`, { cwd: ctx.cwd });
        return result.exitCode === 127 ? fail(`No manual entry for ${args[0]}\n`, 16) : result;
      }),
    ];
  }

  async run(line: string, cols: number, signal?: AbortSignal) {
    // The most famous mistake on this disk.
    if (/^\s*(sudo\s+)?rm\s+(-\w+\s+)+\/\*?\s*$/.test(line)) {
      this.host.effect?.("wipe");
      return { out: "Already did that once, to Windows.\n", code: 1 };
    }
    if (line.trim() === "help") return { out: help(cols), code: 0 }; // bash has its own, longer one
    const list = await this.#list(line, cols);
    if (list !== null) return { out: list, code: 0 };
    const result = await this.#bash.exec(line, { env: this.#env, cwd: this.cwd, replaceEnv: true, signal });
    this.#env = { ...result.env };
    if (result.env.PWD) this.cwd = result.env.PWD;
    const error = result.stderr.replace(/^bash: line \d+: /gm, "bash: ");
    return { out: result.stdout + (error && `\x1b[31m${error}\x1b[0m`), code: result.exitCode };
  }

  /** `ls` on its own prints colours and columns, as it does on a real terminal. */
  async #list(line: string, cols: number) {
    const match = line.trim().match(/^ls((?:\s+-[aA1]+)*)(?:\s+([\w./~-]+))?$/);
    if (!match) return null;
    const [, flags, target = "."] = match;
    const { fs } = this.#bash;
    const path = this.path(target);
    if (!(await fs.exists(path)) || !(await fs.stat(path)).isDirectory) return null;
    const names = (await fs.readdir(path)).filter((name) => /a/i.test(flags) || !name.startsWith(".")).sort();
    const isDir = await Promise.all(names.map(async (name) => (await fs.stat(`${path === "/" ? "" : path}/${name}`)).isDirectory));
    const wide = Math.max(0, ...names.map((name) => name.length)) + 3;
    const across = flags.includes("1") ? 1 : Math.max(1, Math.floor(cols / wide));
    const down = Math.ceil(names.length / across);
    const show = (i: number) => (isDir[i] ? blue(names[i]) : names[i]) + " ".repeat(i + down < names.length ? wide - names[i].length : 0);
    return Array.from({ length: down }, (_, row) =>
      names.map((_, i) => i).filter((i) => i % down === row).map(show).join("") + "\n").join("");
  }

  path(target: string) {
    return this.#bash.fs.resolvePath(this.cwd, target.replace(/^~(?=\/|$)/, HOME));
  }
  async read(target: string) {
    const path = this.path(target);
    if (!(await this.#bash.fs.exists(path))) return null;
    if ((await this.#bash.fs.stat(path)).isDirectory) throw new Error("Is a directory");
    return this.#bash.fs.readFile(path);
  }
  write(target: string, text: string) {
    return this.#bash.fs.writeFile(this.path(target), text);
  }

  async complete(word: string, first: boolean) {
    word = unquote(word);
    if (first && !word.includes("/")) return this.names.filter((name) => name.startsWith(word)).map((name) => `${name} `);
    const dir = word.slice(0, word.lastIndexOf("/") + 1);
    const base = word.slice(dir.length);
    const { fs } = this.#bash;
    const path = this.path(dir || ".");
    if (!(await fs.exists(path)) || !(await fs.stat(path)).isDirectory) return [];
    const names = (await fs.readdir(path)).filter((name) => name.startsWith(base) && (base.startsWith(".") || !name.startsWith(".")));
    return Promise.all(
      names.sort().map(async (name) => `${quote(dir + name)}${(await fs.stat(`${path === "/" ? "" : path}/${name}`)).isDirectory ? "/" : " "}`),
    );
  }

  get prompt() {
    const place = this.cwd === HOME || this.cwd.startsWith(`${HOME}/`) ? `~${this.cwd.slice(HOME.length)}` : this.cwd;
    return { text: `${green("guest")}${dim("@")}${green(HOST)} ${blue(place)} `, width: `guest@${HOST} ${place} `.length };
  }
}

/** Lines from my own essays. */
export const FORTUNES = [
  ["Menulislah untuk diri sendiri.", "menulis-itu-susah"],
  ["Menulis itu susah karena aku menganggapnya susah.", "menulis-itu-susah"],
  ["Aku memilih untuk abadi dengan menulis.", "kenapa-menulis"],
  ["Tulisan itu mengabadikan buah pemikiran dan curahan perasaan.", "kenapa-menulis"],
  ["Buku merupakan investasi terbaik yang banyak menyelamatkan waktu mereka.", "kenapa-kamu-harus-membaca-buku"],
  ["Jangan dulu menambahkan beban kerja ke otak!", "information-overload"],
];

/** Commands that `help` keeps quiet about. `ls -a` has a hint. */
function eggs(host: Host): CustomCommand[] {
  const say = (name: string, text: string) => defineCommand(name, async () => ok(text));
  return [
    defineCommand("fortune", async () => {
      const [line, file] = FORTUNES[Math.floor(Math.random() * FORTUNES.length)];
      return ok(`${line}\n${dim(`  writing/${file}.md`)}\n`);
    }),
    defineCommand("cmatrix", async () => (host.effect?.("rain") ? ok("Wake up.\n") : ok("You asked for less motion, so imagine it.\n"))),
    defineCommand("spice", async () => {
      host.effect?.("spice");
      return ok("The spice must flow. Again to stop.\n");
    }),
    say("btw", "I use NixOS, btw.\n"),
    say("emacs", "A fine operating system. This one runs Vim.\n"),
    say("windows", "Gone since Covid. See `rm -rf /`.\n"),
    say("mint", "Where it started: Linux Mint, next to a Windows that didn't make it.\n"),
    say("rustc", `\x1b[31;1merror[E0382]\x1b[0m: use of moved value: \`weekend\`\n  ${dim("= help: still learning, see works/themr-studio.md")}\n`),
    say("moon", prism()),
    say("prism", prism()),
  ];
}
/** A record that is on repeat: hobby/artists.txt. */
function prism() {
  const ray = [1, 3, 2, 6, 4].map((n) => `\x1b[3${n}m`);
  const rows = ["        /\\", "       /  \\", "      /    \\", "     /      \\", "    /________\\"];
  return `\n${rows.map((row, i) => `  ${i === 3 ? "────" + row.slice(4) : row}${" ".repeat(Math.max(0, 15 - row.length))}${ray[i]}${"━".repeat(6 + i * 2)}\x1b[0m`).join("\n")}\n\n`;
}

function help(cols: number) {
  // On a phone each explanation goes under its command.
  const gap = cols < 70 ? "\n    " : "";
  const rows = HELP.map(([name, what]) => `  ${orange(gap ? name : name.padEnd(20))}${gap}${what}`);
  return `This is a real bash, running in your browser.\n\n${rows.join("\n")}\n\n${dim("Tab completes, Up searches the history, Ctrl+C stops.")}\n`;
}

function neofetch() {
  const name = ["▄▀█ ▀█▀ ▄▀█ █░░ ▄▀█ █▀█ █ █▀█", "█▀█ ░█░ █▀█ █▄▄ █▀█ █▀▄ █ ▀▀█"];
  const facts: [string, string][] = [
    ["OS", "NixOS, in a browser"],
    ["Shell", "bash"],
    ["Editor", "Neovim"],
    ["Theme", "Wana"],
    ["Learning", "Rust"],
    ["Uptime", "more than five years on Linux"],
  ];
  const colours = [1, 3, 2, 6, 4, 5].map((n) => `\x1b[4${n}m   `).join("") + "\x1b[0m";
  return `\n${name.map((row) => `  ${orange(row)}`).join("\n")}\n\n${facts.map(([key, value]) => `  ${green(key.padEnd(10))}${value}`).join("\n")}\n\n  ${colours}\n\n`;
}
