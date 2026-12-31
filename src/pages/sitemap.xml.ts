import type { APIContext } from "astro";
import { works } from "../lib/content";
import { journal } from "../lib/writing";

export async function GET({ site }: APIContext) {
  const [allWorks, allJournal] = await Promise.all([works(), journal()]);
  const studies = allWorks.filter(({ study }) => study);
  const paths = ["/", ...studies.map(({ url }) => url), "/journal/", ...allJournal.map(({ path }) => path), "/terminal/", "/lab/link-lama/"];
  const urls = paths.map((path) => `  <url><loc>${new URL(path, site)}</loc></url>`);
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`,
    { headers: { "Content-Type": "application/xml" } },
  );
}
