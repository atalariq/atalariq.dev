// Starts a journal entry: bun run new rant "Kenapa aku pindah ke Rust"
//   kinds: essay, rant, note, research, log, diary. Add --en for English.
//   Push to CMS when ready with: bun run sync
import { existsSync, writeFileSync } from "node:fs";
import { slug } from "github-slugger";
import { KINDS } from "../src/lib/kinds.ts";

const args = process.argv.slice(2);
const [kind, ...words] = args.filter((arg) => arg !== "--en");
const title = words.join(" ").trim();
if (!Object.hasOwn(KINDS, kind ?? "") || !slug(title)) {
  console.error(`Usage: bun run new <${Object.keys(KINDS).join("|")}> "Title" [--en]`);
  process.exit(1);
}
const file = `src/writing/${slug(title)}.md`;
if (existsSync(file)) {
  console.error(`${file} already exists.`);
  process.exit(1);
}
const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta" }).format();
writeFileSync(
  file,
  `---\ntitle: ${JSON.stringify(title)}\nsummary: ""\ndate: ${today}\nkind: ${kind}\nlang: ${args.includes("--en") ? "en" : "id"}\ntags: []\n---\n\n`,
);
console.log(`${file} (run 'bun run sync' to publish to /journal/)`);
