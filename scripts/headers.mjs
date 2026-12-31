// Runs after every build. Adds security headers to dist/_headers for static
// assets (such as /lab/link-lama/ and /404.html) served directly by Cloudflare
// Workers Static Assets. Dynamic HTML routes receive matching headers via
// src/middleware.ts.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";

const root = existsSync("dist/client") ? "dist/client" : "dist";
const pages = readdirSync(root, { recursive: true }).filter((file) => String(file).endsWith(".html"));
const hashes = new Set();
for (const page of pages)
  for (const [, attributes, code] of readFileSync(`${root}/${page}`, "utf8").matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g))
    if (!/\bsrc=/.test(attributes) && code.trim()) hashes.add(`'sha256-${createHash("sha256").update(code).digest("base64")}'`);

const policy = [
  "default-src 'self'",
  `script-src 'self' ${[...hashes].sort().join(" ")} https://static.cloudflareinsights.com`.replace(/\s+/g, " ").trim(),
  // xterm.js and the partitions set styles from scripts and attributes.
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https://assets.atalariq.dev",
  "font-src 'self' data:",
  "connect-src 'self' https://api.listenbrainz.org https://cloudflareinsights.com",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join("; ");
const line = `  Content-Security-Policy: ${policy}`;
if (line.length > 2000) throw new Error(`The policy is ${line.length} characters long. Cloudflare reads at most 2000.`);

writeFileSync(
  `${root}/_headers`,
  `${readFileSync("public/_headers", "utf8").trimEnd()}

/*
${line}
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Cross-Origin-Opener-Policy: same-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()

# These names change with their content.
/_astro/*
  Cache-Control: public, max-age=31536000, immutable

# Static design tokens and bundled media assets.
/tokens/*
  Cache-Control: public, max-age=3600, stale-while-revalidate=86400
/assets/*
  Cache-Control: public, max-age=86400, stale-while-revalidate=604800
/posters/*
  Cache-Control: public, max-age=86400, stale-while-revalidate=604800
/covers/*
  Cache-Control: public, max-age=86400, stale-while-revalidate=604800
`,
);
console.log(`Security headers: ${hashes.size} inline scripts allowed, ${pages.length} static pages (${root}).`);
