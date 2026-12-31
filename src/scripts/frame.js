// What every page has around it: the cursor, the status line, the keys, the
// terminal behind ":", the favicon, and a few things to find.
import { greet, listen } from "./eggs.js";
import { initNeovimUI } from "./telescope.ts";
import { next, setTheme } from "./theme.ts";

const root = document.documentElement;
const $ = (selector) => document.querySelector(selector);
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const wide = matchMedia("(min-width: 64rem)");
const CELL = { x: 12, y: 24 };

/** A choice that is remembered. Everything is on until someone turns it off. */
const chosen = {};
const pref = {
  get(name) {
    if (name in chosen) return chosen[name];
    try {
      return localStorage.getItem(`no-${name}`) === null;
    } catch {
      return true;
    }
  },
  set(name, on) {
    chosen[name] = on;
    try {
      if (on) localStorage.removeItem(`no-${name}`);
      else localStorage.setItem(`no-${name}`, "1");
    } catch {
      // Storage can be blocked. The choice then lasts until the page closes.
    }
  },
};

// ── Status line ─────────────────────────────────────────────────────
const status = $(".status");
const [mode, where, ruler, percent] = [".mode", ".where", ".ruler", ".percent"].map((part) => status.querySelector(part));
const set = (element, text) => element.textContent !== text && (element.textContent = text);
const start = where.textContent;
const at = { x: 0, y: 0 };
let queued = false;
function measure() {
  queued = false;
  if (!wide.matches) return;
  const room = root.scrollHeight - innerHeight;
  const share = Math.round((100 * scrollY) / Math.max(1, room));
  set(percent, scrollY < 4 ? "Top" : scrollY > room - 4 ? "Bot" : `${share}%`);
  set(ruler, `${Math.floor((scrollY + at.y) / CELL.y) + 1},${Math.floor(at.x / CELL.x) + 1}`);
}
const queue = () => {
  if (!queued) requestAnimationFrame(measure);
  queued = true;
};
addEventListener("scroll", queue, { passive: true });
addEventListener("resize", queue);
measure();
addEventListener("focusin", ({ target }) => set(mode, target.closest?.(".xterm") ? "INSERT" : "NORMAL"));
addEventListener("focusout", () => set(mode, "NORMAL"));

// ── The section in view colours the status line and the favicon ─────
const icon = $('link[rel="icon"][type="image/svg+xml"]');
const still = icon.href;
const pen = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
const hex = (css) => {
  pen.fillStyle = css;
  pen.fillRect(0, 0, 1, 1);
  return `#${[...pen.getImageData(0, 0, 1, 1).data.slice(0, 3)].map((n) => n.toString(16).padStart(2, "0")).join("")}`;
};
let shape = null;
let painted = 0;
async function paint(tone, awake = true) {
  const turn = ++painted;
  if (!tone && awake) return void (icon.href = still);
  try {
    shape ??= (await (await fetch(still)).text()).match(/<path[\s\S]*<\/svg>/)[0].replace(/class="body"/, 'fill="BODY"').replace(/class="bar"/, 'fill="BAR"');
  } catch {
    return;
  }
  if (turn !== painted) return; // the first drawing takes a moment, and the page has moved on
  const style = getComputedStyle(status);
  const [ink, text, grey] = ["--bg-dim", "--text", "--muted"].map((name) => hex(style.getPropertyValue(name)));
  const back = awake ? hex(tone) : ink;
  const colours = awake ? { BODY: ink, BAR: text } : { BODY: grey, BAR: grey };
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000"><rect width="1000" height="1000" fill="${back}"/>${shape}`;
  icon.href = `data:image/svg+xml,${encodeURIComponent(svg.replace(/BODY|BAR/g, (name) => colours[name]))}`;
}
let now = "";
function enter(tab) {
  // Contact uses `tone: "free"` (dark hatch/bg-dim), which would disappear
  // against the dark status bar. Swap to high-contrast `--text` pill ink there.
  const isFree = tab?.classList.contains("free");
  now = tab ? (isFree ? getComputedStyle(status).getPropertyValue("--text") : getComputedStyle(tab).getPropertyValue("--tone")) : "";
  if (now) status.style.setProperty("--now", now);
  else status.style.removeProperty("--now");
  if (tab && location.pathname === "/") set(where, `~/${tab.hash.slice(1)}`);
  else set(where, start);
  if (!document.hidden) paint(now);
}
const tabs = $(".tabs");
const current = () => tabs.querySelector("[aria-current]");
new MutationObserver(() => enter(current())).observe(tabs, { subtree: true, attributeFilter: ["aria-current"] });
enter(current());

// A tab in the background is a job that waits.
const title = document.title;
document.addEventListener("visibilitychange", () => {
  document.title = document.hidden ? "[1]+  Stopped" : title;
  paint(now, !document.hidden);
});

