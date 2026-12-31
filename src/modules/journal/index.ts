import { KINDS, type Kind } from "../../lib/kinds";
import { pbList } from "../shared/pb";
import type { ModuleResult } from "../story";

export interface JournalEntry {
  slug: string;
  title: string;
  summary: string;
  date: Date;
  updated?: Date;
  kind: Kind;
  name: string;
  lang: "id" | "en";
  tags: string[];
  also: Record<string, string>;
  path: string;
  body: string;
  bodyHtml?: string;
  headings?: { depth: number; slug: string; text: string }[];
  entry?: unknown;
}

interface PBJournalRecord {
  slug: string;
  title: string;
  summary: string;
  date: string;
  updated_at?: string;
  kind: Kind;
  lang: "id" | "en";
  tags?: string[];
  also?: Record<string, string>;
  body?: string;
  body_html?: string;
  headings?: { depth: number; slug: string; text: string }[];
}

export async function loadJournalFromCMS(cmsUrl?: string): Promise<ModuleResult<JournalEntry[]> | null> {
  const rows = await pbList<PBJournalRecord>("journal", { filter: "published = true", sort: "-date" }, cmsUrl);
  if (!rows || rows.length === 0) return null;

  return {
    source: "cms",
    data: rows
      .map((r) => {
        const kind = (r.kind in KINDS ? r.kind : "note") as Kind;
        return {
          slug: r.slug,
          title: r.title,
          summary: r.summary,
          date: new Date(r.date),
          updated: r.updated_at ? new Date(r.updated_at) : undefined,
          kind,
          name: KINDS[kind][0],
          lang: r.lang === "en" ? ("en" as const) : ("id" as const),
          tags: Array.isArray(r.tags) ? r.tags : [],
          also: r.also ?? {},
          path: `/journal/${r.slug}/`,
          body: r.body ?? "",
          bodyHtml: r.body_html || undefined,
          headings: Array.isArray(r.headings) ? r.headings : [],
        };
      })
      .sort((a, b) => b.date.valueOf() - a.date.valueOf() || a.path.localeCompare(b.path)),
  };
}
