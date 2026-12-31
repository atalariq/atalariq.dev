// The home directory of the terminal, built from the same data as the homepage.
// Only published notes are in the collections: see content.config.ts.
import { getCollection } from "astro:content";
import live from "../../data/live.json";
import { LINE, NAME, OPEN_TO, PITCH, experience, links, works } from "../../data/site";
import { onlyPublished } from "../../lib/collections";

const doc = (title: string, url: string | undefined, ...body: string[]) =>
  `# ${title}\n\n${body.filter(Boolean).join("\n\n")}\n${url ? `\n${url}\n` : ""}`;
const slug = (text: string) =>
  text.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48).replace(/-$/, "");
const tsv = (head: string[], rows: (string | number)[][]) => [head, ...rows].map((row) => row.join("\t")).join("\n") + "\n";
const date = (value: string | Date) => new Date(value).toISOString().slice(0, 10);

export async function GET() {
  const files: Record<string, string> = {
    "about.md": doc(NAME, "", `Software engineering student at UGM, Yogyakarta. ${PITCH}`, LINE),
    "vision.md": doc(
      "Vision",
      "",
      "I want to work in platform or infrastructure engineering: Go and TypeScript, close to deployment, reliability, and the developer experience. Long term I want to keep learning formally as well; graduate study is part of the plan.",
      "## How I work",
      "I build with AI agents, and I'm working on understanding what they build. I use agents to explore and ship, then go back through the fundamentals until I can explain the mechanism without the tool.",
      "## The long game",
      "Graduate, work on systems that matter, contribute to open source, and keep a body of writing worth reading.",
    ),
    "contact.md": doc("Contact", "", OPEN_TO, "mailto:hi@atalariq.dev", links.GitHub, links.LinkedIn),
    "links.tsv": tsv(["name", "url"], Object.entries(links)),
    "hobby/films.tsv": tsv(
      ["watched", "title", "year", "liked"],
      live.films.map((film) => [film.watched, film.title, film.year, film.liked ? "yes" : "no"]),
    ),
    "hobby/artists.tsv": tsv(["plays", "artist"], live.music.artists.map((artist) => [artist.plays, artist.name])),
    "hobby/albums.tsv": tsv(["plays", "artist", "album"], live.music.albums.map((album) => [album.plays, album.artist, album.title])),
    ".commits": live.commits
      .map((commit) => `${commit.sha}\t${date(commit.date)}\t${commit.repo}\t${commit.message}`)
      .join("\n") + "\n",
  };
  for (const work of works) files[`work/${slug(work.name.replace(".", "-"))}.md`] = doc(work.name, work.url, work.text);
  for (const [i, job] of experience.entries())
    files[`experience/${experience.length - i}-${slug(job.what)}.md`] = doc(
      job.what,
      "",
      `${job.role}, ${job.when}`,
      job.text,
      ...Object.values(job.links),
    );
  for (const post of live.articles)
    files[`writing/articles/${slug(post.title)}.md`] = doc(post.title, post.url, `${date(post.date)}, on Medium`, post.summary);
  for (const kind of ["log", "notes"] as const)
    for (const note of onlyPublished(await getCollection(kind)))
      files[`writing/notes/${note.id}.md`] = `# ${note.data.title}\n\n${note.body?.trim()}\n`;
  return new Response(JSON.stringify(files), { headers: { "Content-Type": "application/json" } });
}
