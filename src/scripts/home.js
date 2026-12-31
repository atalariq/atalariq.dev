// The homepage. This file turns scroll and pointer positions into transforms and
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
/** Set in index.astro: a wide screen with a mouse, and motion allowed. */
const animated = () => root.classList.contains("play");

// ── Where you are ───────────────────────────────────────────────────
const bar = document.querySelector(".bar");
const links = [...bar.querySelectorAll(".tabs a")];
const here = bar.querySelector(".here");
const sections = links.map((link) => document.querySelector(link.hash));
const onScreen = new Set();
const middle = new IntersectionObserver(
  (entries) => {
    for (const { target, isIntersecting } of entries) onScreen[isIntersecting ? "add" : "delete"](target);
    const at = sections.findIndex((section) => onScreen.has(section));
    links.forEach((link, i) => (i === at ? link.setAttribute("aria-current", "true") : link.removeAttribute("aria-current")));
    here.textContent = links[at]?.textContent ?? "";
    here.className = `here ${links[at]?.className ?? ""}`;
  },
  { rootMargin: "-50% 0px -49.9% 0px" }, // the line across the middle
);

for (const section of sections) middle.observe(section);

// ── The story ───────────────────────────────────────────────────────
const stage = document.querySelector(".stage");
const windows = stage.querySelector(".windows");
const disk = stage.querySelector(".disk");
const parts = [...stage.querySelectorAll(".new .part")];
const lines = [...stage.querySelectorAll(".line")];
const contents = [...stage.querySelectorAll(".on-disk")];
// Where each line takes over, as a share of the story (intro + 5 chapters).
const CUES = [-1, 0.14, 0.32, 0.5, 0.68, 0.82];
const shown = parts.map(() => 1); // how much of each letter shows
let covered = false; // the first block lies over the whole disk

function play() {
  // The last screen of the stage belongs to the first block sliding over it.
  const height = innerHeight;
  const p = scrollY / (stage.offsetHeight - 2 * height);
  covered = scrollY > stage.offsetHeight - height;
  // Windows takes the whole disk, makes some room, stops, and then does not stop.
  const left = p < 0.2 ? span(p, 0.04, 0.16) : 1 - 0.4 * span(p, 0.26, 0.36) - 0.6 * span(p, 0.42, 0.54);
  windows.hidden = left <= 0.002;
  windows.style.transform = `scaleX(${left.toFixed(4)})`;
  parts.forEach((part, i) => {
    const start = 0.72 + i * 0.016;
    const size = p < 0.18 ? 1 : span(p, start, start + 0.09);
    part.style.transform = size === 1 ? "" : `scaleX(${size.toFixed(4)})`;
    // A letter appears once its partition has nearly its full width.
    shown[i] = clamp((size - 0.8) / 0.2);
    part.style.setProperty("--in", shown[i].toFixed(3));
  });
  const cue = CUES.findLastIndex((at) => p >= at);
  lines.forEach((line, i) => line.classList.toggle("on", i === cue));
  disk.classList.toggle("telling", p > 0.03 && p < 0.97); // the stickers make way
  for (const list of contents) list.classList.toggle("on", list.dataset.era === lines[cue].dataset.era);
  wake();
}
function rest() {
  for (const element of [windows, ...parts]) element.style.transform = "";
  for (const part of parts) part.style.removeProperty("--in");
  shown.fill(1);
}

let queued = false;
const queue = () => {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    if (animated()) play();
  });
};
addEventListener("scroll", queue, { passive: true });
addEventListener("resize", queue);

// ── The letters stand up, and the pointer is the lamp ───────────────
const lift = parts.map(() => 1);
const look = { x: 0, y: 0 };
let pointer = null;
let draw = null;
let awake = false;
addEventListener(
  "pointermove",
  ({ clientX, clientY, pointerType }) => {
    if (pointerType !== "mouse") return;
    const x = clientX / innerWidth;
    const y = clientY / innerHeight;
    look.x = clamp(x) * 2 - 1;
    look.y = clamp(y) * 2 - 1;
    pointer = y > 0.75 ? null : x * parts.length - 0.5;
  },
  { passive: true },
);
root.addEventListener("pointerleave", () => (pointer = null));
function breathe(time) {
  const showing = animated() && !covered && shown.some((share) => share > 0.01);
  // Without a pointer, the lift travels along the name by itself.
  const at = pointer ?? 3.5 - 4.2 * Math.cos(time / 2600);
  parts.forEach((_, i) => {
    const goal = 1 + (pointer === null ? 1.1 : 2.2) * Math.exp(-(((i - at) / 0.95) ** 2));
    lift[i] += (goal - lift[i]) * 0.09;
  });
  if (pointer === null) {
    look.x = -0.8 * Math.cos(time / 2600);
    look.y = 0.5 * Math.sin(time / 3400);
  }
  draw(look, lift, shown);
  // Out of sight, the last frame has cleared the letters. Then this rests.
  if (showing) requestAnimationFrame(breathe);
  else awake = false;
}
function wake() {
  if (awake || !draw || covered) return;
  awake = true;
  requestAnimationFrame(breathe);
}

