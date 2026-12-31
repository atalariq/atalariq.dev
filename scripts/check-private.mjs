// Runs after every build. Fails when dist/ holds an image, a sentence or a page
// from a note that is not marked `publish: true`, and when a published note is
// missing or has a broken image. Usage: bun scripts/check-private.mjs
import { readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { isPublished, publishedFiles, walk } from "../src/lib/published.mjs";

const [dist = "dist", content = "src/content"] = process.argv.slice(2);
const stem = (file) => basename(file).split(".")[0];

const notes = ["log", "notes"].flatMap((name) => walk(join(content, name)).map((file) => join(content, name, file)));
if (!notes.length) throw new Error(`No vault under ${content}: run bun run setup:content`);
const text = new Map(notes.filter((file) => file.endsWith(".md")).map((file) => [file, readFileSync(file, "utf8")]));
const open = [...text.values()].filter(isPublished).join("\n");
const problems = [];

const images = new Set(notes.filter((file) => !file.endsWith(".md")).map(stem));
const built = walk(dist);
for (const file of built.filter((file) => file.startsWith("_astro/")))
  if (images.has(stem(file)) && !open.includes(stem(file))) problems.push(`${file}: image of a private note`);

const pages = built
  .filter((file) => /\.(html|xml|json|js|txt)$/.test(file))
  .map((file) => [file, readFileSync(join(dist, file), "utf8")]);
for (const [note, markdown] of text) {
  if (isPublished(markdown)) continue;
  // Plain sentences only: markup changes on its way into HTML.
  const sentences = markdown.split("\n").filter((line) => /^[\p{L}\d ,.:;()-]{50,}$/u.test(line) && !open.includes(line));
  for (const [file, html] of pages)
    if (sentences.some((sentence) => html.includes(sentence))) problems.push(`${file}: text of ${note}`);
}

// One page per published note. More means that a withdrawn note is still there.
// Fewer means that two notes share an address, or that Astro could not read one.
for (const kind of ["log", "notes"]) {
  const made = built.filter((file) => file.startsWith(`${kind}/`) && file.endsWith("/index.html"));
  const wanted = publishedFiles(join(content, kind));
  if (made.length !== wanted.length)
    problems.push(`${kind}/: ${wanted.length} published notes, but ${made.length} pages\n  notes: ${wanted.join(", ")}\n  pages: ${made.join(", ")}`);
}
for (const [file] of pages)
  if (/^(log|notes)\//.test(file) && /[^\p{L}\p{N}\p{M}/_.-]/u.test(file))
    problems.push(`${file}: a "slug" may hold only letters, digits, "-" and "_"`);
for (const [file, html] of pages)
  if (/^(log|notes)\//.test(file) && (html.includes("__ASTRO_IMAGE_") || /<img(?![^>]*\ssrc=)/.test(html)))
    problems.push(`${file}: an image has no source. Give the file a simple name, and link to it without a "?"`);

if (problems.length) {
  console.error(`Do not publish this build:\n${problems.join("\n")}`);
  process.exit(1);
}
console.log(`No private notes in ${built.length} built files (${text.size} notes checked).`);
