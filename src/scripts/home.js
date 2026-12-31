// Scroll drives the page. This file turns scroll and pointer positions into
// CSS custom properties; home.css decides what they look like.
import Lenis from "lenis";
import "lenis/dist/lenis.css";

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
  const at = sections.findIndex((section) => {
    const { top, bottom } = section.getBoundingClientRect();
    return top <= middle && bottom > middle;
  });
  links.forEach((link, i) => {
    if (i === at) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  });
}

const stage = document.querySelector(".stage");
const windows = stage.querySelector(".windows");
const disk = stage.querySelector(".disk");
const parts = [...stage.querySelectorAll(".new .part")];
const lines = [...stage.querySelectorAll(".line")];
// Where each line takes over, as a share of the story.
const CUES = [-1, -0.05, 0.17, 0.31, 0.47, 0.56, 0.65];
const narrow = matchMedia("(max-width: 47.99rem)");
const seen = parts.map(() => 1); // how much of each letter shows

function play() {
  const { top: scrolled, height } = stage.getBoundingClientRect();
  // The name has the first screen to itself. Then the story runs from 0 to 1.
  const p = (-scrolled / (height - innerHeight) - 0.12) / 0.88;
  // Windows takes the whole disk, makes some room, stops, and then does not stop.
  const left = p < 0.05 ? span(p, -0.08, 0.02) : 1 - 0.4 * span(p, 0.09, 0.2) - 0.6 * span(p, 0.3, 0.47);
  windows.style.setProperty("--left", left.toFixed(4));
  windows.hidden = left <= 0.002;
  parts.forEach((part, i) => {
    const start = 0.64 + i * 0.013;
    seen[i] = p < 0.05 ? 1 : span(p, start, start + 0.06);
    part.style.setProperty("--in", seen[i].toFixed(4));
  });
  // The first block covers the disk, which is folded once they touch.
  const { top } = sections[0].getBoundingClientRect();
  const fold = clamp((innerHeight - top) / (innerHeight - bar.offsetHeight));
  stage.style.setProperty("--fold", fold.toFixed(4));
  // The same as the flat letters in home.css. A phone doesn't fold the disk.
  // Once the first block covers it, nothing shows.
  const folded = fold === 1 ? 1 : narrow.matches ? 0 : fold;
  parts.forEach((_, i) => (seen[i] = clamp(((seen[i] - 0.4) / 0.6) * (1 - 1.6 * folded))));
  const cue = CUES.findLastIndex((at) => p >= at);
  lines.forEach((line, i) => line.classList.toggle("on", i === cue));
  bar.classList.toggle("on", top <= bar.offsetHeight + 1);

  for (const block of blocks) {
    const { top } = block.getBoundingClientRect();
    block.style.setProperty("--in", clamp(1.15 - top / innerHeight).toFixed(4));
  }
}

const moving = root.classList.contains("play");
let lenis = null;
if (!moving) bar.classList.add("on");
// Smooth wheel scrolling, and anchors that stop under the navigation. Touch
// keeps the phone's own scrolling, and a sideways wheel belongs to a carousel.
else {
  const virtualScroll = ({ deltaX, deltaY }) => Math.abs(deltaY) >= Math.abs(deltaX);
  lenis = new Lenis({ autoRaf: true, anchors: true, virtualScroll });
}
/** A click that opens a new tab or window. This page stays where it is. */
const elsewhere = (event) => event.ctrlKey || event.metaKey || event.shiftKey || event.altKey;
document.addEventListener("click", (event) => elsewhere(event) && event.stopPropagation()); // Lenis listens on window
/** Goes somewhere at once, and ends any scroll that is still under way. */
function jump(top) {
  if (lenis) lenis.scrollTo(top, { immediate: true, force: true });
  else scrollTo({ top, behavior: "instant" });
}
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
update();

