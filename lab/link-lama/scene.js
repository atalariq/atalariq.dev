// Copied from wana@4989980 examples/link-lama.html and example.js.

// Theme toggle. The stored choice is applied by the inline script in <head>.
const root = document.documentElement;
const isDark = () =>
  root.dataset.theme
    ? root.dataset.theme === "dark"
    : matchMedia("(prefers-color-scheme: dark)").matches;

const toggle = document.getElementById("theme");
const label = () => (toggle.textContent = isDark() ? "Mode terang" : "Mode gelap");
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
const PATHS = ["Profil", "Pesan baru di grup", "Bookmark atau chat lama"];
const FIXES = {
  profile: {
    reach: [true, false, false],
    tone: "warning",
    title: "Baru satu jalur yang tertolong",
    body: "Orang yang mampir ke profil sampai. Chat dan bookmark lama masih menunjuk ke alamat yang kosong.",
  },
  message: {
    reach: [false, true, false],
    tone: "warning",
    title: "Baru pembaca pesan itu yang tertolong",
    body: "Yang membaca chat terbaru sampai. Link di profil dan bookmark lama belum berubah.",
  },
  signpost: {
    reach: [true, true, true],
    tone: "success",
    title: "Semua jalur sampai",
    body: "Semua link lama melewati alamat yang sama, jadi satu petunjuk di sana menolong semuanya. Syaratnya, kamu masih menguasai alamat lama itu.",
  },
};

const $ = (id) => document.getElementById(id);
const form = $("form");
let applied = null;

function browse() {
  const moved = applied === "signpost";
  $("address").textContent = moved ? NEW : OLD;
  $("screen").innerHTML = moved
    ? "<p><strong>Personal Picks</strong><br />Kamu diantar dari alamat lama.</p>"
    : "<p><strong>404</strong><br />Tidak ada halaman di alamat ini.</p>";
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
      ${ok ? "Sampai" : "404"}</span></td></tr>`;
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
  $("address").textContent = "Browser simulasi";
  $("screen").innerHTML = "<p>Buka tautan di chat.</p>";
  form.elements.fix[0].focus();
});

$("more").addEventListener("click", () => $("dialog").showModal());