// ── The terminal behind ":" ─────────────────────────────────────────
const drawer = $(".drawer");
const box = drawer.querySelector(".term");
let before = null;
function openShell(search = false) {
  const page = $("#terminal .term, .term.full");
  if (!wide.matches) return void (location.href = "/terminal/");
  if (page?.classList.contains("full")) return page.querySelector("textarea")?.focus();
  if (drawer.hidden) before = document.activeElement;
  drawer.hidden = false;
  box.dispatchEvent(new CustomEvent("shell", { detail: search }));
}
function closeShell() {
  if (drawer.hidden) return;
  if (drawer.contains(document.activeElement)) document.activeElement.blur();
  drawer.hidden = true;
  before?.focus?.({ preventScroll: true });
}
box.addEventListener("leave", closeShell);
// The keyboard goes on into the page, which must not stay covered.
drawer.addEventListener("focusout", ({ relatedTarget }) => {
  if (relatedTarget && !drawer.contains(relatedTarget)) drawer.hidden = true;
});
wide.addEventListener("change", closeShell);
document.addEventListener("click", (event) => {
  const link = event.target.closest?.("[data-shell]");
  if (link && wide.matches && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
    event.preventDefault();
    openShell();
  } else if (!drawer.hidden && (event.target.closest?.("[data-close]") || !drawer.contains(event.target))) closeShell();
});

// ── Keys, as in a pager ─────────────────────────────────────────────
const help = $("#keys");
const neovim = initNeovimUI({
  openShell,
  toggleCursor: () => {
    const nextVal = !pref.get("cursor");
    pref.set("cursor", nextVal);
    const cb = help.querySelector('[data-pref="cursor"]');
    if (cb) cb.checked = nextVal;
    cursor();
  },
  setMode: (label) => set(mode, label),
});
document.addEventListener("click", (event) => {
  if (event.target.closest?.("[data-telescope]")) {
    event.preventDefault();
    neovim.openTelescope("all");
  } else if (event.target.closest?.("[data-whichkey]")) {
    event.preventDefault();
    neovim.openWhichKey();
  }
});

let pending = "";
addEventListener("keydown", (event) => {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || !pref.get("keys") || !wide.matches || !drawer.hidden) return;
  if (event.target.closest?.("input, textarea, select, [contenteditable], .xterm, .drawer, dialog.telescope")) return;
  if (neovim.handleWhichKeyPress(event.key)) {
    event.preventDefault();
    return;
  }
  if (event.key === " " && !pending) {
    event.preventDefault();
    neovim.openWhichKey();
    return;
  }
  const key = pending + event.key;
  pending = "";
  const move = (top) => scrollTo({ top, behavior: calm.matches ? "instant" : "smooth" });
  const go = {
    j: () => scrollBy({ top: 120, behavior: event.repeat || calm.matches ? "instant" : "smooth" }),
    k: () => scrollBy({ top: -120, behavior: event.repeat || calm.matches ? "instant" : "smooth" }),
    d: () => move(scrollY + innerHeight / 2),
    u: () => move(scrollY - innerHeight / 2),
    g: () => (pending = "g"),
    gg: () => move(0),
    G: () => move(root.scrollHeight),
    ":": () => openShell(),
    "`": () => openShell(),
    "/": () => openShell(true),
    t: () => setTheme(next()),
    "?": () => help.togglePopover(),
  }[key];
  const tab = /^[1-8]$/.test(key) && tabs.querySelectorAll("a")[key - 1];
  if (!go && !tab) return;
  event.preventDefault();
  if (tab) tab.click();
  else go();
});
for (const box of help.querySelectorAll("[data-pref]")) {
  box.checked = pref.get(box.dataset.pref);
  box.addEventListener("change", () => {
    pref.set(box.dataset.pref, box.checked);
    if (box.dataset.pref === "cursor") cursor();
  });
}

