/** The page addresses in a sitemap, without the domain. */
export function pages(sitemap) {
  const paths = [...sitemap.matchAll(/<loc>\s*(.*?)\s*<\/loc>/g)].map(([, url]) => new URL(url).pathname);
  // An error page or a login page can also answer 200.
  if (!sitemap.includes("<urlset") || !paths.includes("/")) throw new Error("This is not the sitemap of the site.");
  return paths;
}

/** What readers gain and lose when `next` replaces `live`. */
export const changes = (live, next) => ({
  added: next.filter((path) => !live.includes(path)),
  removed: live.filter((path) => !next.includes(path)),
});
