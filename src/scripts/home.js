// Scroll drives the page. This file turns scroll and pointer positions into
// CSS custom properties; home.css decides what they look like.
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
let named = true; // the letters are on screen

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
    part.style.setProperty("--in", (p < 0.05 ? 1 : span(p, start, start + 0.06)).toFixed(4));
  });
  // The first block covers the disk, which is folded once they touch.
  const { top } = sections[0].getBoundingClientRect();
  const fold = clamp((innerHeight - top) / (innerHeight - bar.offsetHeight));
  stage.style.setProperty("--fold", fold.toFixed(4));
  const cue = CUES.findLastIndex((at) => p >= at);
  lines.forEach((line, i) => line.classList.toggle("on", i === cue));
  bar.classList.toggle("on", top <= bar.offsetHeight + 1);
  named = p < 0.03 || (p > 0.64 && fold < 1);

  for (const block of blocks) {
    const { top } = block.getBoundingClientRect();
    block.style.setProperty("--in", clamp(1.15 - top / innerHeight).toFixed(4));
  }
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
update();

// The partition under the pointer takes room from the others. Without a
// pointer, the room travels along the name by itself.
if (moving) {
  const room = parts.map(() => 1);
  let pointer = null;
  addEventListener("pointermove", ({ clientX, clientY }) => {
    const box = disk.getBoundingClientRect();
    const x = clientX / box.width;
    const y = (clientY - box.top) / box.height;
    if (y > 1) pointer = null;
    else pointer = narrow.matches ? (y > 0.5 ? 4 : 0) + x * 4 - 0.5 : x * parts.length - 0.5;
  });
  root.addEventListener("pointerleave", () => (pointer = null));
  addEventListener("touchend", () => (pointer = null), { passive: true });
  const breathe = (time) => {
    requestAnimationFrame(breathe);
    if (!named) return;
    const at = pointer ?? 3.5 - 4.2 * Math.cos(time / 2600);
    parts.forEach((part, i) => {
      const goal = 1 + (pointer === null ? 1.1 : 2.2) * Math.exp(-(((i - at) / 0.95) ** 2));
      room[i] += (goal - room[i]) * 0.09;
      part.style.setProperty("--room", room[i].toFixed(3));
    });
  };
  requestAnimationFrame(breathe);
}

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
