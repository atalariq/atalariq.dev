// Rehype: a wide table scrolls in its own box, so the page never does. The box
// takes keyboard focus, or a keyboard could not scroll it.
const box = (table) => ({
  type: "element",
  tagName: "div",
  properties: { className: ["wide"], tabIndex: 0, role: "group", ariaLabel: "Table" },
  children: [table],
});

export const wide = () => (tree) => {
  const visit = (node) => {
    node.children = node.children?.map((child) => (visit(child), child.tagName === "table" ? box(child) : child));
  };
  visit(tree);
};
