// Copied from wana@4989980 examples/link-lama.html and example.js.

// Theme toggle. The stored choice is applied by the inline script in <head>.
const root = document.documentElement;
const isDark = () =>
  root.dataset.theme
    ? root.dataset.theme === "dark"
    : matchMedia("(prefers-color-scheme: dark)").matches;

const toggle = document.getElementById("theme");
const label = () => (toggle.textContent = isDark() ? "Light mode" : "Dark mode");
toggle.addEventListener("click", () => {
  root.dataset.theme = isDark() ? "light" : "dark";
  try {
    localStorage.setItem("theme", root.dataset.theme);
  } catch {}
  label();
});
label();

const OLD = "atalariq.github.io/personal-picks";
const NEW = "atalariq-labs.github.io/ppw-personal-picks";
// Which entry path each fix rescues: [profile, new message, old bookmark].
const PATHS = ["Profile", "New group message", "Old bookmark or chat"];
const FIXES = {
  profile: {
    reach: [true, false, false],
    tone: "warning",
    title: "Only one route works",
    body: "People who visit the profile get there. Old messages and bookmarks still point to a page that isn't there.",
  },
  message: {
    reach: [false, true, false],
    tone: "warning",
    title: "Only people who read the new message get there",
    body: "The latest message gets people there. The profile link and old bookmarks haven't changed.",
  },
  signpost: {
    reach: [true, true, true],
    tone: "success",
    title: "All three routes work",
    body: "All the old links point to the same address. One redirect there fixes them all. The catch? You still need control of that address.",
  },
};

const $ = (id) => document.getElementById(id);
const form = $("form");
let applied = null;

function browse() {
  const moved = applied === "signpost";
  $("address").textContent = moved ? NEW : OLD;
  $("screen").innerHTML = moved
    ? "<p><strong>Personal Picks</strong><br />The old address sent you here.</p>"
    : "<p><strong>404</strong><br />There's no page at this address.</p>";
}

$("open").addEventListener("click", (event) => {
  event.preventDefault();
  browse();
  $("browser").scrollIntoView({ block: "nearest" });
});

form.addEventListener("change", () => ($("try").disabled = false));

form.addEventListener("submit", (event) => {
  event.preventDefault();
  applied = new FormData(form).get("fix");
  const fix = FIXES[applied];
  $("paths").innerHTML = PATHS.map((path, i) => {
    const ok = fix.reach[i];
    return `<tr><th scope="row">${path}</th><td><span class="verdict" data-ok="${ok}">
      <span class="wana-icon" data-icon="${ok ? "success" : "error"}" aria-hidden="true"></span>
      ${ok ? "Got there" : "404"}</span></td></tr>`;
  }).join("");
  const verdict = $("verdict");
  verdict.dataset.tone = fix.tone;
  verdict.querySelector(".wana-icon").dataset.icon = fix.tone;
  verdict.querySelector(".wana-callout-title").textContent = fix.title;
  verdict.querySelector(".wana-callout-body").textContent = fix.body;
  $("real").hidden = applied !== "signpost";
  $("result").hidden = false;
  $("again").hidden = false;
  browse();
  $("result-title").focus();
});

form.addEventListener("reset", () => {
  applied = null;
  $("result").hidden = true;
  $("again").hidden = true;
  $("try").disabled = true;
  $("address").textContent = "Simulated browser";
  $("screen").innerHTML = "<p>Open the link in the chat.</p>";
  form.elements.fix[0].focus();
});

$("more").addEventListener("click", () => $("dialog").showModal());
