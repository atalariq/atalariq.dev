// Unified journal facade: reads live posts from PocketBase CMS when reachable,
// and falls back seamlessly to local Markdown in src/writing/.
import { getCollection } from "astro:content";
import { loadJournalFromCMS, type JournalEntry } from "../modules/journal";
import { KINDS } from "./kinds";

export type Piece = JournalEntry;

export async function journal(cmsUrl?: string): Promise<JournalEntry[]> {
  const cms = await loadJournalFromCMS(cmsUrl);
  if (cms) return cms.data;

  const all = await getCollection("writing");
  return all
    .filter((entry) => entry.data.published !== false)
    .map((entry) => ({
      slug: entry.id,
      title: entry.data.title,
      summary: entry.data.summary,
      date: entry.data.date,
      updated: entry.data.updated,
      kind: entry.data.kind,
      name: KINDS[entry.data.kind][0],
      lang: entry.data.lang,
      tags: entry.data.tags,
      also: entry.data.also,
      path: `/journal/${entry.id}/`,
      body: entry.body?.trim() ?? "",
      entry,
    }))
    .sort((a, b) => b.date.valueOf() - a.date.valueOf() || a.path.localeCompare(b.path));
}

export const writing = journal;

export const LANGUAGE = { id: "Indonesian", en: "English" } as const;

export const day = (date: string | Date) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" }).format(
    new Date(date),
  );
