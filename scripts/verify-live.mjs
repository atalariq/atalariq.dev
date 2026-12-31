// Verifies live production routes, CSP headers, redirects, and retired paths.
// Usage: bun scripts/verify-live.mjs https://atalariq.dev
const base = (process.argv[2] ?? "https://atalariq.dev").replace(/\/$/, "");

async function check(url, expectStatus, expectLocation = null, expectCsp = false) {
  const res = await fetch(url, { redirect: "manual", headers: { "User-Agent": "atalariq-verify/1" } });
  const loc = res.headers.get("location");
  const csp = res.headers.get("content-security-policy") ?? "";
  const statusOk = res.status === expectStatus;
  const locOk = expectLocation === null || loc === expectLocation || loc === `${base}${expectLocation}`;
  const cspOk = !expectCsp || (csp.includes("script-src 'self' 'sha256-") && csp.includes("assets.atalariq.dev"));
  const ok = statusOk && locOk && cspOk;
  console.log(`[${ok ? "OK" : "FAIL"}] ${res.status} ${url}${loc ? ` -> ${loc}` : ""}${expectCsp ? ` (csp:${cspOk})` : ""}`);
  return ok;
}

const checks = [
  [`${base}/`, 200, null, true],
  [`${base}/journal/`, 200, null, true],
  [`${base}/journal/frontend-tools-map/`, 200, null, true],
  [`${base}/works/wana/`, 200, null, true],
  [`${base}/terminal/`, 200, null, true],
  [`${base}/writing/`, 301, "/journal/", false],
  [`${base}/writing/frontend-tools-map/`, 301, "/journal/frontend-tools-map/", false],
  [`${base}/log/2026-w24/`, 301, "/journal/2026-w24/", false],
  [`${base}/notes/frontend-tools-map/`, 301, "/journal/frontend-tools-map/", false],
  [`${base}/work/wana/`, 301, "/works/wana/", false],
  [`${base}/work/journey/`, 301, "/#works", false],
  [`${base}/wana/`, 302, "https://atalariq.github.io/wana/?from=atalariq.dev", false],
  [`${base}/_astro/jellyfin.QCHSalV4.png`, 404, null, false],
];

let failed = 0;
for (const [url, st, loc, csp] of checks) {
  if (!(await check(url, st, loc, csp))) failed++;
}
console.log(`\nChecked ${checks.length} routes, ${failed} failed.`);
process.exit(failed ? 1 : 0);
