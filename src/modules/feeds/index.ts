import { ON_DISK } from "../../data/site";
import liveSnapshot from "../../data/live.json";
import { assetUrl } from "../shared/assets";
import { getEnv } from "../shared/env";
import { pbList } from "../shared/pb";
import type { ModuleResult } from "../story";

export interface BookItem {
  title: string;
  author: string;
  status: "reading" | "finished" | "queued";
  rating?: number;
  note?: string;
  cover?: string;
  url?: string;
}

export interface GameItem {
  title: string;
  platform?: string;
  status: "playing" | "finished" | "replaying" | "kindergarten" | "elementary";
  note?: string;
  cover?: string;
  url?: string;
}

export interface LiveFeeds {
  films: typeof liveSnapshot.films;
  music: typeof liveSnapshot.music;
  commits: typeof liveSnapshot.commits;
  skills: typeof liveSnapshot.skills;
  books: BookItem[];
  games: GameItem[];
  updated: string;
}

interface PBBookRecord {
  id: string;
  collectionId: string;
  title: string;
  author: string;
  status: BookItem["status"];
  rating?: number;
  note?: string;
  cover_file?: string;
  cover_thumb?: string;
  cover_url?: string;
  url?: string;
}

interface PBGameRecord {
  id: string;
  collectionId: string;
  title: string;
  platform: string;
  status: GameItem["status"];
  note?: string;
  cover_file?: string;
  cover_thumb?: string;
  cover_url?: string;
  url?: string;
}

// Until the CMS or Steam has some: the games of the story, and nothing more about them.
const DEFAULT_GAMES: GameItem[] = [
  ...ON_DISK.TK.map((title) => ({ title, status: "kindergarten" as const })),
  ...ON_DISK.SD.map((title) => ({ title, status: "elementary" as const })),
];

async function fetchHardcoverBooks(token: string): Promise<BookItem[] | null> {
  if (!token) return null;
  try {
    const res = await fetch("https://api.hardcover.app/v1/graphql", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(3500),
      body: JSON.stringify({
        query: `{ me { user_books(limit: 8, order_by: { updated_at: desc }) { status_id rating book { title slug cached_contributors } } } }`,
      }),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      data?: { me?: { user_books?: { status_id: number; rating?: number; book: { title: string; slug: string; cached_contributors?: { author?: { name: string } }[] } }[] }[] };
    };
    const rows = json.data?.me?.[0]?.user_books;
    if (!rows?.length) return null;
    const statusMap: Record<number, BookItem["status"]> = { 2: "reading", 3: "finished", 1: "queued" };
    return rows.map((row) => ({
      title: row.book.title,
      author: row.book.cached_contributors?.[0]?.author?.name ?? "",
      status: statusMap[row.status_id] ?? "queued",
      rating: row.rating || undefined,
      url: `https://hardcover.app/books/${row.book.slug}`,
    }));
  } catch {
    return null;
  }
}

async function fetchSteamGames(apiKey: string, steamId: string): Promise<GameItem[] | null> {
  if (!apiKey || !steamId) return null;
  try {
    const url = `https://api.steampowered.com/IPlayerService/GetRecentlyPlayedGames/v1/?key=${encodeURIComponent(apiKey)}&steamid=${encodeURIComponent(steamId)}&count=6`;
    const res = await fetch(url, { signal: AbortSignal.timeout(3500) });
    if (!res.ok) return null;
    const json = (await res.json()) as { response?: { games?: { appid: number; name: string; playtime_forever: number }[] } };
    const rows = json.response?.games;
    if (!rows?.length) return null;
    return rows.map((g) => ({
      title: g.name,
      platform: "Steam",
      status: "playing",
      note: `${Math.round(g.playtime_forever / 60)}h played`,
      url: `https://store.steampowered.com/app/${g.appid}`,
    }));
  } catch {
    return null;
  }
}

export interface NowTrack {
  title: string;
  artist: string;
  playingNow: boolean;
  cover: string;
  at?: string;
}

export interface NowFilm {
  title: string;
  year: string;
  watched: string;
  liked: boolean;
  url: string;
  poster: string;
}

export interface NowMedia {
  track: NowTrack | null;
  film: NowFilm | null;
}

const decodeXml = (text: string) =>
  text
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

function proxyMedia(remoteUrl: string, fallbackPath: string): string {
  return `/api/media/?u=${encodeURIComponent(remoteUrl)}&f=${encodeURIComponent(fallbackPath)}`;
}

