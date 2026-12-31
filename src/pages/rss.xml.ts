import rss from "@astrojs/rss";
import type { APIContext } from "astro";
import { writing } from "../lib/writing";

export const GET = async ({ site }: APIContext) =>
  rss({
    title: "Atalariq",
    description: "Notes and a weekly journal by Atalariq.",
    site: site!,
    items: (await writing()).map(({ title, summary, path, data, lang }) => ({
      title,
      description: summary,
      link: path,
      pubDate: data.date,
      customData: `<dc:language>${lang}</dc:language>`,
    })),
    xmlns: { dc: "http://purl.org/dc/elements/1.1/" },
  });
