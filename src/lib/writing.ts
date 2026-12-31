// Every published note and journal entry, newest first, with its address here.
import { getCollection } from "astro:content";
import { address } from "./address.mjs";
import { onlyPublished, sortByDateDesc } from "./collections";

const KINDS = ["log", "notes"] as const;

export async function writing() {
  const all = await Promise.all(
    KINDS.map(async (kind) =>
      onlyPublished(await getCollection(kind)).map((entry) => ({
        entry,
        kind,
        data: entry.data,
        title: entry.data.title,
        summary: "summary" in entry.data ? entry.data.summary : entry.data.description,
        lang: entry.data.lang,
        path: address(kind, entry.id),
      })),
    ),
  );
  return sortByDateDesc(all.flat());
}
export type Piece = Awaited<ReturnType<typeof writing>>[number];

export const LANGUAGE = { id: "Indonesian", en: "English" } as const;

export const day = (date: string | Date) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" }).format(
    new Date(date),
  );
