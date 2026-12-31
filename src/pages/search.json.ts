// Search index for the Telescope.nvim fuzzy finder: returns live CMS + fallback
// entries across Journal, Works, Journey, After Hours, Lab scenes, and actions.
import type { APIRoute } from "astro";
import { parts } from "../data/site";
import { journey, works } from "../lib/content";
import { day, journal } from "../lib/writing";

export interface SearchEntry {
  id: string;
  kind: "journal" | "work" | "journey" | "section" | "after-hours" | "lab" | "action";
  badge: string;
  title: string;
  subtitle: string;
  preview: string;
  url: string;
  keywords: string;
  action?: string;
}

export const GET: APIRoute = async () => {
  const [posts, projects, roles] = await Promise.all([journal(), works(), journey()]);

  const items: SearchEntry[] = [
    ...posts.map((p) => ({
      id: `journal:${p.slug}`,
      kind: "journal" as const,
      badge: p.name,
      title: p.title,
      subtitle: `${day(p.date)} · ${p.lang.toUpperCase()}${p.tags.length ? ` · ${p.tags.map((t) => `#${t}`).join(" ")}` : ""}`,
      preview: p.summary,
      url: p.path,
      keywords: `${p.slug} ${p.kind} ${p.tags.join(" ")} ${p.summary}`,
    })),
    ...projects.map((w) => ({
      id: `work:${w.slug}`,
      kind: "work" as const,
      badge: w.study ? "Case study" : "Project",
      title: w.name,
      subtitle: `${w.year} · ${w.stack.slice(0, 4).join(", ")}`,
      preview: w.summary,
      url: w.url,
      keywords: `${w.slug} ${w.stack.join(" ")} ${w.summary}`,
    })),
    ...roles.map((r) => ({
      id: `journey:${r.slug}`,
      kind: "journey" as const,
      badge: "Journey",
      title: `${r.what} — ${r.place}`,
      subtitle: `${r.role}${r.when ? ` · ${r.when}` : ""}`,
      preview: r.body.slice(0, 220),
      url: "/#journey",
      keywords: `${r.place} ${r.role} ${r.what}`,
    })),
    ...parts.map((part, i) => ({
      id: `section:${part.id}`,
      kind: "section" as const,
      badge: `Section ${i + 1}`,
      title: part.name,
      subtitle: `Jump to /#${part.id} (key ${i + 1})`,
      preview: `Partition ${part.letter} on the homepage disk.`,
      url: `/#${part.id}`,
      keywords: `${part.id} ${part.name} ${part.letter}`,
    })),
    ...[
      ["cinema", "Cinema", "Recent films & Letterboxd log"],
      ["sound", "Sound", "Recently played, favorite records & gigs"],
      ["library", "Library", "Books reading & finished"],
      ["gaming", "Gaming", "Games that started it all & currently playing"],
      ["trails", "Trails", "Hiking & mountain photo albums"],
      ["cafes", "Cafés", "Coffee spots & bookcafé dumps"],
    ].map(([id, title, preview]) => ({
      id: `after-hours:${id}`,
      kind: "after-hours" as const,
      badge: "After Hours",
      title,
      subtitle: `/#${id}`,
      preview,
      url: `/#${id}`,
      keywords: `after hours hobby ${id} ${title}`,
    })),
    {
      id: "lab:link-lama",
      kind: "lab",
      badge: "Lab",
      title: "Link Lama",
      subtitle: "/lab/link-lama/",
      preview: "Interactive HTTP redirect & broken-link puzzle scene.",
      url: "/lab/link-lama/",
      keywords: "lab game puzzle redirect interactive",
    },
    {
      id: "action:terminal",
      kind: "action",
      badge: "Action",
      title: "Open terminal drawer",
      subtitle: "Shortcut : or `",
      preview: "Launch the real in-browser bash + Vim shell (nothing leaves your browser).",
      url: "/terminal/",
      keywords: "terminal bash shell vim cli",
      action: "terminal",
    },
    {
      id: "action:theme",
      kind: "action",
      badge: "Action",
      title: "Cycle theme (System / Light / Dark)",
      subtitle: "Shortcut t",
      preview: "Switch between Wana Light, Wana Dark, and your OS preference.",
      url: "#",
      keywords: "theme dark light color mode",
      action: "theme",
    },
    {
      id: "action:email",
      kind: "action",
      badge: "Action",
      title: "Copy email (hi@atalariq.dev)",
      subtitle: "Shortcut <Space>ce",
      preview: "Copy hi@atalariq.dev straight to your clipboard.",
      url: "mailto:hi@atalariq.dev",
      keywords: "email contact mail copy hire",
      action: "copy-email",
    },
    {
      id: "action:cms",
      kind: "action",
      badge: "Action",
      title: "Open Writer Studio (cms.atalariq.dev)",
      subtitle: "Shortcut <Space>cw",
      preview: "Bearblog/Mataroa-style Markdown studio for quicknotes & photo dumps.",
      url: "https://cms.atalariq.dev/write",
      keywords: "cms write blog quicknote admin pocketbase",
    },
  ];

  return new Response(JSON.stringify({ items }), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=86400",
    },
  });
};
