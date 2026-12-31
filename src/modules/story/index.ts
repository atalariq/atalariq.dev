import { pbList } from "../shared/pb";

export type Era = "TK" | "SD" | "SMP" | "SMA" | "Kuliah";

export interface StoryChapter {
  order: number;
  era: Era;
  title: string;
  body: string;
  /** How much of the disk Windows occupies at this scroll beat (0..1). */
  windowsShare: number;
}

export interface ModuleResult<T> {
  data: T;
  source: "cms" | "fallback";
}

// Default 5-chapter arc used as bundled fallback and initial PocketBase seed.
export const DEFAULT_STORY: StoryChapter[] = [
  {
    order: 1,
    era: "TK",
    title: "It started with games, like most programmers. My mom played too.",
    body: "Plants vs. Zombies, Yu-Gi-Oh!, Digimon, Warcraft, Counter-Strike and Need for Speed, on the family PC. I used to watch my mom play, and my brother was the one who introduced me to computers.",
    windowsShare: 1,
  },
  {
    order: 2,
    era: "SD",
    title: "From Paint and CorelDraw to Point Blank lobbies.",
    body: "Facebook, Paint, Word, Excel and CorelDraw came first. Then came the online games: Point Blank, Elsword, Mobile Legends, Free Fire and Arena of Valor.",
    windowsShare: 0.75,
  },
  {
    order: 3,
    era: "SMP",
    title: "I tried to dual-boot Linux. I wiped Windows.",
    body: "My brother got me into Scratch, then HTML, CSS and JS. During Covid I followed a belajarlinux.org guide to put Linux Mint next to Windows. I knew nothing about partitions, and deleted Windows by accident. So I stayed on Linux, and spent years ricing it.",
    windowsShare: 0,
  },
  {
    order: 4,
    era: "SMA",
    title: "New game: the Informatics Olympiad.",
    body: "Competitive programming for the olympiad, then IoT, networking, and helping to build SiPerisai.",
    windowsShare: 0,
  },
  {
    order: 5,
    era: "Kuliah",
    title: "Five years of Linux later, I still live in the terminal.",
    body: "Software engineering at UGM: backend, DevOps, learning Rust, working with AI agents, and writing down what I learn. None of it happens without my brother.",
    windowsShare: 0,
  },
];

interface PBStoryRecord {
  order: number;
  era: Era;
  title: string;
  body: string;
  windows_share?: number;
}

export async function loadStory(cmsUrl?: string): Promise<ModuleResult<StoryChapter[]>> {
  const rows = await pbList<PBStoryRecord>("story_chapters", { filter: "published = true", sort: "order" }, cmsUrl);
  if (rows && rows.length > 0) {
    return {
      source: "cms",
      data: rows.map((r) => ({
        order: r.order,
        era: r.era,
        title: r.title,
        body: r.body,
        windowsShare: typeof r.windows_share === "number" ? r.windows_share : 0,
      })),
    };
  }
  return { source: "fallback", data: DEFAULT_STORY };
}
