// Scroll drives the page. This file turns scroll positions into CSS custom
// properties; home.css decides what they look like.
const root = document.documentElement;
const clamp = (n) => Math.min(1, Math.max(0, n));
/** Progress of p through the span a..b, eased at both ends. */
const span = (p, a, b) => {
  const t = clamp((p - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const bar = document.querySelector(".bar");
const links = [...bar.querySelectorAll("a")];
const sections = links.map((link) => document.querySelector(link.hash));
const blocks = [...document.querySelectorAll(".block")];

// Which partition is on screen. Runs with reduced motion too.
function mark() {
  const middle = innerHeight / 2;
  const here = sections.filter((section) => {
    const { top, bottom } = section.getBoundingClientRect();
    return top <= middle && bottom > middle;
  });
  // Music and Books share a row on wide screens: the one asked for wins.
  const at = sections.indexOf(here.find((section) => `#${section.id}` === location.hash) ?? here[0]);
  links.forEach((link, i) => {
    if (i === at) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  });
}

const stage = document.querySelector(".stage");
const windows = stage.querySelector(".windows");
const parts = [...stage.querySelectorAll(".new .part")];
const lines = [...stage.querySelectorAll(".line")];
// Where each line takes over, as a share of the stage.
const CUES = [0, 0.08, 0.19, 0.31, 0.47, 0.56, 0.65];
const reel = document.querySelector(".reel");
const films = reel.querySelector(".films");
// Same condition as the strip in home.css.
const wide = matchMedia("(min-width: 48rem) and (min-height: 36rem)");

const through = (element) => {
  const { top, height } = element.getBoundingClientRect();
  return clamp(-top / (height - innerHeight));
};

/** How far the strip moves for its last film to stop at the right margin. */
const travel = () => films.scrollWidth + 2 * films.offsetLeft - films.parentElement.clientWidth;

function play() {
  const p = through(stage);
  // Windows makes some room, stops, and then does not stop.
  const left = 1 - 0.4 * span(p, 0.09, 0.2) - 0.6 * span(p, 0.3, 0.47);
  windows.style.setProperty("--left", left.toFixed(4));
  windows.hidden = left <= 0.002;
  parts.forEach((part, i) => {
    const start = 0.64 + i * 0.015;
    part.style.setProperty("--in", span(p, start, start + 0.06).toFixed(4));
  });
  // The first block covers the disk, which is folded once they touch.
  const { top } = sections[0].getBoundingClientRect();
  const fold = clamp((innerHeight - top) / (innerHeight - bar.offsetHeight));
  stage.style.setProperty("--fold", fold.toFixed(4));
  const cue = CUES.findLastIndex((at) => p >= at);
  lines.forEach((line, i) => line.classList.toggle("on", i === cue));
  bar.classList.toggle("on", top <= bar.offsetHeight + 1);

  for (const block of blocks) {
    const { top } = block.getBoundingClientRect();
    block.style.setProperty("--in", clamp(1.15 - top / innerHeight).toFixed(4));
  }
  if (wide.matches) {
    films.style.transform = `translateX(${(-travel() * through(reel)).toFixed(1)}px)`;
  } else films.style.transform = "";
}

const moving = root.classList.contains("play");
if (!moving) bar.classList.add("on");
let queued = false;
function update() {
  queued = false;
  mark();
  if (moving) play();
}
const queue = () => {
  if (!queued) requestAnimationFrame(update);
  queued = true;
};
addEventListener("scroll", queue, { passive: true });
addEventListener("resize", queue);
addEventListener("hashchange", queue);
update();

// Tabbing to a poster that is off screen scrolls the page to where it shows.
films.addEventListener("focusin", (event) => {
  const item = event.target.closest("li");
  if (!moving || !wide.matches || !item) return;
  films.parentElement.scrollLeft = 0;
  const share = clamp((item.offsetLeft - 120) / travel());
  scrollTo({ top: reel.offsetTop + share * (reel.offsetHeight - innerHeight) });
});
