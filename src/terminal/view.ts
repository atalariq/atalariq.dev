// Puts the shell on the screen with xterm.js. Loaded only when a terminal is
// about to be seen: see components/Terminal.astro.
import "@fontsource-variable/fira-code";
import "@xterm/xterm/css/xterm.css";
import { FitAddon } from "@xterm/addon-fit";
import { WebLinksAddon } from "@xterm/addon-web-links";
import { Terminal } from "@xterm/xterm";
import { effect } from "../scripts/eggs.js";
import { MODES, type Mode, mode, setTheme } from "../scripts/theme";
import { cells, common, keysOf, Line, unquote, wordAt, wrap } from "./line";
import { Shell } from "./shell";
import { Vim } from "./vim";

const FONT = '"Fira Code Variable", ui-monospace, monospace';

/** xterm takes hex colours only, and Wana is written in oklch. */
function palette(element: HTMLElement) {
  const context = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true })!;
  const style = getComputedStyle(element);
  const hex = (name: string) => {
    context.fillStyle = style.getPropertyValue(`--${name}`);
    context.fillRect(0, 0, 1, 1);
    return `#${[...context.getImageData(0, 0, 1, 1).data.slice(0, 3)].map((n) => n.toString(16).padStart(2, "0")).join("")}`;
  };
  const [black, red, green, yellow, blue, cyan, white, grey] = ["bg-dim", "error", "success", "accent", "info", "info", "text", "muted"].map(hex);
  return {
    scrollbarSliderBackground: `${hex("border")}99`, scrollbarSliderHoverBackground: hex("border"), scrollbarSliderActiveBackground: grey,
    background: hex("bg-dim"), foreground: white, cursor: hex("accent"), cursorAccent: black, selectionBackground: hex("border"),
    black, red, green, yellow, blue, magenta: hex("warning"), cyan, white,
    brightBlack: grey, brightRed: red, brightGreen: green, brightYellow: hex("warning"), brightBlue: blue, brightMagenta: hex("warning"), brightCyan: cyan, brightWhite: white,
  };
}

