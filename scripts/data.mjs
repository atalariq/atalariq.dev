// Fetches the live parts of the site into src/data/live.json, film posters into
// public/posters/ and album covers into public/covers/. Run it before a build:
// `bun run data`.
// A source that fails keeps its last snapshot, so a build never loses a section.
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";

const OUT = new URL("../src/data/live.json", import.meta.url);
const POSTERS = new URL("../public/posters/", import.meta.url);
const COVERS = new URL("../public/covers/", import.meta.url);
const FILMS = 5;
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

/** Saves an image, and returns its file name. */
async function save(dir, file, url) {
  await mkdir(dir, { recursive: true });
  await writeFile(new URL(file, dir), Buffer.from(await (await get(url)).arrayBuffer()));
  return file;
}
async function prune(dir, files) {
  for (const file of await readdir(dir)) if (!files.includes(file)) await rm(new URL(file, dir));
}

async function films() {
  const rss = await (await get("https://letterboxd.com/atalariq/rss/")).text();
  const list = [];
  for (const [, item] of rss.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const tag = (name) => decode(item.match(new RegExp(`<${name}>([^<]*)`))?.[1] ?? "");
    const poster = item.match(/<img src="([^"]+)"/)?.[1];
    if (!poster || !tag("letterboxd:watchedDate")) continue; // a list, not a film
    if (list.length === FILMS) break;
    const file = `${tag("link").split("/film/")[1].split("/")[0]}.jpg`;
    await save(POSTERS, file, poster);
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
  await prune(POSTERS, list.map((film) => film.poster.split("/").pop()));
  return list;
}

async function articles() {
  const rss = await (await get("https://atalariq.medium.com/feed")).text();
  const list = [...rss.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, item]) => {
    const tag = (name) => item.match(new RegExp(`<${name}[^>]*>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${name}>`))?.[1] ?? "";
    // Medium puts the subtitle in the first element of the story.
    const subtitle = tag("content:encoded").match(/^\s*<(h\d|p)>([\s\S]*?)<\/\1>/)?.[2] ?? "";
    return {
      title: decode(tag("title")).replace(/(\S)— /, "$1: "),
      summary: decode(subtitle.replace(/<[^>]+>/g, "")).trim(),
      url: tag("link").split("?")[0],
      date: new Date(tag("pubDate")).toISOString(),
    };
  });
  if (!list.length) throw new Error("Medium returned no stories");
  return list;
}

async function music() {
  const api = async (path) => (await (await get(`https://api.listenbrainz.org/1/${path}`)).json()).payload;
  const [{ count: total }, { listens }, { release_groups: groups }, { artists }] = await Promise.all([
    api("user/atalariq/listen-count"),
    api("user/atalariq/listens?count=6"),
    api("stats/user/atalariq/release-groups?range=month&count=12"),
    api("stats/user/atalariq/artists?range=all_time&count=8"),
  ]);
  const albums = [];
  for (const group of groups) {
    if (albums.length === 4) break;
    if (!group.caa_id) continue;
    const file = `${group.release_group_mbid}.jpg`;
    await save(COVERS, file, `https://coverartarchive.org/release/${group.caa_release_mbid}/${group.caa_id}-500.jpg`);
    albums.push({ title: group.release_group_name, artist: group.artist_name, plays: group.listen_count, cover: `/covers/${file}` });
  }
  if (!albums.length) throw new Error("ListenBrainz returned no albums");
  await prune(COVERS, albums.map((album) => album.cover.split("/").pop()));
  return {
    total,
    albums,
    artists: artists.map((artist) => ({ name: artist.artist_name, plays: artist.listen_count })),
    recent: listens.map(({ listened_at, track_metadata: track }) => ({
      title: track.track_name,
      artist: track.mbid_mapping?.artists?.[0]?.artist_credit_name ?? track.artist_name,
      at: new Date(listened_at * 1000).toISOString(),
    })),
  };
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
for (const [name, load] of Object.entries({ films, music, articles, commits, skills })) {
  try {
    live[name] = await load();
    console.log(`${name}: ${live[name].length ?? "ok"}`);
  } catch (error) {
    console.warn(`${name}: kept the last snapshot (${error.message})`);
  }
}
live.updated = new Date().toISOString();
await mkdir(new URL("./", OUT), { recursive: true });
await writeFile(OUT, JSON.stringify(live, null, 2) + "\n");
