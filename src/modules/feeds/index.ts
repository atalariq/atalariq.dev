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
  platform: string;
  status: "playing" | "finished" | "replaying";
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

const DEFAULT_GAMES: GameItem[] = [
  { title: "Plants vs. Zombies", platform: "PC", status: "replaying", note: "Where it all started in kindergarten." },
  { title: "Counter-Strike", platform: "PC", status: "finished", note: "Childhood LAN & café memories." },
  { title: "Yu-Gi-Oh!", platform: "PC", status: "finished", note: "Early deck-building obsession." },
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

export async function loadFeeds(cmsUrl?: string): Promise<ModuleResult<LiveFeeds>> {
  const { ASSETS_URL, HARDCOVER_TOKEN, STEAM_API_KEY, STEAM_ID } = await getEnv();
  const [pbBooks, pbGames, hcBooks, steamGames] = await Promise.all([
    pbList<PBBookRecord>("books", { filter: "published = true", sort: "order,-updated" }, cmsUrl),
    pbList<PBGameRecord>("games", { filter: "published = true", sort: "order,-updated" }, cmsUrl),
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
