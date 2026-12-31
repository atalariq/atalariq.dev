// Puts the site online on Cloudflare Workers: build, diff sitemap, ask, deploy.
//   bun run publish          asks first
//   bun run publish --dry    stops after showing the changes
//   bun run publish --fresh  also refreshes films, music and commits
import { existsSync, readFileSync } from "node:fs";
import { changes, pages } from "../src/lib/changes.mjs";

const LIVE = "https://atalariq.dev";
const flags = process.argv.slice(2);
const unknown = flags.filter((flag) => !["--dry", "--fresh"].includes(flag));
if (unknown.length) stop(`Unknown option: ${unknown.join(" ")}. Use --dry or --fresh.`);

function stop(message) {
  console.error(message);
  process.exit(1);
}
function run(...command) {
  const { success } = Bun.spawnSync(command, { stdio: ["inherit", "inherit", "inherit"] });
  if (!success) stop(`Stopped: \`${command.join(" ")}\` failed. Nothing was published.`);
}

if (flags.includes("--fresh")) run("bun", "run", "data");
run("bun", "run", "build");

const localSitemap = existsSync("dist/sitemap.xml") ? "dist/sitemap.xml" : null;
if (localSitemap) {
  const response = await fetch(`${LIVE}/sitemap.xml`).catch(() => null);
  if (response?.ok) {
    try {
      const { added, removed } = changes(pages(await response.text()), pages(readFileSync(localSitemap, "utf8")));
      console.log("");
      for (const path of added) console.log(`  new      ${path}`);
      for (const path of removed) console.log(`  removed  ${path}`);
      if (!added.length && !removed.length) console.log("  No new or removed pages. Text on existing pages may differ.");
      console.log("");
    } catch {
      // ignore non-sitemap live response
    }
  }
}

if (flags.includes("--dry")) process.exit(0);
if (!process.stdin.isTTY) stop("Nothing was published: this needs a terminal, so that you can confirm.");
if (!confirm(`Deploy Worker to ${LIVE}?`)) stop("Nothing was published.");
run("bunx", "wrangler", "deploy");
