import { assetUrl } from "../shared/assets";
import { getEnv } from "../shared/env";
import { pbList } from "../shared/pb";
import type { ModuleResult } from "../story";

export interface JourneyItem {
  id: string;
  slug: string;
  order: number;
  place: string;
  when?: string;
  what: string;
  role: string;
  links: Record<string, string>;
  body: string;
  bodyHtml?: string;
  coverUrl?: string;
  coverThumbUrl?: string;
  alt: string;
  astroPhoto?: unknown;
}

interface PBJourneyRecord {
  id: string;
  collectionId: string;
  slug: string;
  order: number;
  place: string;
  when?: string;
  what: string;
  role: string;
  links?: Record<string, string>;
  body?: string;
  body_html?: string;
  cover?: string;
  cover_thumb?: string;
  alt?: string;
}

export async function loadJourneyFromCMS(cmsUrl?: string): Promise<ModuleResult<JourneyItem[]> | null> {
  const { ASSETS_URL } = await getEnv();
  const rows = await pbList<PBJourneyRecord>("journey", { filter: "published = true", sort: "-order" }, cmsUrl);
  if (!rows || rows.length === 0) return null;

  return {
    source: "cms",
    data: rows.map((r) => ({
      id: r.slug,
      slug: r.slug,
      order: r.order,
      place: r.place,
      when: r.when || undefined,
      what: r.what,
      role: r.role,
      links: r.links ?? {},
      body: (r.body ?? "").trim(),
      bodyHtml: r.body_html || undefined,
      coverUrl: r.cover ? assetUrl(r.collectionId, r.id, r.cover, ASSETS_URL) : undefined,
      coverThumbUrl: r.cover ? assetUrl(r.collectionId, r.id, r.cover_thumb || r.cover, ASSETS_URL) : undefined,
      alt: r.alt ?? "",
    })),
  };
}
