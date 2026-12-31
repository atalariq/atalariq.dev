// Puts the site online: build, show what changes for readers, ask, upload.
//   bun run publish          asks first
//   bun run publish --dry    stops after showing the changes
//   bun run publish --fresh  also refreshes films, music, articles and commits
// The Cloudflare login comes from `bunx wrangler login`.
import { readFileSync } from "node:fs";
import { changes, pages } from "../src/lib/changes.mjs";

const PROJECT = "atalariq-dev";
const LIVE = `https://${PROJECT}.pages.dev`;
const flags = process.argv.slice(2);
const unknown = flags.filter((flag) => !["--dry", "--fresh"].includes(flag));
if (unknown.length) stop(`Unknown option: ${unknown.join(" ")}. Use --dry or --fresh.`);

function stop(message) {
  console.error(message);
  process.exit(1);
}
function run(...command) {
  // A killed command has no exit code, so ask for success.
  const { success } = Bun.spawnSync(command, { stdio: ["inherit", "inherit", "inherit"] });
  if (!success) stop(`Stopped: \`${command.join(" ")}\` failed. Nothing was published.`);
}

if (flags.includes("--fresh")) run("bun", "run", "data");
// The build fails by itself when it holds anything from a private note.
run("bun", "run", "build");

const response = await fetch(`${LIVE}/sitemap.xml`).catch((error) => stop(`Cannot reach ${LIVE}: ${error.message}`));
if (!response.ok) stop(`Cannot read the live site: ${LIVE}/sitemap.xml answered ${response.status}.`);
const text = await response.text();
let live;
try {
  live = pages(text);
} catch {
  stop(`${LIVE}/sitemap.xml is not a sitemap. Nothing was published.`);
}
const { added, removed } = changes(live, pages(readFileSync("dist/sitemap.xml", "utf8")));

console.log("");
for (const path of added) console.log(`  new      ${path}`);
for (const path of removed) console.log(`  removed  ${path}`);
if (!added.length && !removed.length) console.log("  No new or removed pages. Text on existing pages may differ.");
console.log("");

if (flags.includes("--dry")) process.exit(0);
if (!process.stdin.isTTY) stop("Nothing was published: this needs a terminal, so that you can confirm.");
if (!confirm(`Publish to ${LIVE}?`)) stop("Nothing was published.");
run("bunx", "wrangler", "pages", "deploy", "dist", "--project-name", PROJECT, "--branch", "main", "--commit-dirty=true");
