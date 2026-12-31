import { slug } from "github-slugger";

/** The address of a note, from its Astro id. */
export const address = (kind, id) => `/${kind}/${id.split("/").map(encodeURIComponent).join("/")}/`;

/** The id that Astro gives a file. */
export const idOf = (file, frontmatter = {}) =>
  frontmatter.slug ??
  file
    .replace(/\.md$/, "")
    .split("/")
    .map((part) => slug(part))
    .join("/")
    .replace(/\/index$/, "");
