// The prompt at the end of the homepage. It runs the terminal's own commands.
import { runCommand } from "/terminal/commands.js";
import { tree } from "/terminal/content.js";
import { helpText, profile, systemInfo } from "/terminal/data.js";
import { formatCwd } from "/terminal/filesystem.js";
import { applyTheme, CommandHistory } from "/terminal/terminal.js";
import { escapeHtml } from "/terminal/util.js";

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

const form = shell.querySelector("form");
// Without this script the form would send commands to the server.
form.hidden = false;
form.addEventListener("submit", (event) => {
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
