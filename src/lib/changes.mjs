/** The page addresses in a sitemap, without the domain. */
export const pages = (sitemap) => [...sitemap.matchAll(/<loc>\s*(.*?)\s*<\/loc>/g)].map(([, url]) => new URL(url).pathname);

/** What readers gain and lose when `next` replaces `live`. */
export const changes = (live, next) => ({
  added: next.filter((path) => !live.includes(path)),
  removed: live.filter((path) => !next.includes(path)),
});
