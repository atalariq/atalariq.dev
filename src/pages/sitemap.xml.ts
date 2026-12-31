import type { APIContext } from "astro";
import { getCollection } from "astro:content";
import { writing } from "../lib/writing";

export async function GET({ site }: APIContext) {
  const works = (await getCollection("work")).sort((a, b) => a.data.order - b.data.order);
  const paths = ["/", ...works.map(({ id }) => `/work/${id}/`), "/writing/", ...(await writing()).map(({ path }) => path), "/terminal/", "/lab/link-lama/"];
  const urls = paths.map((path) => `  <url><loc>${new URL(path, site)}</loc></url>`);
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`,
    { headers: { "Content-Type": "application/xml" } },
  );
}
