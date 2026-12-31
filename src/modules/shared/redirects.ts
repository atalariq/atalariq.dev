// Single source of truth for all HTTP 301/302 path redirects and client-side
// hash redirects. Used by `src/middleware.ts`, `src/pages/index.astro`, and
// `test/redirects.test.ts`.
export interface RedirectRule {
  from: string;
  to: string;
  status: 301 | 302;
}

const GH_PROJECTS = [
  "wana",
  "comprehensive-rust",
  "eng-practices",
  "missing-semester",
  "nixos-and-flakes-book-id",
  "system-design-primer",
  "odin-recipes",
] as const;

export const REDIRECTS: RedirectRule[] = [
  // Writing -> Journal (and legacy dev-journey /log and /notes straight to /journal).
  { from: "/writing", to: "/journal/", status: 301 },
  { from: "/writing/", to: "/journal/", status: 301 },
  { from: "/writing/*", to: "/journal/:splat", status: 301 },
  { from: "/log", to: "/journal/#log", status: 301 },
  { from: "/log/", to: "/journal/#log", status: 301 },
  { from: "/log/*", to: "/journal/:splat", status: 301 },
  { from: "/notes", to: "/journal/#note", status: 301 },
  { from: "/notes/", to: "/journal/#note", status: 301 },
  { from: "/notes/*", to: "/journal/:splat", status: 301 },

  // Legacy singular /work/* case studies.
  { from: "/work", to: "/#works", status: 301 },
  { from: "/work/", to: "/#works", status: 301 },
  { from: "/work/journey", to: "/#works", status: 301 },
  { from: "/work/journey/", to: "/#works", status: 301 },
  { from: "/work/*", to: "/works/:splat", status: 301 },

  // Project sites still hosted on GitHub Pages.
  ...GH_PROJECTS.flatMap((repo): RedirectRule[] => [
    { from: `/${repo}`, to: `https://atalariq.github.io/${repo}/?from=atalariq.dev`, status: 302 },
    { from: `/${repo}/*`, to: `https://atalariq.github.io/${repo}/:splat?from=atalariq.dev`, status: 302 },
  ]),
];

export const HASH_REDIRECTS: Record<string, string> = {
  "#about": "#story",
  "#projects": "#works",
  "#work": "#works",
  "#experience": "#journey",
  "#experiences": "#journey",
  "#writing": "#journal",
  "#gallery": "#frames",
  "#hobby": "#after-hours",
  "#film": "#cinema",
  "#music": "#sound",
  "#books": "#library",
  "#others": "#after-hours",
  "#terminal": "/terminal/",
  "#linktree": "/terminal/#linktree",
  "#vision": "/terminal/#vision",
  "#link-lama": "/lab/link-lama/",
};

export function matchRedirect(pathname: string): { location: string; status: 301 | 302 } | null {
  for (const rule of REDIRECTS) {
    if (rule.from === pathname) return { location: rule.to, status: rule.status };
    if (rule.from.endsWith("/*")) {
      const prefix = rule.from.slice(0, -1); // keeps trailing "/"
      if (pathname.startsWith(prefix)) {
        const splat = pathname.slice(prefix.length);
        return { location: rule.to.replace(":splat", splat), status: rule.status };
      }
    }
  }
  return null;
}
