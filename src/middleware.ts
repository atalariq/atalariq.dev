// Cloudflare Workers middleware: handles all 301/302 redirects, computes
// per-response SHA-256 CSP headers for SSR + Server Islands, adds security
// headers, and sets stale-while-revalidate edge caching.
import { defineMiddleware } from "astro:middleware";
import { getEnv } from "./modules/shared/env";
import { matchRedirect } from "./modules/shared/redirects";

const BASE_SECURITY_HEADERS: Record<string, string> = {
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
};

async function sha256Base64(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  let bin = "";
  for (const b of new Uint8Array(digest)) bin += String.fromCharCode(b);
  return btoa(bin);
}

async function buildCsp(html: string, assetsOrigin: string): Promise<string> {
  const hashes = new Set<string>();
  for (const [, attrs, code] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (!/\bsrc=/i.test(attrs) && code.trim()) {
      hashes.add(`'sha256-${await sha256Base64(code)}'`);
    }
  }
  const scriptSources = ["'self'", ...[...hashes].sort(), "https://static.cloudflareinsights.com"].join(" ");
  const imgSources = ["'self'", "data:", assetsOrigin].filter(Boolean).join(" ");
  return [
    "default-src 'self'",
    `script-src ${scriptSources}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src ${imgSources}`,
    "font-src 'self' data:",
    "connect-src 'self' https://api.listenbrainz.org https://cloudflareinsights.com",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join("; ");
}

export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname } = context.url;
  const hit = matchRedirect(pathname);
  if (hit) {
    const target = hit.location.startsWith("http") ? hit.location : new URL(hit.location, context.url).toString();
    return new Response(null, {
      status: hit.status,
      headers: { Location: target, ...BASE_SECURITY_HEADERS },
    });
  }

  const response = await next();
  const headers = new Headers(response.headers);
  for (const [k, v] of Object.entries(BASE_SECURITY_HEADERS)) {
    if (!headers.has(k)) headers.set(k, v);
  }

  const contentType = headers.get("content-type") ?? "";
  if (contentType.includes("text/html")) {
    const html = await response.text();
    const { ASSETS_URL } = await getEnv();
    let assetsOrigin = "https://assets.atalariq.dev";
    try {
      assetsOrigin = new URL(ASSETS_URL).origin;
    } catch {
      // keep default
    }
    headers.set("Content-Security-Policy", await buildCsp(html, assetsOrigin));
    if (response.status === 200 && !headers.has("cache-control")) {
      headers.set("Cache-Control", "public, s-maxage=300, stale-while-revalidate=86400");
    }
    return new Response(html, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  }

  if (response.status === 200 && !headers.has("cache-control") && contentType.includes("application/json")) {
    headers.set("Cache-Control", "public, s-maxage=300, stale-while-revalidate=86400");
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
});