// ── The block cursor ────────────────────────────────────────────────
const mouse = matchMedia("(hover: hover) and (pointer: fine)");
const contrast = matchMedia("(forced-colors: active), (prefers-contrast: more)");
let stop = null;
function cursor() {
  stop?.();
  stop = null;
  if (mouse.matches && wide.matches && !calm.matches && !contrast.matches && pref.get("cursor")) stop = draw();
}
/** What the trail leaves behind in each section. */
const GLYPHS = {
  story: "~",
  works: "fn{}=>&::;",
  journey: "├─│└",
  journal: "¶§“”.,",
  frames: "░▒▓",
  "after-hours": "♪♫✦▶",
  now: "$❯_|>&",
  contact: "?!@/",
};
function draw() {
  const make = (tag, name) => Object.assign(document.createElement(tag), { className: name });
  const [caret, row, column, trail] = [make("i", "caret"), make("i", "crosshair row"), make("i", "crosshair column"), make("canvas", "trail")];
  const all = [trail, row, column, caret];
  for (const element of all) element.ariaHidden = "true";
  const context = trail.getContext("2d");
  const size = () => {
    const scale = Math.min(devicePixelRatio, 2);
    trail.width = innerWidth * scale;
    trail.height = innerHeight * scale;
    trail.style.width = `${innerWidth}px`;
    trail.style.height = `${innerHeight}px`;
    context.scale(scale, scale);
    context.font = `600 17px ${getComputedStyle(root).getPropertyValue("--mono")}`;
    context.textBaseline = "top";
  };
  const cells = [];
  let shown = false;
  let count = 0;
  let last = null;
  let drawing = false;
  let ink = { target: null, color: "", glyphs: "" };
  const LIFE = 620;

  function frame(time) {
    context.clearRect(0, 0, innerWidth, innerHeight);
    while (cells.length && time - cells[0].born > LIFE) cells.shift();
    for (const cell of cells) {
      const age = Math.max(0, (time - cell.born) / LIFE);
      context.globalAlpha = (1 - age) ** 1.6 * 0.85;
      context.fillStyle = cell.color;
      if (age < 0.18) context.fillRect(cell.x, cell.y, CELL.x - 1, CELL.y - 2);
      else context.fillText(cell.glyph, cell.x, cell.y + 2);
    }
    drawing = cells.length > 0;
    if (drawing) requestAnimationFrame(frame);
  }
  function move(event) {
    if (event.pointerType !== "mouse") return;
    const { clientX: x, clientY: y, target } = event;
    Object.assign(at, { x, y });
    queue();
    caret.style.transform = `translate(${x}px, ${y}px)`;
    row.style.transform = `translateY(${y}px)`;
    column.style.transform = `translateX(${x}px)`;
    if (!shown) {
      shown = true;
      root.classList.add("cursor");
      document.body.append(...all);
    }
    if (target !== ink.target && target.closest) {
      const section = target.closest("section[id]")?.id;
      ink = { target, color: getComputedStyle(target).color, glyphs: GLYPHS[section] ?? "atalariq" };
      const link = Boolean(target.closest("a, button, label, input, summary, [role=tab]"));
      caret.classList.toggle("link", link);
      caret.classList.toggle("text", !link && Boolean(target.closest(".prose, .xterm")));
    }
    // One mark for each cell the mouse went through.
    const cell = { x: Math.floor(x / CELL.x), y: Math.floor(y / CELL.y) };
    if (last && (last.x !== cell.x || last.y !== cell.y)) {
      const steps = Math.min(24, Math.max(Math.abs(cell.x - last.x), Math.abs(cell.y - last.y)));
      for (let i = 0; i < steps; i++)
        cells.push({
          x: Math.round(last.x + ((cell.x - last.x) * i) / steps) * CELL.x,
          y: Math.round(last.y + ((cell.y - last.y) * i) / steps) * CELL.y,
          glyph: ink.glyphs[count++ % ink.glyphs.length],
          color: ink.color,
          born: performance.now() - (steps - i) * 6,
        });
      if (cells.length > 160) cells.splice(0, cells.length - 160);
      if (!drawing) {
        drawing = true;
        requestAnimationFrame(frame);
      }
    }
    last = cell;
  }
  const hide = () => {
    shown = false;
    last = null;
    for (const element of all) element.remove();
    root.classList.remove("cursor");
  };
  // The page under a still mouse changes while it scrolls.
  const forget = () => (ink.target = null);
  size();
  addEventListener("resize", size);
  addEventListener("pointermove", move, { passive: true });
  addEventListener("scroll", forget, { passive: true });
  root.addEventListener("pointerleave", hide);
  return () => {
    removeEventListener("resize", size);
    removeEventListener("pointermove", move);
    removeEventListener("scroll", forget);
    root.removeEventListener("pointerleave", hide);
    hide();
  };
}
for (const query of [mouse, wide, calm, contrast]) query.addEventListener("change", cursor);
cursor();

// A pane fills from the side where the mouse comes in.
document.addEventListener(
  "pointerenter",
  ({ target, clientX, clientY }) => {
    if (!target.matches?.("a.pane")) return;
    const box = target.getBoundingClientRect();
    const [x, y] = [(clientX - box.left) / box.width, (clientY - box.top) / box.height];
    const side = Math.min(x, 1 - x) * box.width < Math.min(y, 1 - y) * box.height;
    target.style.setProperty("--from-x", side ? 0 : 1);
    target.style.setProperty("--from-y", side ? 1 : 0);
    target.style.setProperty("--x", x < 0.5 ? "0%" : "100%");
    target.style.setProperty("--y", y < 0.5 ? "0%" : "100%");
  },
  true,
);

greet();
listen();
