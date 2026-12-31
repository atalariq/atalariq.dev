// Same-origin image proxy for live Letterboxd movie posters and MusicBrainz
// Cover Art Archive album covers. Strictly allowlisted by initial host,
// per-hop redirect host, and raster MIME type to prevent SSRF and same-origin
// SVG XSS while keeping CSP `img-src 'self' data: https://assets.atalariq.dev`.
import type { APIRoute } from "astro";
import {
  isAllowedInitialUrl,
  isAllowedRedirectUrl,
  parseAllowedImageType,
  safeFallback,
} from "../../modules/feeds/media-guard";

const MAX_REDIRECTS = 4;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

function fallbackOr(fallback: string | null, status: number, message: string): Response {
  return fallback
    ? new Response(null, { status: 302, headers: { Location: fallback } })
    : new Response(message, { status });
}

function getEdgeCache(): Cache | null {
  try {
    if (typeof caches !== "undefined" && "default" in caches) {
      return (caches as unknown as { default: Cache }).default;
    }
  } catch {
    // Non-Workers runtime
  }
  return null;
}

export const GET: APIRoute = async ({ request, url }) => {
  const target = isAllowedInitialUrl(url.searchParams.get("u") ?? "");
  const fallback = safeFallback(url.searchParams.get("f"));

  if (!target) {
    return fallbackOr(fallback, 400, "Forbidden host");
  }

  const hostHeader = (request.headers.get("host") ?? url.hostname).toLowerCase();
  const isLocal =
    url.hostname === "127.0.0.1" ||
    url.hostname === "localhost" ||
    hostHeader.startsWith("127.0.0.1") ||
    hostHeader.startsWith("localhost");
  const edgeCache = !isLocal ? getEdgeCache() : null;
  const cacheKey = edgeCache ? new Request(url.toString(), { method: "GET" }) : null;
  if (edgeCache && cacheKey) {
    try {
      const cached = await edgeCache.match(cacheKey);
      if (cached) {
        return new Response(cached.body, {
          status: cached.status,
          statusText: cached.statusText,
          headers: new Headers(cached.headers),
        });
      }
    } catch {
      // Fall through to upstream fetch
    }
  }

  try {
    const initialHost = target.hostname.toLowerCase();
    let current = target;
    let upstream: Response | null = null;

    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const res = await fetch(current.toString(), {
        redirect: "manual",
        headers: { "User-Agent": "atalariq.dev/1 (+https://atalariq.dev)" },
        signal: AbortSignal.timeout(4000),
      });

      if (REDIRECT_STATUSES.has(res.status)) {
        const location = res.headers.get("location");
        if (!location || hop === MAX_REDIRECTS) {
          return fallbackOr(fallback, 502, "Invalid redirect");
        }
        let next: URL;
        try {
          next = new URL(location, current);
        } catch {
          return fallbackOr(fallback, 502, "Invalid redirect");
        }
        if (!isAllowedRedirectUrl(next, initialHost)) {
          return fallbackOr(fallback, 403, "Forbidden redirect host");
        }
        current = next;
        continue;
      }

      upstream = res;
      break;
    }

    if (!upstream || !upstream.ok) {
      return fallbackOr(fallback, 404, "Not found");
    }

    const mime = parseAllowedImageType(upstream.headers.get("content-type"));
    if (!mime) {
      return fallbackOr(fallback, 415, "Unsupported media type");
    }

    const out = new Response(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": mime,
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Cache-Control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
        "X-Content-Type-Options": "nosniff",
      },
    });
    if (edgeCache && cacheKey) {
      try {
        await edgeCache.put(cacheKey, out.clone());
      } catch {
        // Ignore edge cache write errors
      }
    }
    return out;
  } catch {
    return fallbackOr(fallback, 502, "Upstream unavailable");
  }
};
