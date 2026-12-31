// The input line: what readline does in bash. No DOM and no terminal in here.
export type Key =
  | { type: "change" }
  | { type: "submit"; line: string }
  | { type: "interrupt" }
  | { type: "clear" }
  | { type: "complete" }
  | { type: "leave" };

const WORD = /\s*\S+\s*$/;

/** Splits what the terminal sends into key presses and runs of plain text. */
export const keysOf = (data: string) =>
  // eslint-disable-next-line no-control-regex
  data.match(/\x1b(?:\[[0-9;]*[ -/]*[@-~]|O[A-Z]|[\s\S])|\r\n?|\n|[\x00-\x1f\x7f]|[^\x00-\x1f\x7f]+|\x1b/g) ?? [];

/** Length of the character before and after a place: an emoji takes two units. */
export const before = (text: string, at: number) => [...text.slice(0, at)].at(-1)?.length ?? 0;
export const after = (text: string, at: number) => [...text.slice(at)][0]?.length ?? 0;

/** Cells that a text takes on the screen. xterm.js draws CJK twice as wide. */
export const cells = (text: string) =>
  [...text].reduce((sum, char) => sum + (/[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60]/.test(char) ? 2 : 1), 0);

export class Line {
  text = "";
  at = 0;
  history: string[] = [];
  #back = -1; // steps back in the history, -1 when typing something new
  #typed = "";
  #cut = "";

  /** The rest of the newest command that starts with this text. */
  get suggestion() {
    if (!this.text || this.at < this.text.length) return "";
    const match = this.history.findLast((line) => line.startsWith(this.text) && line !== this.text);
    return match?.slice(this.text.length) ?? "";
  }

  set(text: string, at = text.length) {
    this.text = text;
    this.at = at;
  }

  insert(text: string) {
    this.set(this.text.slice(0, this.at) + text + this.text.slice(this.at), this.at + text.length);
    this.#back = -1;
  }

  /** Up looks for older commands that start with what was typed, as fish does. */
  #recall(step: 1 | -1) {
    if (this.#back === -1) this.#typed = this.text;
    const matches = this.history
      .filter((line, i, all) => line.startsWith(this.#typed) && line !== this.#typed && all.lastIndexOf(line) === i)
      .reverse();
    const to = this.#back + step;
    if (to >= matches.length || to < -1) return;
    this.set(to === -1 ? this.#typed : matches[to]);
    this.#back = to;
  }

  #cutTo(from: number, to: number) {
    this.#cut = this.text.slice(from, to);
    this.set(this.text.slice(0, from) + this.text.slice(to), from);
    this.#back = -1;
  }
  #wordLeft() {
    return this.at - (this.text.slice(0, this.at).match(WORD)?.[0].trimStart().length ?? this.at);
  }
  #wordRight() {
    return this.at + (this.text.slice(this.at).match(/^\s*\S+/)?.[0].length ?? this.text.length - this.at);
  }
  #right(to: number) {
    // At the end of the line, moving right accepts the suggestion.
    if (this.at === this.text.length) this.insert(this.suggestion);
    else this.at = to;
  }

  #submit(): Key {
    const line = this.text;
    if (line.trim() && this.history.at(-1) !== line) this.history.push(line);
    this.set("");
    this.#back = -1;
    return { type: "submit", line };
  }

  /** Takes what the terminal sends for a key press or a paste, one key at a time. */
  *feed(data: string): Generator<Key> {
    for (const part of keysOf(data)) {
      const key = this.press(part);
      if (key) yield key;
    }
  }

  press(key: string): Key | undefined {
    const change: Key = { type: "change" };
    const { text, at } = this;
    switch (key) {
      case "\r":
      case "\r\n":
      case "\n":
        return this.#submit();
      case "\x03": // Ctrl+C
        this.set("");
        this.#back = -1;
        return { type: "interrupt" };
      case "\x04": // Ctrl+D
        if (!text) return { type: "leave" };
        this.set(text.slice(0, at) + text.slice(at + after(text, at)), at);
        return change;
      case "\x0c": // Ctrl+L
        return { type: "clear" };
      case "\t":
        return { type: "complete" };
      case "\x7f":
      case "\b":
        if (at) this.set(text.slice(0, at - before(text, at)) + text.slice(at), at - before(text, at));
        this.#back = -1;
        return change;
      case "\x1b[3~":
        this.set(text.slice(0, at) + text.slice(at + after(text, at)), at);
        return change;
      case "\x01":
      case "\x1b[H":
      case "\x1bOH":
        this.at = 0;
        return change;
      case "\x05":
      case "\x1b[F":
      case "\x1bOF":
        this.#right(text.length);
        return change;
      case "\x02":
      case "\x1b[D":
      case "\x1bOD":
        this.at = at - before(text, at);
        return change;
      case "\x06":
      case "\x1b[C":
      case "\x1bOC":
        this.#right(at + after(text, at));
        return change;
      case "\x10":
      case "\x1b[A":
      case "\x1bOA":
        this.#recall(1);
        return change;
      case "\x0e":
      case "\x1b[B":
      case "\x1bOB":
        if (this.#back >= 0) this.#recall(-1);
        return change;
      case "\x1bb":
      case "\x1b[1;5D":
      case "\x1b[1;3D":
        this.at = this.#wordLeft();
        return change;
      case "\x1bf":
      case "\x1b[1;5C":
      case "\x1b[1;3C":
        this.#right(this.#wordRight());
        return change;
      case "\x17": // Ctrl+W
      case "\x1b\x7f":
        this.#cutTo(this.#wordLeft(), at);
        return change;
      case "\x1bd":
        this.#cutTo(at, this.#wordRight());
        return change;
      case "\x15": // Ctrl+U
        this.#cutTo(0, at);
        return change;
      case "\x0b": // Ctrl+K
        this.#cutTo(at, text.length);
        return change;
      case "\x19": // Ctrl+Y
        this.insert(this.#cut);
        return change;
    }
    if (key < " " || key.startsWith("\x1b")) return;
    this.insert(key);
    return change;
  }
}

/** The word being typed, and whether it stands where a command goes. */
export function wordAt(line: Line) {
  const typed = line.text.slice(0, line.at);
  const word = typed.match(/(?:\\.|[^\s|;&<>\\])*$/)![0];
  const rest = typed.slice(0, typed.length - word.length).trimEnd();
  return { word, first: !rest || /[|;&]$/.test(rest) };
}

/** A file name as you would have to type it in bash, and back. */
export const quote = (name: string) => name.replace(/[^\w./~@%+=:,\u0080-\uffff-]/g, "\\$&");
export const unquote = (word: string) => word.replace(/\\(.)/g, "$1");

/** Longest start that all the names share. */
export function common(names: string[]) {
  let start = names[0] ?? "";
  for (const name of names) while (!name.startsWith(start)) start = start.slice(0, -1);
  return start;
}

/** Breaks long lines between words, as a pager would. Colour codes take no room. */
export function wrap(text: string, cols: number) {
  // eslint-disable-next-line no-control-regex
  const bare = (part: string) => part.replace(/\x1b\[[\d;]*m/g, "");
  const fold = (line: string) => {
    if (cells(bare(line)) <= cols) return line;
    const indent = bare(line).match(/^(?: *(?:[-*] |\d+\. )?)/)![0].length;
    const rows: string[] = [];
    let row = "";
    for (const word of line.split(/(?<=\S)(?= )/)) {
      if (row.trim() && cells(bare(row + word)) > cols) {
        rows.push(row);
        row = " ".repeat(indent < cols / 2 ? indent : 0) + word.trimStart();
      } else row += word;
    }
    return [...rows, row].join("\n");
  };
  return text.split("\n").map(fold).join("\n");
}
