/** What a piece of writing can be: `kind:` in its frontmatter. One name, then many. */
export const KINDS = {
  essay: ["Essay", "Essays"],
  rant: ["Rant", "Rants"],
  note: ["Note", "Notes"],
  research: ["Research", "Research"],
  log: ["Learning log", "Learning logs"],
  diary: ["Diary", "Diary"],
} as const;
export type Kind = keyof typeof KINDS;
