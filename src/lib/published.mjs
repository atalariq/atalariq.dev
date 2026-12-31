import { parseFrontmatter } from "@astrojs/internal-helpers/frontmatter";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";

/** Every file under a directory, as paths relative to it. */
export const walk = (dir) =>
  existsSync(dir)
    ? readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter((file) => file.isFile())
        .map((file) => relative(dir, join(file.parentPath, file.name)))
    : [];

/** The frontmatter as Astro reads it. Broken frontmatter publishes nothing. */
export function metadata(markdown) {
  try {
    return parseFrontmatter(markdown).frontmatter ?? {};
  } catch {
    return {};
  }
}
export const isPublished = (markdown) => metadata(markdown).publish === true;

/** Published notes in one folder of the vault. `notes/refs/` never goes out. */
export const publishedFiles = (dir) =>
  walk(dir).filter(
    (file) => file.endsWith(".md") && !file.startsWith("refs/") && isPublished(readFileSync(join(dir, file), "utf8")),
  );

/**
 * Glob patterns that match only the notes marked `publish: true`. Astro copies
 * the images of every note it loads into the build, even when no page uses the
 * note, so a private note must never be loaded at all.
 */
export function publishedOnly(dir) {
  const files = publishedFiles(dir);
  // No pattern at all could mean "everything".
  if (!files.length) return ["nothing-is-published.md"];
  return files.map((file) => file.replace(/[\\()[\]{}!*?@+|$^]/g, "\\$&"));
}
