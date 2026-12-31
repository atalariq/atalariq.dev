import { pbList } from "../shared/pb";
import type { ModuleResult } from "../story";

export interface NowStatus {
  headline: string;
  focusItems: string[];
  location: string;
  availability: string;
  updatedAt: string;
}

export const DEFAULT_NOW: NowStatus = {
  headline: "Sharpening fundamentals, moving to Rust, and writing in public.",
  focusItems: [
    "Rebuilding atalariq.dev into a modular monolith backed by PocketBase + Cloudflare R2",
    "Practicing competitive programming (math & DSA) five days a week",
    "Studying system design & backend architecture through real projects",
  ],
  location: "Yogyakarta, ID",
  availability: "Open to internships, research collaboration, and interesting open-source work.",
  updatedAt: "2026-12-31T00:00:00.000Z",
};

interface PBNowRecord {
  headline: string;
  focus_items?: string[];
  location?: string;
  availability?: string;
  updated_at?: string;
  updated?: string;
}

export async function loadNow(cmsUrl?: string): Promise<ModuleResult<NowStatus>> {
  const rows = await pbList<PBNowRecord>("now_status", { sort: "-updated_at", perPage: 1 }, cmsUrl);
  const first = rows?.[0];
  if (first?.headline) {
    return {
      source: "cms",
      data: {
        headline: first.headline,
        focusItems: Array.isArray(first.focus_items) ? first.focus_items : DEFAULT_NOW.focusItems,
        location: first.location || DEFAULT_NOW.location,
        availability: first.availability || DEFAULT_NOW.availability,
        updatedAt: first.updated_at || first.updated || DEFAULT_NOW.updatedAt,
      },
    };
  }
  return { source: "fallback", data: DEFAULT_NOW };
}
