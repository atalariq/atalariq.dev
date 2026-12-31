// Rehype: a wide table scrolls in its own box, and code blocks take keyboard
// focus, so a keyboard reader can always scroll horizontal regions on small screens.
const box = (table) => ({
  type: "element",
  tagName: "div",
  properties: { className: ["wide"], tabIndex: 0, role: "group", ariaLabel: "Table" },
  children: [table],
});

export const wide = () => (tree) => {
  const visit = (node) => {
    node.children = node.children?.map((child) => {
      visit(child);
      if (child.tagName === "table") return box(child);
      if (child.tagName === "pre") {
        child.properties = { ...(child.properties ?? {}), tabIndex: 0 };
      }
      return child;
    });
  };
  visit(tree);
};