export async function mount(element: HTMLElement, { first = "", focus = false, leave: close }: { first?: string; focus?: boolean; leave?: () => void } = {}) {
  const [files] = await Promise.all([
    fetch("/terminal/files.json").then((response) => response.json() as Promise<Record<string, string>>),
    document.fonts.load(`16px ${FONT}`).catch(() => {}),
  ]);
  const term = new Terminal({
    fontFamily: FONT,
    fontSize: matchMedia("(max-width: 47.99rem)").matches ? 13 : 16,
    lineHeight: 1.25,
    cursorBlink: !matchMedia("(prefers-reduced-motion: reduce)").matches,
    cursorStyle: "bar",
    screenReaderMode: true,
    scrollback: 2000,
    theme: palette(element),
    convertEol: true,
    drawBoldTextInBrightColors: false,
  });
  const fit = new FitAddon();
  term.loadAddon(fit);
  term.loadAddon(new WebLinksAddon((_, url) => open(url, "_blank", "noopener")));
  element.replaceChildren();
  term.open(element);
  fit.fit();
  term.textarea?.setAttribute("aria-label", "Terminal. Shift+Tab leaves it.");
  const line = new Line();
  // Keys pressed while the shell starts are not lost.
  let send = (data: string): unknown => waiting.push(data);
  const waiting: string[] = [];
  let touched = false; // someone has used it, so the demo stops
  let clearDemo = () => {
    line.set("");
  };
  term.onData((data) => {
    if (!touched) clearDemo(); // what the demo was typing
    touched = true;
    send(data);
  });
  if (focus) term.focus();

  const shell = new Shell(files, {
    open: (url) => {
      const { origin, protocol, href, pathname, hash } = new URL(url);
      // A page of this site opens here, wherever this copy of it runs.
      if ((origin === "https://atalariq.dev" || origin === "https://www.atalariq.dev") && /^\/(journal|writing|works|terminal|lab)\//.test(pathname))
        location.href = pathname + hash;
      else if (protocol === "mailto:") location.href = href;
      else open(url, "_blank", "noopener");
    },
    effect,
    theme: (to = "") => {
      if (!MODES.includes(to as Mode)) return null;
      setTheme(to as Mode);
      return mode();
    },
  });
  await shell.start();

  let app: Vim | null = null;
  let running: AbortController | null = null;
  let code = 0;
  let above = 0; // rows between the start of the prompt and the cursor

  const write = (text: string) => new Promise<void>((done) => term.write(text, done));

  /** Draws the prompt and the line again, over what was there. */
  function draw(hints = true) {
    const { text, width } = shell.prompt;
    const sign = code ? "\x1b[31m❯\x1b[0m " : "\x1b[33m❯\x1b[0m ";
    const start = width + 2;
    const word = line.text.match(/^\s*[^\s;|&]+/)?.[0] ?? "";
    const known = shell.names.includes(word.trim()) || word.includes("/") || word.includes("=");
    const typed = `\x1b[${known ? 32 : 31}m${word}\x1b[0m${line.text.slice(word.length)}`;
    const end = start + cells(line.text);
    const hint = !hints ? "" : line.suggestion.slice(0, Math.max(0, term.cols - (end % term.cols) - 1));
    const rows = Math.floor(end / term.cols);
    const cursor = start + cells(line.text.slice(0, line.at));
    let out = `${above ? `\x1b[${above}A` : ""}\r\x1b[J${text}${sign}${typed}`;
    if (end % term.cols === 0) out += " \r"; // the cursor waits at the edge until something wraps it
    if (hint) out += `\x1b[90m${hint}\x1b[0m`;
    above = Math.floor(cursor / term.cols);
    if (rows - above) out += `\x1b[${rows - above}A`;
    out += `\r${cursor % term.cols ? `\x1b[${cursor % term.cols}C` : ""}`;
    term.write(out);
  }
  function fresh() {
    above = 0;
    draw();
  }
  clearDemo = () => {
    if (!line.text) return;
    line.set("");
    if (!app) draw();
  };

  function show(vim: Vim) {
    app = vim;
    term.write("\x1b[?1049h" + vim.draw(term.cols, term.rows));
  }
  function leave() {
    app = null;
    term.write("\x1b[?1049l\x1b[6 q\x1b[?25h");
    fresh();
  }

  async function submit(text: string) {
    line.set(text);
    draw(false);
    line.set("");
    term.write("\r\n");
    const edit = text.trim().match(/^(vim?|nvim|nano|less|more|view)(?:\s+(\S+))?$/);
    const page = text.match(/^(.*)\|\s*(less|more)\s*$/);
    try {
      if (edit) {
        const [, name, file] = edit;
        const readonly = /less|more|view/.test(name);
        const content = file ? await shell.read(file) : "";
        if (readonly && !file) throw new Error("missing file name");
        if (readonly && content === null) throw new Error(`${file}: No such file or directory`);
        return show(new Vim(file ?? "[No Name]", content, readonly));
      }
      if (text.trim() === "clear") {
        term.write("\x1b[2J\x1b[3J\x1b[H");
        code = 0;
      } else if (text.trim() === "history") {
        term.write(line.history.map((old, i) => `${String(i + 1).padStart(4)}  ${old}\n`).join(""));
        code = 0;
      } else if (/^\s*(exit|logout|:q!?)\s*$/.test(text)) {
        if (close) close();
        else term.write("There is no way out. Close the tab, or try :q in Vim.\n");
      }
      else if (text.trim()) {
        running = new AbortController();
        const result = await shell.run(page ? page[1] : text, term.cols, running.signal);
        code = result.code;
        // eslint-disable-next-line no-control-regex
        if (page) return show(new Vim("(pipe)", result.out.replace(/\x1b\[[\d;]*m/g, ""), true));
        const out = wrap(result.out, term.cols);
        await write(out && !out.endsWith("\n") && !/\n\x1b\[0m$/.test(out) ? `${out}\x1b[7m%\x1b[0m\n` : out);
      }
    } catch (error) {
      code = 1;
      term.write(`\x1b[31m${text.trim().split(/\s/)[0]}: ${(error as Error).message}\x1b[0m\n`);
    } finally {
      running = null;
    }
    if (!app) fresh();
  }

  async function complete() {
    const { word, first } = wordAt(line);
    const names = await shell.complete(word, first);
    if (!names.length) return;
    const start = common(names);
    if (start.length > word.length && start.startsWith(word)) line.insert(start.slice(word.length));
    else if (names.length > 1) {
      term.write(`\r\n${names.map((name) => unquote(name.trim()).replace(/^.*\/(?=.)/, "")).join("  ")}\r\n`);
      above = 0;
    }
    draw();
  }

  async function edit(vim: Vim, key: string) {
    const outcome = vim.press(key);
    if (outcome.type === "save") await shell.write(vim.name, outcome.text);
    if (outcome.type === "quit" || (outcome.type === "save" && outcome.quit)) leave();
    else if (!keys.length) term.write(vim.draw(term.cols, term.rows));
  }

  async function enter(part: string) {
    const key = line.press(part);
    if (key?.type === "change") draw();
    else if (key?.type === "submit") await submit(key.line);
    else if (key?.type === "complete") await complete();
    else if (key?.type === "interrupt") {
      term.write("\x1b[J^C\r\n");
      code = 130;
      fresh();
    } else if (key?.type === "clear") {
      term.write("\x1b[2J\x1b[H");
      fresh();
    } else if (key?.type === "leave" && close) {
      close();
    } else if (key?.type === "leave") {
      term.write("\r\nThere is no way out. Close the tab, or try :q in Vim.\r\n");
      fresh();
    }
  }

  // Every key goes through one queue, because a command decides who gets the
  // next key: the prompt or Vim.
  const keys: string[] = [];
  let busy = false;
  async function type(data: string) {
    if (running && data === "\x03") {
      keys.length = 0;
      running.abort();
      return;
    }
    keys.push(...keysOf(data));
    if (busy) return;
    busy = true;
    while (keys.length) {
      let key = keys.shift()!;
      if (app && key[0] !== "\x1b") {
        const [first, ...rest] = key;
        if (rest.length) keys.unshift(rest.join(""));
        key = first;
      }
      try {
        await (app ? edit(app, key) : enter(key));
      } catch (error) {
        term.write(`\r\n\x1b[31m${(error as Error).message}\x1b[0m\r\n`);
        if (!app) fresh();
      }
    }
    busy = false;
  }
  /** Runs a command as if someone had typed it. */
  async function run(command: string) {
    if (busy) return;
    if (app?.changed) {
      app.message = "Unsaved changes. Type :w to keep them, or :q! to drop them";
      term.write(app.draw(term.cols, term.rows));
      return;
    }
    if (app) leave();
    line.set("");
    await type(`${command}\r`);
  }

  /** Types commands at the speed of a person, until a person takes over. */
  async function play(commands: string[]) {
    const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
    for (const command of commands) {
      for (const letter of command) {
        if (touched) return;
        await type(letter);
        await pause(28 + 40 * Math.random());
      }
      await pause(350);
      if (touched) return;
      await type("\r");
      await pause(1500);
    }
  }

  term.attachCustomKeyEventHandler((event) => {
    // Tab completes a word. On an empty line it moves on, so a keyboard is
    // never stuck here. Keys that still wait may be about to fill that line.
    if (event.key === "Tab") return !event.shiftKey && !event.ctrlKey && !event.altKey && (!!app || !!line.text || busy);
    // Leave copying and the browser's own shortcuts alone.
    if (event.ctrlKey && event.key === "c" && term.hasSelection()) return false;
    if (event.ctrlKey && event.key === "v") return false; // the browser pastes
    return !event.metaKey && !(event.ctrlKey && event.shiftKey);
  });
  // The page keeps scrolling under the pointer until someone uses the terminal.
  term.attachCustomWheelEventHandler(() => element.contains(document.activeElement));
  term.onResize(() => {
    if (app) term.write("\x1b[2J" + app.draw(term.cols, term.rows));
  });
  new ResizeObserver(() => fit.fit()).observe(element);
  addEventListener("themechange", () => (term.options.theme = palette(element)));

  const gap = term.cols < 78 ? "\n" : " ";
  await write(`Hi. This is a real bash,${gap}running in your browser.${gap}Type \x1b[33mhelp\x1b[0m if you're lost.\n\n`);
  fresh();
  if (first) await run(first);
  send = type;
  for (const data of waiting.splice(0)) await type(data);
  element.dataset.ready = "";
  const used = <T extends unknown[]>(act: (...args: T) => unknown) => (...args: T) => {
    if (!touched) clearDemo();
    touched = true;
    return act(...args);
  };
  /** Starts a search with the cursor between the quotes. Work in progress stays as it is. */
  const search = () => {
    if (!app && !running && !line.text) return type(`grep -ri "" .${"\x1b[D".repeat(3)}`);
  };
  return { type: used(type), run: used(run), search: used(search), play, focus: () => term.focus() };
}
