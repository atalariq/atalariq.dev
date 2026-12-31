// The home directory of the terminal, built from the same data as the homepage.
import live from "../../data/live.json";
import { LINE, NAME, OPEN_TO, PITCH, links } from "../../data/site";
import { cells } from "../../terminal/line";
import { creations, experiences, works } from "../../lib/content";
import { writing } from "../../lib/writing";

const doc = (title: string, url: string | undefined, ...body: string[]) =>
  `# ${title}\n\n${body.filter(Boolean).join("\n\n")}\n${url ? `\n${url}\n` : ""}`;
/** Columns that line up. Numbers go to the right, so `sort -rn` stays tidy. */
const table = (rows: (string | number)[][]) => {
  if (!rows.length) return "";
  const wide = rows[0].map((_, i) => Math.max(...rows.map((row) => cells(String(row[i])))));
  const pad = (value: string | number, i: number) => {
    const space = " ".repeat(wide[i] - cells(String(value)));
    return typeof value === "number" ? space + value : value + space;
  };
  return rows.map((row) => row.map(pad).join("  ").trimEnd()).join("\n") + "\n";
};
const date = (value: string | Date) => new Date(value).toISOString().slice(0, 10);

export async function GET() {
  const files: Record<string, string> = {
    "about.md": doc(NAME, "", `Software engineering student at UGM, Yogyakarta. ${PITCH}`, LINE),
    "vision.md": doc(
      "Vision",
      "",
      "I want to work in platform or infrastructure engineering, in Rust: close to deployment, reliability, and the developer experience. I'm still learning Rust. Long term I want to keep learning formally as well; graduate study is part of the plan.",
      "## How I work",
      "I build with AI agents, and I'm working on understanding what they build. I use agents to explore and ship, then go back through the fundamentals until I can explain the mechanism without the tool.",
      "## The long game",
      "Graduate, work on systems that matter, contribute to open source, and keep a body of writing worth reading.",
    ),
    "contact.md": doc("Contact", "", OPEN_TO, "mailto:hi@atalariq.dev", links.GitHub, links.LinkedIn),
    "links.txt": table(Object.entries(links)),
    "hobby/films.txt": table(live.films.map((film) => [film.watched, `${film.title} (${film.year})`, film.liked ? "liked" : ""])),
    "hobby/artists.txt": table(live.music.artists.map((artist) => [artist.plays, artist.name])),
    "hobby/albums.txt": table(live.music.albums.map((album) => [album.plays, `${album.title}, ${album.artist}`])),
    ".hidden": `Not everything here is in \`help\`.

In this shell: fortune, btw, mint, windows, moon, rustc, emacs, cmatrix, spice
On the page:   up up down down left right left right b a
Somewhere:     rm -rf /
`,
    ".commits": live.commits
      .map((commit) => `${commit.sha}\t${date(commit.date)}\t${commit.repo}\t${commit.message}`)
      .join("\n") + "\n",
  };
  // The first address in a file is where `open` goes.
  const here = (path: string) => new URL(path, "https://www.atalariq.dev").href;
  for (const work of await works())
    files[`works/${work.id}.md`] = doc(
      work.name,
      "",
      work.study ? here(work.url) : "",
      work.summary,
      `Made with ${work.stack.join(", ")}`,
      Object.entries(work.links).map(([name, url]) => `${name}: ${url}`).join("\n"),
      work.entry.body?.trim() ?? "",
    );
  for (const { id, data: job, body } of await experiences())
    files[`experiences/${id}.md`] = doc(
      job.what,
      "",
      [job.role, job.place, job.when].filter(Boolean).join(", "),
      body!.trim(),
      Object.entries(job.links).map(([name, url]) => `${name}: ${url}`).join("\n"),
    );
  for (const { id, data } of await creations())
    if (data.photo) files[`creations/${id}.md`] = doc(data.title, "", data.kind, data.alt, data.url ? here(data.url) : "");
  for (const piece of await writing())
    files[`writing/${piece.entry.id}.md`] = doc(piece.title, "", `${piece.name}, ${date(piece.date)}`, here(piece.path), piece.entry.body!.trim());
  return new Response(JSON.stringify(files), { headers: { "Content-Type": "application/json" } });
}