// The partition under the pointer takes room from the others. Without a
// pointer, the room travels along the name by itself.
if (moving) {
  const room = parts.map(() => 1);
  let pointer = null;
  const look = { x: 0, y: 0 };
  let draw = null;
  addEventListener("pointermove", ({ clientX, clientY }) => {
    const box = disk.getBoundingClientRect();
    const x = clientX / box.width;
    const y = (clientY - box.top) / box.height;
    look.x = clamp(x) * 2 - 1;
    look.y = clamp(y) * 2 - 1;
    if (y > 1) pointer = null;
    else pointer = narrow.matches ? (y > 0.5 ? 4 : 0) + x * 4 - 0.5 : x * parts.length - 0.5;
  });
  root.addEventListener("pointerleave", () => (pointer = null));
  addEventListener("touchend", () => (pointer = null), { passive: true });
  let blank = false;
  const breathe = (time) => {
    requestAnimationFrame(breathe);
    // Out of sight, one last frame clears the letters. Then this rests.
    const showing = seen.some((share) => share > 0.01);
    if (!showing && blank) return;
    blank = !showing;
    const at = pointer ?? 3.5 - 4.2 * Math.cos(time / 2600);
    parts.forEach((part, i) => {
      const goal = 1 + (pointer === null ? 1.1 : 2.2) * Math.exp(-(((i - at) / 0.95) ** 2));
      room[i] += (goal - room[i]) * 0.09;
      part.style.setProperty("--room", room[i].toFixed(3));
    });
    if (pointer === null) {
      look.x = -0.8 * Math.cos(time / 2600);
      look.y = 0.5 * Math.sin(time / 3400);
    }
    draw?.(look, room, seen);
  };
  requestAnimationFrame(breathe);

  // The letters stand up once everything else is on the page. Not on a
  // connection that asks for less data.
  const raise = async () => {
    try {
      draw = (await import("./letters.js")).stand(disk, parts);
    } catch {
      // The file didn't load: the letters stay flat.
    }
  };
  if (!navigator.connection?.saveData) {
    const soon = () => (window.requestIdleCallback ?? setTimeout)(raise);
    if (document.readyState === "complete") soon();
    else addEventListener("load", soon);
  }
}

// The hobbies are tabs. Without JavaScript they stay four sections.
const tabs = [...document.querySelectorAll("[data-tabs] a")];
const list = tabs[0].parentElement;
const panels = tabs.map((tab) => document.querySelector(tab.hash));
function pick(at, { focus = false } = {}) {
  tabs.forEach((tab, i) => {
    tab.ariaSelected = String(i === at);
    tab.tabIndex = i === at ? 0 : -1;
    panels[i].hidden = i !== at;
  });
  if (focus) tabs[at].focus({ preventScroll: true });
  // Deep in a long tab, the next one starts at its top.
  const top = panels[at].getBoundingClientRect().top - list.getBoundingClientRect().bottom;
  if (top < 0) jump(scrollY + top);
}
function choose(at, options) {
  history.replaceState(null, "", tabs[at].hash);
  if (lenis?.isScrolling) jump(scrollY); // or the page glides past the new tab
  pick(at, options);
}
list.setAttribute("role", "tablist");
tabs.forEach((tab, i) => {
  tab.setAttribute("role", "tab");
  tab.id = `tab-${panels[i].id}`;
  tab.setAttribute("aria-controls", panels[i].id);
  panels[i].setAttribute("role", "tabpanel");
  panels[i].setAttribute("aria-labelledby", tab.id);
  tab.addEventListener("click", (event) => {
    if (elsewhere(event)) return;
    event.preventDefault();
    event.stopPropagation(); // Lenis would scroll to the panel
    choose(i);
  });
  tab.addEventListener("keydown", (event) => {
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[event.key];
    if (to === undefined && event.key !== " ") return;
    event.preventDefault();
    choose(to === undefined ? i : (to + tabs.length) % tabs.length, { focus: true });
  });
});
function follow() {
  const at = tabs.findIndex((tab) => tab.hash === location.hash);
  if (at < 0) return false;
  pick(at);
  jump(document.querySelector("#hobby").getBoundingClientRect().top + scrollY - bar.offsetHeight);
  return true;
}
if (!follow()) pick(0);
addEventListener("hashchange", follow);

// What I'm playing right now, straight from ListenBrainz. The page already
// shows the last song from the build, so a failure changes nothing.
const playing = document.querySelector(".playing");
new IntersectionObserver(async ([entry], observer) => {
  if (!entry.isIntersecting) return;
  observer.disconnect();
  const ask = async (path) =>
    (await (await fetch(`https://api.listenbrainz.org/1/user/atalariq/${path}`)).json()).payload.listens[0]?.track_metadata;
  try {
    const now = await ask("playing-now");
    const track = now ?? (await ask("listens?count=1"));
    if (!track) return;
    playing.children[0].textContent = now ? "Playing now" : "Last played";
    playing.children[1].textContent = track.track_name;
    playing.children[2].textContent = track.mbid_mapping?.artists?.[0]?.artist_credit_name ?? track.artist_name;
  } catch {
    // Offline, or ListenBrainz is down.
  }
}, { rootMargin: "50%" }).observe(playing);
