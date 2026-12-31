// Everything in src/writing/, newest first, with its address.
import { getCollection } from "astro:content";
import { KINDS } from "./kinds";

export async function writing() {
  const all = await getCollection("writing");
  return all
    .map((entry) => ({ ...entry.data, entry, name: KINDS[entry.data.kind][0], path: `/writing/${entry.id}/` }))
    .sort((a, b) => b.date.valueOf() - a.date.valueOf() || a.path.localeCompare(b.path));
}
export type Piece = Awaited<ReturnType<typeof writing>>[number];

export const LANGUAGE = { id: "Indonesian", en: "English" } as const;

export const day = (date: string | Date) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" }).format(
    new Date(date),
  );
