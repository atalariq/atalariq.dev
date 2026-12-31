// A small Vim. It draws the whole screen on every key, and knows nothing about
// the terminal except its size.
import { before } from "./line";

type Mode = "normal" | "insert" | "command";
export type Outcome = { type: "stay" } | { type: "quit" } | { type: "save"; text: string; quit: boolean };

const STAY: Outcome = { type: "stay" };

export class Vim {
  lines: string[];
  row = 0;
  col = 0;
  mode: Mode = "normal";
  message: string;
  #top = 0;
  #command = "";
  #pending = "";
  #saved: string;
  #undo: { lines: string[]; row: number; col: number }[] = [];
  #copied = "";
  #search = "";

  constructor(
    public name: string,
    text: string | null,
    public readonly = false,
  ) {
    this.lines = (text ?? "").replace(/\n$/, "").split("\n");
    this.#saved = this.text;
    this.message = text === null ? `"${name}" [New]` : `"${name}" ${this.lines.length}L`;
    if (readonly) this.message = "Press q to go back";
  }

  get text() {
    return this.lines.join("\n") + "\n";
  }
  get changed() {
    return !this.readonly && this.text !== this.#saved;
  }
  get #line() {
    return this.lines[this.row];
  }

  press(key: string): Outcome {
    this.message = "";
    if (key === "\x03") key = "\x1b"; // Ctrl+C leaves a mode, as Esc does
    if (this.mode === "insert") this.#insert(key);
    else if (this.mode === "command") return this.#type(key);
    else return this.#normal(key);
    return STAY;
  }

  #clamp() {
    this.row = Math.max(0, Math.min(this.row, this.lines.length - 1));
    const last = this.mode === "insert" ? this.#line.length : Math.max(0, this.#line.length - 1);
    this.col = Math.max(0, Math.min(this.col, last));
  }
  #remember() {
    this.#undo.push({ lines: [...this.lines], row: this.row, col: this.col });
  }
  #write(text: string) {
    this.lines[this.row] = text;
  }

  #insert(key: string) {
    const line = this.#line;
    if (key === "\x1b") {
      this.mode = "normal";
      this.col--;
    } else if (key === "\r") {
      this.lines.splice(this.row, 1, line.slice(0, this.col), line.slice(this.col));
      this.row++;
      this.col = 0;
    } else if (key === "\x7f") {
      if (this.col) {
        const size = before(line, this.col);
        this.col -= size;
        this.#write(line.slice(0, this.col) + line.slice(this.col + size));
      }
      else if (this.row) {
        this.lines.splice(this.row--, 1);
        this.col = this.#line.length;
        this.#write(this.#line + line);
      }
    } else if (key.startsWith("\x1b")) this.#move(key);
    else if (key >= " " || key === "\t") {
      const text = key === "\t" ? "  " : key;
      this.#write(line.slice(0, this.col) + text + line.slice(this.col));
      this.col += text.length;
    }
    this.#clamp();
  }

  #move(key: string) {
    const arrows: Record<string, string> = { A: "k", B: "j", C: "l", D: "h", H: "0", F: "$" };
    const step = key.match(/^\x1b[[O]([ABCDHF])$/);
    const to = step ? arrows[step[1]] : key;
    const line = this.#line;
    if (to === "h" || to === "\x7f") this.col--;
    else if (to === "l" || to === " ") this.col++;
    else if (to === "j" || to === "\r") this.row++;
    else if (to === "k") this.row--;
    else if (to === "0") this.col = 0;
    else if (to === "^") this.col = line.search(/\S|$/);
    else if (to === "$") this.col = line.length;
    else if (to === "G") this.row = this.lines.length - 1;
    else if (to === "\x04" || to === "\x06") this.row += 10;
    else if (to === "\x15" || to === "\x02") this.row -= 10;
    else if (to === "w") {
      const next = line.slice(this.col).match(/^\S*\s+(?=\S)/);
      if (next) this.col += next[0].length;
      else if (this.row < this.lines.length - 1) {
        this.row++;
        this.col = this.#line.search(/\S|$/);
      }
    } else if (to === "e") this.col += line.slice(this.col + 1).match(/^\s*\S+/)?.[0].length ?? 0;
    else if (to === "b") {
      const before = line.slice(0, this.col).match(/\S+\s*$/);
      if (before) this.col -= before[0].length;
      else if (this.row) {
        this.row--;
        this.col = this.#line.length;
      }
    } else return false;
    return true;
  }

  #find(step: 1 | -1) {
    const word = this.#search.toLowerCase();
    // The rest of this line first, and the whole of it again at the very end.
    for (let i = 0; i <= this.lines.length; i++) {
      const row = (this.row + step * i + this.lines.length * 2) % this.lines.length;
      const line = this.lines[row].toLowerCase();
      let col = -1;
      if (step === 1) col = line.indexOf(word, i ? 0 : this.col + 1);
      else if (i || this.col) col = line.lastIndexOf(word, i ? Infinity : this.col - 1);
      if (col >= 0) {
        this.row = row;
        this.col = col;
        return;
      }
    }
    this.message = `E486: Pattern not found: ${this.#search}`;
  }

  #normal(key: string): Outcome {
    if (key === "q" && this.readonly) return { type: "quit" };
    if (key === ":" || key === "/") {
      this.mode = "command";
      this.#command = key;
      return STAY;
    }
    const keys = this.#pending + key;
    this.#pending = "";
    if (/^[dgyZ]$/.test(keys)) {
      this.#pending = keys;
      return STAY;
    }
    if (keys === "ZZ" && this.changed) return { type: "save", text: this.text, quit: true };
    if (keys === "ZZ") return { type: "quit" };
    if (keys === "ZQ") return { type: "quit" };
    if (keys === "gg") this.row = 0;
    else if (keys === "n" || keys === "N") this.#search && this.#find(keys === "n" ? 1 : -1);
    else if (keys === "yy") this.#copied = this.#line;
    else if (this.#move(keys)) {
      // The cursor moved, and nothing else has to happen.
    } else if (/^([iaIAoOxDpPu]|dd|dw)$/.test(keys)) {
      if (this.readonly) this.message = "E21: Cannot make changes, 'modifiable' is off";
      else this.#edit(keys);
    }
    this.#clamp();
    return STAY;
  }

  #edit(keys: string) {
    if (keys === "u") {
      const before = this.#undo.pop();
      if (before) Object.assign(this, before);
      else this.message = "Already at oldest change";
      return;
    }
    this.#remember();
    const line = this.#line;
    const insert = (row: number) => {
      this.lines.splice(row, 0, "");
      this.row = row;
      this.col = 0;
    };
    if (keys === "x") this.#write(line.slice(0, this.col) + line.slice(this.col + 1));
    else if (keys === "D") this.#write(line.slice(0, this.col));
    else if (keys === "dw") this.#write(line.slice(0, this.col) + line.slice(this.col).replace(/^\S*\s*/, ""));
    else if (keys === "dd") {
      this.#copied = line;
      this.lines.splice(this.row, 1);
      if (!this.lines.length) this.lines = [""];
    } else if (keys === "p" || keys === "P") {
      insert(this.row + (keys === "p" ? 1 : 0));
      this.#write(this.#copied);
    } else {
      this.mode = "insert";
      if (keys === "a") this.col++;
      if (keys === "I") this.col = line.search(/\S|$/);
      if (keys === "A") this.col = line.length;
      if (keys === "o") insert(this.row + 1);
      if (keys === "O") insert(this.row);
    }
  }

  #type(key: string): Outcome {
    if (key === "\x1b") this.mode = "normal";
    else if (key === "\x7f") {
      this.#command = this.#command.slice(0, -1);
      if (!this.#command) this.mode = "normal";
    } else if (key === "\r") {
      this.mode = "normal";
      return this.#run(this.#command);
    } else if (key >= " " && !key.startsWith("\x1b")) this.#command += key;
    return STAY;
  }

  #run(command: string): Outcome {
    if (command[0] === "/") {
      this.#search = command.slice(1) || this.#search;
      this.#find(1);
      this.#clamp();
      return STAY;
    }
    const name = command.slice(1).trim();
    if (/^\d+$/.test(name)) {
      this.row = Number(name) - 1;
      this.#clamp();
    } else if (/^(q|quit|qa)$/.test(name)) {
      if (!this.changed) return { type: "quit" };
      this.message = "E37: No write since last change (add ! to override)";
    } else if (/^(q|quit|qa)!$/.test(name)) return { type: "quit" };
    else if (/^(w|write|wq|x|wq!|w!|wqa)$/.test(name)) {
      if (this.readonly) this.message = "E45: 'readonly' option is set";
      else {
        this.#saved = this.text;
        this.message = `"${this.name}" ${this.lines.length}L written`;
        return { type: "save", text: this.text, quit: /q|x/.test(name) };
      }
    } else if (name) this.message = `E492: Not an editor command: ${name}`;
    return STAY;
  }

  /** The screen as terminal output, with the cursor where it belongs. */
  draw(cols: number, rows: number) {
    const height = rows - 2;
    this.#top = Math.max(this.row - height + 1, Math.min(this.#top, this.row));
    const gutter = String(this.lines.length).length + 1;
    const width = cols - gutter - 1;
    const left = Math.max(0, this.col - width + 1);
    const out = ["\x1b[?25l\x1b[H"];
    for (let i = 0; i < height; i++) {
      const row = this.#top + i;
      const text = this.lines[row]?.slice(left, left + width);
      out.push(
        text === undefined ? "\x1b[34m~\x1b[0m" : `\x1b[90m${String(row + 1).padStart(gutter)}\x1b[0m ${paint(text)}`,
        "\x1b[K\r\n",
      );
    }
    const changed = this.changed ? " [+]" : "";
    const mode = this.readonly ? " VIEW " : ` ${this.mode.toUpperCase()} `;
    const place = `${this.row + 1}:${this.col + 1} `;
    const title = ` ${this.name}${changed}`.slice(0, Math.max(0, cols - mode.length - place.length));
    const colour = this.mode === "insert" ? "\x1b[30;42;1m" : "\x1b[30;43;1m";
    out.push(`${colour}${mode}\x1b[0;7m${title.padEnd(cols - mode.length - place.length)}${place}\x1b[0m\r\n`);
    out.push(`${this.mode === "command" ? this.#command.slice(0, cols - 1) : this.message.slice(0, cols - 1)}\x1b[K`);
    if (this.mode !== "command") out.push(`\x1b[${this.row - this.#top + 1};${this.col - left + gutter + 2}H`);
    out.push(this.mode === "insert" ? "\x1b[6 q" : "\x1b[2 q", "\x1b[?25h");
    return out.join("");
  }
}

/** Just enough Markdown colour. */
const paint = (text: string) =>
  /^#+ /.test(text)
    ? `\x1b[33;1m${text}\x1b[0m`
    : text.replace(/`[^`]+`/g, "\x1b[32m$&\x1b[0m").replace(/https?:\/\/[^\s)]+/g, "\x1b[34;4m$&\x1b[0m");