// ── Moving through the page ─────────────────────────────────────────
let lenis = null;
let asked = false; // for the letters
function setUp() {
  lenis?.destroy();
  lenis = null;
  if (!animated()) return rest();
  // Smooth wheel scrolling. A sideways wheel belongs to a carousel.
  const virtualScroll = ({ deltaX, deltaY }) => Math.abs(deltaY) >= Math.abs(deltaX);
  lenis = new Lenis({ autoRaf: true, anchors: true, virtualScroll });
  play();
  // The letters stand up once everything else is on the page. Not on a
  // connection that asks for less data.
  if (asked || navigator.connection?.saveData) return;
  asked = true;
  const raise = async () => {
    try {
      draw = (await import("./letters.js")).stand(disk, parts);
      wake();
    } catch {
      // The file didn't load: the letters stay flat.
    }
  };
  const soon = () => (window.requestIdleCallback ?? setTimeout)(raise);
  if (document.readyState === "complete") soon();
  else addEventListener("load", soon);
}
setUp();
new MutationObserver(() => animated() !== Boolean(lenis) && setUp()).observe(root, { attributeFilter: ["class"] });

/** A click that opens a new tab or window. This page stays where it is. */
const elsewhere = (event) => event.ctrlKey || event.metaKey || event.shiftKey || event.altKey;
document.addEventListener("click", (event) => elsewhere(event) && event.stopPropagation()); // Lenis listens on window
/** Goes somewhere at once, and ends any scroll that is still under way. */
function jump(top) {
  if (lenis) lenis.scrollTo(top, { immediate: true, force: true });
  else scrollTo({ top, behavior: "instant" });
}

// After Hours: scroll-driven subvolumes. All six sections stay in flow, while
// the sticky subvolumes bar highlights whichever one is currently in view.
const subLinks = [...document.querySelectorAll("[data-tabs] a")];
const subSections = subLinks.map((link) => document.querySelector(link.hash)).filter(Boolean);
const visibleSubs = new Set();
function highlightSub() {
  const active = subSections.findIndex((sec) => visibleSubs.has(sec));
  const at = active >= 0 ? active : 0;
  subLinks.forEach((link, i) => {
    if (i === at) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  });
}
if (subLinks.length && subSections.length) {
  const subObserver = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) visibleSubs[isIntersecting ? "add" : "delete"](target);
      highlightSub();
    },
    { rootMargin: "-35% 0px -55% 0px" },
  );
  for (const sec of subSections) subObserver.observe(sec);
  highlightSub();
}

function landOnHash() {
  if (!location.hash) return;
  const target =
    subSections.find((sec) => `#${sec.id}` === location.hash) ??
    sections.find((sec) => `#${sec.id}` === location.hash);
  if (!target) return;
  const nav = document.querySelector("[data-tabs]");
  const isSub = subSections.includes(target);
  const offset = bar.offsetHeight + (isSub && nav ? nav.offsetHeight : 0);
  jump(target.getBoundingClientRect().top + scrollY - offset);
}
if (location.hash && performance.getEntriesByType("navigation")[0]?.type === "navigate") {
  landOnHash();
  const hands = new AbortController();
  for (const type of ["wheel", "touchstart", "pointerdown", "keydown", "hashchange"])
    addEventListener(type, () => hands.abort(), { once: true, passive: true, signal: hands.signal });
  const settle = () => {
    if (hands.signal.aborted) return;
    landOnHash();
    hands.abort();
  };
  const loaded = new Promise((done) => (document.readyState === "complete" ? done() : addEventListener("load", done, { once: true })));
  Promise.all([loaded, document.fonts.ready]).then(settle);
} else if (location.hash) {
  landOnHash();
}
addEventListener("hashchange", landOnHash);

