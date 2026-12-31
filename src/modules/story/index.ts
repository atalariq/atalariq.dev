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
    title: "Kindergarten — First screen, first games",
    body: "Started at the family PC playing Plants vs. Zombies, Yu-Gi-Oh!, Digimon, Warcraft, Counter-Strike, and Need for Speed. Fun fact: I used to watch my mom play games too — and my brother was the one who introduced me to computers.",
    windowsShare: 1,
  },
  {
    order: 2,
    era: "SD",
    title: "Elementary — From Paint to online lobbies",
    body: "Facebook, Paint, Word, Excel, and CorelDraw came first; then Point Blank, Elsword, Mobile Legends, Free Fire, and Arena of Valor took over every afternoon.",
    windowsShare: 0.75,
  },
  {
    order: 3,
    era: "SMP",
    title: "Middle School — Scratch, web, and the partition accident",
    body: "My brother pulled me into Scratch and HTML/CSS/JS. When Covid hit, I followed a belajarlinux.org guide to dual-boot Linux Mint beside Windows, knew nothing about partitions, and accidentally wiped Windows — forcing me into Linux and years of ricing.",
    windowsShare: 0,
  },
  {
    order: 4,
    era: "SMA",
    title: "High School — Competitive programming, IoT & networking",
    body: "Moved from tweaking dotfiles to solving problems: Informatics Olympiad competitive programming, IoT experiments, networking, and helping build SiPerisai.",
    windowsShare: 0,
  },
  {
    order: 5,
    era: "Kuliah",
    title: "University — Software Engineering at UGM",
    body: "More than five years on Linux later, I study Software Engineering at UGM — focusing on backend, DevOps, moving to Rust, and writing down what I learn. None of it happens without my brother.",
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
