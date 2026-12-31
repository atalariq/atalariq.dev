// Runs after every build. Adds the security headers to dist/_headers, with the
// hash of every inline script, so a browser runs those and no others.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";

const pages = readdirSync("dist", { recursive: true }).filter((file) => file.endsWith(".html"));
const hashes = new Set();
for (const page of pages)
  for (const [, attributes, code] of readFileSync(`dist/${page}`, "utf8").matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g))
    if (!/\bsrc=/.test(attributes) && code.trim()) hashes.add(`'sha256-${createHash("sha256").update(code).digest("base64")}'`);

const policy = [
  "default-src 'self'",
  `script-src 'self' ${[...hashes].sort().join(" ")}`,
  // xterm.js and the partitions set styles from scripts and attributes.
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  "connect-src 'self' https://api.listenbrainz.org",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join("; ");
const line = `  Content-Security-Policy: ${policy}`;
// Cloudflare ignores a longer line without a word.
if (line.length > 2000) throw new Error(`The policy is ${line.length} characters long. Cloudflare reads at most 2000.`);

writeFileSync(
  "dist/_headers",
  `${readFileSync("public/_headers", "utf8").trimEnd()}

/*
${line}
  Strict-Transport-Security: max-age=31536000
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Cross-Origin-Opener-Policy: same-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()

# These names change with their content.
/_astro/*
  Cache-Control: public, max-age=31536000, immutable
`,
);
console.log(`Security headers: ${hashes.size} inline scripts allowed, ${pages.length} pages.`);
