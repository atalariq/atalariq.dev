// Same-origin image proxy for live Letterboxd movie posters and MusicBrainz
// Cover Art Archive album covers. Strictly allowlisted to prevent SSRF and keep
// CSP `img-src 'self' data: https://assets.atalariq.dev` completely tight.
import type { APIRoute } from "astro";

const ALLOWED_HOSTS = new Set(["a.ltrbxd.com", "coverartarchive.org", "archive.org"]);

function isAllowedUrl(raw: string): URL | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:") return null;
    const host = parsed.hostname.toLowerCase();
    if (ALLOWED_HOSTS.has(host) || host.endsWith(".archive.org") || host.endsWith(".ltrbxd.com")) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function safeFallback(raw: string | null): string | null {
  if (!raw) return null;
  if (/^\/(posters|covers)\/[a-zA-Z0-9._-]+$/.test(raw)) return raw;
  return null;
}

export const GET: APIRoute = async ({ url }) => {
  const target = isAllowedUrl(url.searchParams.get("u") ?? "");
  const fallback = safeFallback(url.searchParams.get("f"));

  if (!target) {
    return fallback
      ? new Response(null, { status: 302, headers: { Location: fallback } })
      : new Response("Forbidden host", { status: 400 });
  }

  try {
    const upstream = await fetch(target.toString(), {
      redirect: "follow",
      headers: { "User-Agent": "atalariq.dev/1 (+https://atalariq.dev)" },
      signal: AbortSignal.timeout(4000),
    });
    const contentType = upstream.headers.get("content-type") ?? "";
    if (!upstream.ok || !contentType.startsWith("image/")) {
      if (fallback) return new Response(null, { status: 302, headers: { Location: fallback } });
      return new Response("Not found", { status: 404 });
    }
    return new Response(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    if (fallback) return new Response(null, { status: 302, headers: { Location: fallback } });
    return new Response("Upstream unavailable", { status: 502 });
  }
};
