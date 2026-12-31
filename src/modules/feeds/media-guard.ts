// Strict host, redirect, and MIME allowlists for the same-origin `/api/media/`
// proxy so only Letterboxd posters and Cover Art Archive raster images can ever
// be served from atalariq.dev (no direct arbitrary archive.org fetches, no SVG).

export const INITIAL_MEDIA_HOSTS = new Set(["a.ltrbxd.com", "coverartarchive.org"]);
export const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);

export function isAllowedInitialUrl(raw: string): URL | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:") return null;
    if (parsed.username || parsed.password) return null;
    const host = parsed.hostname.toLowerCase();
    if (!INITIAL_MEDIA_HOSTS.has(host)) return null;
    if (
      host === "coverartarchive.org" &&
      !parsed.pathname.startsWith("/release/") &&
      !parsed.pathname.startsWith("/release-group/")
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function isAllowedRedirectUrl(next: URL, initialHost: string): boolean {
  if (next.protocol !== "https:") return false;
  if (next.username || next.password) return false;
  const host = next.hostname.toLowerCase();
  const origin = initialHost.toLowerCase();

  if (origin === "a.ltrbxd.com") {
    return host === "a.ltrbxd.com";
  }
  if (origin === "coverartarchive.org") {
    return host === "coverartarchive.org" || host === "archive.org" || host.endsWith(".archive.org");
  }
  return false;
}

export function parseAllowedImageType(header: string | null): string | null {
  if (!header) return null;
  const mime = header.split(";")[0]?.trim().toLowerCase() ?? "";
  return ALLOWED_IMAGE_TYPES.has(mime) ? mime : null;
}

export function safeFallback(raw: string | null): string | null {
  if (!raw) return null;
  if (/^\/(posters|covers)\/[a-zA-Z0-9._-]+$/.test(raw)) return raw;
  return null;
}
