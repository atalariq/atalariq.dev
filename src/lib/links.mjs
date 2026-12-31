import { existsSync, readFileSync, realpathSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { address, idOf } from "./address.mjs";
import { isPublished, metadata } from "./published.mjs";

/**
 * Rehype: a link from one note to another points at that note's page. When the
 * other note is private, only the words stay: its file name is private too.
 */
export const noteLinks = (root = "src/content") => () => (tree, file) => {
  const target = (href) => {
    const [, path, hash = ""] = href.match(/^([^?#]+\.md)(#.*)?$/) ?? [];
    if (!path || /^([a-z][\w+.-]*:|\/)/i.test(path)) return href;
    let full;
    try {
      full = resolve(dirname(realpathSync(file.path)), decodeURIComponent(path));
    } catch {
      return;
    }
    if (!existsSync(full)) return;
    for (const kind of ["log", "notes"]) {
      const within = relative(realpathSync(resolve(root, kind)), realpathSync(full));
      if (within.startsWith("..") || within.startsWith("refs/")) continue;
      const markdown = readFileSync(full, "utf8");
      if (isPublished(markdown)) return address(kind, idOf(within, metadata(markdown))) + hash;
    }
  };
  const visit = (node) => {
    node.children?.forEach(visit);
    if (node.tagName !== "a" || typeof node.properties?.href !== "string") return;
    const href = target(node.properties.href);
    if (href) node.properties.href = href;
    else Object.assign(node, { tagName: "span", properties: {} });
  };
  visit(tree);
};
