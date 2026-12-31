// Fetches the live parts of the homepage into src/data/live.json, and film
// posters into public/posters/. Run it before a build: `bun run data`.
// A source that fails keeps its last snapshot, so a build never loses a section.
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";

const OUT = new URL("../src/data/live.json", import.meta.url);
const POSTERS = new URL("../public/posters/", import.meta.url);
// Public repositories only. A private one must never be added here.
const REPOS = ["wana", "agents.fn", "nvim.fn", "atalariq.github.io", "dev-journey", "themr-studio"];

const get = async (url, options) => {
  const response = await fetch(url, { signal: AbortSignal.timeout(20_000), ...options });
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return response;
};

const decode = (text) =>
  text
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

async function films() {
  const rss = await (await get("https://letterboxd.com/atalariq/rss/")).text();
  await mkdir(POSTERS, { recursive: true });
  const list = [];
  for (const [, item] of rss.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const tag = (name) => decode(item.match(new RegExp(`<${name}>([^<]*)`))?.[1] ?? "");
    const poster = item.match(/<img src="([^"]+)"/)?.[1];
    if (!poster || !tag("letterboxd:watchedDate")) continue; // a list, not a film
    const file = `${tag("link").split("/film/")[1].split("/")[0]}.jpg`;
    await writeFile(new URL(file, POSTERS), Buffer.from(await (await get(poster)).arrayBuffer()));
    list.push({
      title: tag("letterboxd:filmTitle"),
      year: tag("letterboxd:filmYear"),
      watched: tag("letterboxd:watchedDate"),
      liked: tag("letterboxd:memberLike") === "Yes",
      url: tag("link"),
      poster: `/posters/${file}`,
    });
  }
  if (!list.length) throw new Error("Letterboxd returned no films");
  const keep = new Set(list.map((film) => film.poster.split("/").pop()));
  for (const file of await readdir(POSTERS)) if (!keep.has(file)) await rm(new URL(file, POSTERS));
  return list;
}

async function commits() {
  const all = await Promise.all(
    REPOS.map(async (repo) => {
      const list = await (await get(`https://api.github.com/repos/atalariq/${repo}/commits?per_page=7`)).json();
      return list.map(({ sha, html_url, commit }) => ({
        repo,
        sha: sha.slice(0, 7),
        url: html_url,
        message: commit.message.split("\n")[0],
        date: commit.author.date,
      }));
    }),
  );
  return all.flat().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 7);
}

async function skills() {
  const { tree } = await (await get("https://api.github.com/repos/atalariq/agents.fn/git/trees/main?recursive=1")).json();
  const names = tree.map(({ path }) => path.match(/^skills\/.*\/([^/]+)\/SKILL\.md$/)?.[1]).filter(Boolean);
  if (!names.length) throw new Error("no skills found");
  return names.sort();
}

const live = JSON.parse(await readFile(OUT, "utf8").catch(() => "{}"));
for (const [name, load] of Object.entries({ films, commits, skills })) {
  try {
    live[name] = await load();
    console.log(`${name}: ${live[name].length}`);
  } catch (error) {
    console.warn(`${name}: kept the last snapshot (${error.message})`);
  }
}
live.updated = new Date().toISOString();
await mkdir(new URL("./", OUT), { recursive: true });
await writeFile(OUT, JSON.stringify(live, null, 2) + "\n");
