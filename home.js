// Homepage scenes: the installer, the map of the page, and a live prompt.
import { runCommand } from "./terminal/commands.js";
import { tree } from "./terminal/content.js";
import { helpText, profile, systemInfo } from "./terminal/data.js";
import { formatCwd } from "./terminal/filesystem.js";
import { applyTheme, CommandHistory } from "./terminal/terminal.js";
import { escapeHtml } from "./terminal/util.js";

const still = matchMedia("(prefers-reduced-motion: reduce)");
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const map = document.querySelector(".map");

// ── The installer ─────────────────────────────────────────────────
const install = document.querySelector(".install");
const form = install.querySelector("form");
const after = install.querySelector(".after");
const question = document.getElementById("question");
const progress = document.getElementById("progress");
const disk = install.querySelector(".disk");
const windows = install.querySelector(".windows");

// Both answers lose Windows. `says` names what is on screen at time t (0 to 1).
const ENDINGS = {
  // Shrinks Windows to make room, stops, and then does not stop.
  beside: {
    title: "Windows is gone anyway.",
    text: "Even though you picked the safe one. I didn't mean to delete mine either.",
    duration: 5000,
    frames: [
      { clipPath: "inset(0 0% 0 0)" },
      { clipPath: "inset(0 30% 0 0)", offset: 0.3 },
      { clipPath: "inset(0 30% 0 0)", offset: 0.5, easing: "ease-in" },
      { clipPath: "inset(0 100% 0 0)" },
    ],
    says: (t) =>
      t < 0.3
        ? "shrinking"
        : t < 0.5
          ? "enough room for Linux"
          : "still shrinking",
  },
  erase: {
    title: "Windows is gone.",
    text: "You did it on purpose. I didn't.",
    duration: 2600,
    frames: [
      { clipPath: "inset(0 0 0 0%)" },
      { clipPath: "inset(0 0 0 100%)" },
    ],
    says: () => "erasing",
  },
};

async function wipe({ frames, duration, says }) {
  const run = windows.animate(frames, { duration, fill: "forwards" });
  (function tick() {
    if (run.playState !== "running") return;
    const gone = getComputedStyle(windows).clipPath.match(/([\d.]+)%/)?.[1] ?? 0;
    const t = run.effect.getComputedTiming().progress;
    progress.textContent = `${says(t)}, ${Math.round(100 - gone)}% left`;
    requestAnimationFrame(tick);
  })();
  await run.finished;
  progress.textContent = "empty";
  await wait(700);
  run.cancel();
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const ending = ENDINGS[new FormData(form).get("how")];
  form.inert = true;
  // On a short screen the button sits below the disk: bring the disk back.
  question.scrollIntoView({ block: "nearest" });
  if (!still.matches) await wipe(ending);

  // The screen goes dark, and the empty disk gets the partitions of this page.
  install.dataset.theme = "dark";
  windows.hidden = form.hidden = true;
  const table = map.cloneNode(true);
  table.className = "parts";
  table.setAttribute("aria-label", "New partitions");
  disk.append(table);
  if (!still.matches)
    [...table.children].forEach((part, i) =>
      part.animate(
        { opacity: [0, 1] },
        { delay: 600 + i * 200, duration: 400, fill: "backwards" },
      ),
    );
  progress.textContent = "fills up as you read";
  question.textContent = ending.title;
  after.querySelector("p").textContent = ending.text;
  after.hidden = false;
  question.focus({ preventScroll: true });
});

after.querySelector("button").addEventListener("click", () => {
  delete install.dataset.theme;
  disk.querySelector(".parts").remove();
  progress.textContent = "";
  question.textContent = "What do you want to do with this disk?";
  windows.hidden = form.hidden = form.inert = false;
  after.hidden = true;
  question.focus({ preventScroll: true });
});

// ── The map ───────────────────────────────────────────────────────
// A chapter writes its partition when it reaches the middle of the screen.
const seen = new IntersectionObserver(
  (entries) => {
    for (const { target, isIntersecting } of entries)
      for (const part of document.querySelectorAll(
        `.part[href="#${target.id}"]`,
      )) {
        if (!isIntersecting) part.removeAttribute("aria-current");
        else {
          part.setAttribute("aria-current", "true");
          if (target.id !== "contact") part.dataset.written = "";
        }
      }
  },
  { rootMargin: "-50% 0px -50% 0px" },
);
for (const chapter of document.querySelectorAll(".chapter"))
  seen.observe(chapter);

// ── The prompt ────────────────────────────────────────────────────
const shell = document.querySelector(".shell");
const log = shell.querySelector("[role=log]");
const input = document.getElementById("cmd");
const history = new CommandHistory();
let cwd = [];

function print(html) {
  const line = document.createElement("div");
  line.innerHTML = html;
  log.append(line);
}

function run(command) {
  const answer = runCommand(command, {
    root: tree,
    cwd,
    profile,
    systemInfo,
    helpText,
    history,
    now: () => new Date(),
    rand: Math.random,
  });
  if (!answer) return; // empty line
  print(
    `<span class="path">${formatCwd(cwd)}</span> ❯ ${escapeHtml(command)}`,
  );
  if (answer.clear) log.replaceChildren();
  if (answer.theme)
    applyTheme({ doc: document, storage: localStorage }, answer.theme);
  if (answer.cd) {
    cwd = answer.cd;
    shell.querySelector("label .path").textContent = formatCwd(cwd);
  }
  if (answer.error)
    print(`<span class="err">${escapeHtml(answer.error)}</span>`);
  if (answer.html) print(answer.html);
  history.add(command);
  shell.scrollTop = shell.scrollHeight;
}

shell.querySelector("form").addEventListener("submit", (event) => {
  event.preventDefault();
  run(input.value);
  input.value = "";
});
input.addEventListener("keydown", (event) => {
  if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
  event.preventDefault();
  input.value =
    (event.key === "ArrowUp" ? history.prev() : history.next()) ?? "";
});
shell.addEventListener("click", (event) => {
  // Links such as #linktree are commands in the terminal.
  const link = event.target.closest('a[href^="#"]');
  if (link) {
    event.preventDefault();
    run(link.hash.slice(1));
  } else if (!event.target.closest("a") && getSelection().isCollapsed)
    input.focus({ preventScroll: true });
});
document.querySelector(".suggest").addEventListener("click", async (event) => {
  const command = event.target.closest("button")?.textContent;
  if (!command || input.readOnly) return;
  input.readOnly = true;
  if (!still.matches)
    for (let i = 1; i <= command.length; i++) {
      input.value = command.slice(0, i);
      await wait(60);
    }
  run(command);
  input.value = "";
  input.readOnly = false;
});
