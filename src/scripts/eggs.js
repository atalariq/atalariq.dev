// Things to find. Each one is small, ends by itself, and stays away from people
// who asked for less motion.
const root = document.documentElement;
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

/** `rm -rf /`: what happened to Windows happens to this page, and is undone. */
async function wipe() {
  if (document.querySelector(".wipe")) return;
  const over = Object.assign(document.createElement("div"), { className: "wipe", ariaHidden: "true" });
  over.dataset.theme = "dark";
  over.innerHTML = "<div><b>Windows</b></div><p></p>";
  document.body.append(over);
  const [panel, words] = over.children;
  const slow = { duration: 1300, easing: "cubic-bezier(0.7, 0, 0.2, 1)", fill: "forwards" };
  await panel.animate({ transform: ["scaleX(0)", "scaleX(1)"] }, { duration: 420, easing: "ease-out", fill: "forwards" }).finished;
  await wait(500);
  await panel.animate({ transform: ["scaleX(1)", "scaleX(0.6)"] }, slow).finished;
  await panel.animate({ transform: ["scaleX(0.6)", "scaleX(0)"] }, slow).finished;
  words.textContent = "Not again.";
  await wait(1500);
  await over.animate({ opacity: [1, 0] }, { duration: 350, fill: "forwards" }).finished;
  over.remove();
}

/** The letters of the name, falling. */
function rain() {
  if (document.querySelector(".rain")) return;
  const canvas = Object.assign(document.createElement("canvas"), { className: "rain", ariaHidden: "true", width: innerWidth, height: innerHeight });
  const context = canvas.getContext("2d");
  const style = getComputedStyle(document.querySelector(".status"));
  const tones = ["--success", "--accent", "--info", "--warning", "--error"].map((name) => style.getPropertyValue(name));
  const cell = 20;
  const drops = Array.from({ length: Math.ceil(innerWidth / cell) }, () => -Math.random() * 40);
  document.body.append(canvas);
  context.font = '600 18px "Fira Code Variable", monospace';
  const begin = performance.now();
  let last = 0;
  requestAnimationFrame(function fall(time) {
    const age = time - begin;
    if (age > 7000) return canvas.remove();
    canvas.style.opacity = Math.min(1, (7000 - age) / 900);
    requestAnimationFrame(fall);
    if (time - last < 45) return;
    last = time;
    context.fillStyle = "rgb(20 26 28 / 0.16)";
    context.fillRect(0, 0, canvas.width, canvas.height);
    drops.forEach((row, i) => {
      context.fillStyle = tones[i % tones.length];
      context.fillText("ATALARIQ"[(((Math.floor(row) + i) % 8) + 8) % 8], i * cell, row * cell);
      drops[i] = row * cell > canvas.height && Math.random() > 0.97 ? 0 : row + 1;
    });
  });
}

/** Spice: the eyes turn blue, and so does the page. */
function spice() {
  root.classList.toggle("spice");
}

const EFFECTS = { wipe, rain, spice };
/** Starts an effect by name. Says whether it did. */
export function effect(name) {
  if (!EFFECTS[name] || (calm() && name !== "spice")) return false;
  EFFECTS[name]();
  return true;
}

export function greet() {
  console.log(
    "%c▄▀█ ▀█▀ ▄▀█ █░░ ▄▀█ █▀█ █ █▀█\n█▀█ ░█░ █▀█ █▄▄ █▀█ █▀▄ █ ▀▀█%c\n\nYou read the source too? Then press : and try `ls -a`.",
    "color:#d98d4e;font-family:monospace;line-height:1.1",
    "font-family:monospace",
  );
}

/** Two words of keys. The old one from a game console, and one from a desert. */
export function listen() {
  const codes = {
    rain: ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"],
    spice: [..."spice"],
  };
  let typed = [];
  addEventListener("keydown", ({ key, target }) => {
    if (target.closest?.("input, textarea, .xterm")) return;
    typed = [...typed, key].slice(-10);
    for (const [name, code] of Object.entries(codes))
      if (code.every((part, i) => typed[typed.length - code.length + i] === part)) {
        typed = [];
        effect(name);
      }
  });
}
