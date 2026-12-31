import rss from "@astrojs/rss";
import type { APIContext } from "astro";
import { journal } from "../lib/writing";

export const GET = async ({ site }: APIContext) =>
  rss({
    title: "Atalariq",
    description: "Essays, rants, notes, research, learning logs and a diary by Atalariq.",
    site: site!,
    items: (await journal()).map(({ title, summary, path, date, lang, name }) => ({
      title,
      description: summary,
      link: path,
      pubDate: date,
      categories: [name],
      customData: `<dc:language>${lang}</dc:language>`,
    })),
    xmlns: { dc: "http://purl.org/dc/elements/1.1/" },
  });