// What I'm playing right now, straight from ListenBrainz — updates both the
// Sound section and the Now card (including live Cover Art Archive album art).
const playing = document.querySelector(".playing");
const nowMusic = document.querySelector(".now-music");
const syncListenBrainz = async () => {
  const ask = async (path) =>
    (await (await fetch(`https://api.listenbrainz.org/1/user/atalariq/${path}`)).json()).payload.listens[0]?.track_metadata;
  try {
    const live = await ask("playing-now");
    const track = live ?? (await ask("listens?count=1"));
    if (!track) return;
    const label = live ? "Playing now" : "Last played";
    const title = track.track_name;
    const artist = track.mbid_mapping?.artists?.[0]?.artist_credit_name ?? track.artist_name;
    if (playing) {
      playing.children[0].textContent = label;
      playing.children[1].textContent = title;
      playing.children[2].textContent = artist;
    }
    if (nowMusic) {
      const st = nowMusic.querySelector(".now-music-state");
      const ti = nowMusic.querySelector(".now-music-title");
      const ar = nowMusic.querySelector(".now-music-artist");
      const art = nowMusic.querySelector("img.now-art");
      if (st) st.textContent = label;
      if (ti) ti.textContent = title;
      if (ar) ar.textContent = artist;
      const caaMbid = track.mbid_mapping?.caa_release_mbid || track.mbid_mapping?.release_mbid || track.additional_info?.release_mbid;
      const caaId = track.mbid_mapping?.caa_id;
      if (art && caaMbid) {
        const remote = caaId
          ? `https://coverartarchive.org/release/${caaMbid}/${caaId}-250.jpg`
          : `https://coverartarchive.org/release/${caaMbid}/front-250`;
        const currentRemote = (() => {
          try {
            return new URL(art.src, location.href).searchParams.get("u");
          } catch {
            return null;
          }
        })();
        if (currentRemote !== remote) {
          const fallback = art.getAttribute("src")?.startsWith("/covers/") ? art.getAttribute("src") : "/covers/1d169eee-32ea-401e-a73d-7a679b4faa42.jpg";
          art.src = `/api/media/?u=${encodeURIComponent(remote)}&f=${encodeURIComponent(fallback)}`;
        }
        art.alt = `Album cover for ${title}`;
      }
    }
  } catch {
    // Offline, or ListenBrainz is down.
  }
};
let listenSynced = false;
const triggerListen = (entries, observer) => {
  if (listenSynced || !entries.some((entry) => entry.isIntersecting)) return;
  listenSynced = true;
  observer.disconnect();
  void syncListenBrainz();
};
const listenObserver = new IntersectionObserver(triggerListen, { rootMargin: "50%" });
if (playing) listenObserver.observe(playing);
if (nowMusic) listenObserver.observe(nowMusic);

// Lightbox for Frames and After Hours photo albums.
const lightbox = document.querySelector("dialog.lightbox");
if (lightbox) {
  const img = lightbox.querySelector("img");
  const caption = lightbox.querySelector("figcaption");
  const closeBtn = lightbox.querySelector(".lightbox-close");
  document.addEventListener("click", (event) => {
    const trigger = event.target.closest?.("[data-lightbox-src]");
    if (!trigger) return;
    img.src = trigger.dataset.lightboxSrc;
    img.alt = trigger.dataset.lightboxAlt ?? "";
    caption.textContent = trigger.dataset.lightboxCaption ?? "";
    lightbox.showModal();
  });
  closeBtn?.addEventListener("click", () => lightbox.close());
  lightbox.addEventListener("click", (event) => {
    if (event.target === lightbox) lightbox.close();
  });
}

// Second signature Three.js scene on #contact — lazy-loaded when approaching
// the footer, paused when offscreen, skipped on reduced motion / save-data.
const contactSection = document.querySelector("#contact");
if (contactSection && animated() && !navigator.connection?.saveData) {
  new IntersectionObserver(
    async (entries, observer) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      try {
        (await import("./contact3d.js")).mountContact3D(contactSection);
      } catch {
        // Fallback: static hatch background stays intact.
      }
    },
    { rootMargin: "240px" },
  ).observe(contactSection);
}
