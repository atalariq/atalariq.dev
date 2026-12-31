import { pbList } from "../shared/pb";
import { loadAlbums, type PhotoItem } from "../albums";
import type { ModuleResult } from "../story";

export interface WorkItem {
  id: string;
  slug: string;
  name: string;
  order: number;
  year: number;
  tone: "warning" | "accent" | "error" | "success" | "info" | "text";
  summary: string;
  stack: string[];
  since?: string;
  numbers: [number, string][];
  links: Record<string, string>;
  body: string;
  bodyHtml?: string;
  headings?: { depth: number; slug: string; text: string }[];
  study: boolean;
  url: string;
  gallery: { src: string; thumb?: string; alt: string; caption: string; astroImg?: unknown }[];
  entry?: unknown;
}

interface PBWorkRecord {
  id: string;
  slug: string;
  name: string;
  order: number;
  year: number;
  tone: WorkItem["tone"];
  summary: string;
  stack?: string[];
  since?: string;
  numbers?: [number, string][];
  links?: Record<string, string>;
  body?: string;
  body_html?: string;
  headings?: { depth: number; slug: string; text: string }[];
}

export async function loadWorksFromCMS(cmsUrl?: string): Promise<ModuleResult<WorkItem[]> | null> {
  const rows = await pbList<PBWorkRecord>("works", { filter: "published = true", sort: "order" }, cmsUrl);
  if (!rows || rows.length === 0) return null;

  const { data: workAlbums } = await loadAlbums("works", cmsUrl);
  const photosByWork = new Map<string, PhotoItem[]>();
  for (const album of workAlbums) {
    if (album.workId) {
      photosByWork.set(album.workId, [...(photosByWork.get(album.workId) ?? []), ...album.photos]);
    }
  }

  return {
    source: "cms",
    data: rows.map((r) => {
      const body = (r.body ?? "").trim();
      const study = Boolean(body || (r.body_html ?? "").trim());
      const links = r.links ?? {};
      const gallery = (photosByWork.get(r.id) ?? []).map((p) => ({
        src: p.image,
        thumb: p.thumb,
        alt: p.alt,
        caption: p.caption,
      }));
      return {
        id: r.slug,
        slug: r.slug,
        name: r.name,
        order: r.order,
        year: r.year,
        tone: r.tone,
        summary: r.summary,
        stack: Array.isArray(r.stack) ? r.stack : [],
        since: r.since || undefined,
        numbers: Array.isArray(r.numbers) ? r.numbers : [],
        links,
        body,
        bodyHtml: r.body_html || undefined,
        headings: Array.isArray(r.headings) ? r.headings : [],
        study,
        url: study ? `/works/${r.slug}/` : Object.values(links)[0] ?? "#works",
        gallery,
      };
    }),
  };
}