async function fetchLatestFilm(fallback: NowFilm | null): Promise<NowFilm | null> {
  try {
    const res = await fetch("https://letterboxd.com/atalariq/rss/", {
      headers: { "User-Agent": "atalariq.dev/1 (+https://atalariq.dev)" },
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return fallback;
    const rss = await res.text();
    for (const [, item] of rss.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
      const tag = (name: string) => decodeXml(item.match(new RegExp(`<${name}>([^<]*)`))?.[1] ?? "");
      const posterRaw = item.match(/<img src="([^"]+)"/)?.[1];
      const watched = tag("letterboxd:watchedDate");
      if (!posterRaw || !watched) continue;
      return {
        title: tag("letterboxd:filmTitle") || fallback?.title || "",
        year: tag("letterboxd:filmYear") || fallback?.year || "",
        watched,
        liked: tag("letterboxd:memberLike") === "Yes",
        url: tag("link") || fallback?.url || "https://letterboxd.com/atalariq/",
        poster: proxyMedia(posterRaw, fallback?.poster || "/posters/club-kid.jpg"),
      };
    }
    return fallback;
  } catch {
    return fallback;
  }
}

async function fetchLatestTrack(fallback: NowTrack | null): Promise<NowTrack | null> {
  const fallbackCover = fallback?.cover || liveSnapshot.music.albums[0]?.cover || "";
  try {
    const ask = async (path: string) => {
      const res = await fetch(`https://api.listenbrainz.org/1/user/atalariq/${path}`, {
        signal: AbortSignal.timeout(1500),
      });
      if (!res.ok) return null;
      const json = (await res.json()) as {
        payload?: {
          listens?: {
            listened_at?: number;
            track_metadata?: {
              track_name?: string;
              artist_name?: string;
              additional_info?: { release_mbid?: string };
              mbid_mapping?: {
                caa_id?: number;
                caa_release_mbid?: string;
                release_mbid?: string;
                artists?: { artist_credit_name?: string }[];
              };
            };
          }[];
        };
      };
      return json.payload?.listens?.[0] ?? null;
    };

    const [playing, recent] = await Promise.all([ask("playing-now"), ask("listens?count=1")]);
    const entry = playing ?? recent;
    const meta = entry?.track_metadata;
    if (!meta?.track_name) return fallback;

    const caaMbid = meta.mbid_mapping?.caa_release_mbid || meta.mbid_mapping?.release_mbid || meta.additional_info?.release_mbid;
    const caaId = meta.mbid_mapping?.caa_id;
    const coverRemote =
      caaMbid && caaId
        ? `https://coverartarchive.org/release/${caaMbid}/${caaId}-250.jpg`
        : caaMbid
          ? `https://coverartarchive.org/release/${caaMbid}/front-250`
          : "";

    return {
      title: meta.track_name,
      artist: meta.mbid_mapping?.artists?.[0]?.artist_credit_name ?? meta.artist_name ?? "",
      playingNow: Boolean(playing),
      cover: coverRemote ? proxyMedia(coverRemote, fallbackCover) : fallbackCover,
      at: entry?.listened_at ? new Date(entry.listened_at * 1000).toISOString() : undefined,
    };
  } catch {
    return fallback;
  }
}

export async function loadNowMedia(cmsUrl?: string): Promise<NowMedia> {
  const { CMS_URL } = await getEnv();
  const liveEnabled = Boolean((cmsUrl ?? CMS_URL).trim());
  const snapTrack = liveSnapshot.music.recent[0];
  const fallbackCover = liveSnapshot.music.albums[0]?.cover ?? "";
  const fallbackTrack: NowTrack | null = snapTrack
    ? { title: snapTrack.title, artist: snapTrack.artist, playingNow: false, cover: fallbackCover, at: snapTrack.at }
    : null;
  const fallbackFilm: NowFilm | null = liveSnapshot.films[0] ?? null;

  if (!liveEnabled) {
    return { track: fallbackTrack, film: fallbackFilm };
  }

  const [track, film] = await Promise.all([fetchLatestTrack(fallbackTrack), fetchLatestFilm(fallbackFilm)]);
  return { track, film };
}

export async function loadFeeds(cmsUrl?: string): Promise<ModuleResult<LiveFeeds>> {
  const { ASSETS_URL, HARDCOVER_TOKEN, STEAM_API_KEY, STEAM_ID } = await getEnv();
  const [pbBooks, pbGames, hcBooks, steamGames] = await Promise.all([
    pbList<PBBookRecord>("books", { filter: "published = true", sort: "order,title" }, cmsUrl),
    pbList<PBGameRecord>("games", { filter: "published = true", sort: "order,title" }, cmsUrl),
    fetchHardcoverBooks(HARDCOVER_TOKEN),
    fetchSteamGames(STEAM_API_KEY, STEAM_ID),
  ]);

  const books: BookItem[] = pbBooks?.length
    ? pbBooks.map((b) => ({
        title: b.title,
        author: b.author,
        status: b.status,
        rating: b.rating || undefined,
        note: b.note || undefined,
        cover: b.cover_file ? assetUrl(b.collectionId, b.id, b.cover_thumb || b.cover_file, ASSETS_URL) : b.cover_url || undefined,
        url: b.url || undefined,
      }))
    : hcBooks ?? [];

  const games: GameItem[] = pbGames?.length
    ? pbGames.map((g) => ({
        title: g.title,
        platform: g.platform,
        status: g.status,
        note: g.note || undefined,
        cover: g.cover_file ? assetUrl(g.collectionId, g.id, g.cover_thumb || g.cover_file, ASSETS_URL) : g.cover_url || undefined,
        url: g.url || undefined,
      }))
    : steamGames ?? DEFAULT_GAMES;

  const fromCms = Boolean(pbBooks?.length || pbGames?.length);
  return {
    source: fromCms ? "cms" : "fallback",
    data: {
      films: liveSnapshot.films,
      music: liveSnapshot.music,
      commits: liveSnapshot.commits,
      skills: liveSnapshot.skills,
      books,
      games,
      updated: liveSnapshot.updated,
    },
  };
}
