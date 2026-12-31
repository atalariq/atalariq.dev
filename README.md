> Live at [`atalariq.dev`](https://atalariq.dev)

# atalariq.dev

My homepage and everything on it. [Astro](https://astro.build) builds the
homepage. The older pages are plain HTML in `public/` and ship unchanged.

## Structure

| Path | What it holds |
| --- | --- |
| `src/data/site.ts` | What the site says: partitions, experience, links, gallery. Edit this first. |
| `src/work/*.md`, `src/work/img/` | One case study per file. `order` sets its place, and the first picture is also the one on the homepage. |
| `src/pages/index.astro` | Homepage. The letters of the name are the partitions; scrolling erases Windows and brings them back as sections. Readable without JavaScript. |
| `src/styles/home.css`, `src/scripts/home.js` | The script turns scroll and pointer positions into CSS custom properties. The stylesheet decides what they look like. [Lenis](https://lenis.dev) smooths the wheel. |
| `src/scripts/letters.js` | The name in 3D, with [three.js](https://threejs.org). Loads after the page. Without WebGL, or with reduced motion, the flat letters stay. |
| `src/components/Carousel.astro` | A row of cards that scrolls sideways |
| `src/terminal/` | The terminal: `line.ts` (typing), `shell.ts` (bash and its own commands), `vim.ts`, and `view.ts`, which puts them on an xterm.js screen |
| `src/pages/terminal/files.json.ts` | The terminal's home directory, built from the same data as the homepage |
| `src/data/live.json`, `public/posters/`, `public/covers/` | Snapshot of films, music, articles, commits and skill names, written by `bun run data` |
| `src/pages/writing/`, `src/components/Post.astro`, `src/styles/post.css` | The list of all writing, and the page of one note or journal entry |
| `src/content/` | Links to the private Grimoire vault. Ignored by git: never commit it. |
| `public/lab/<name>/` | One interactive scene per folder |
| `public/tokens/`, `public/components/`, `public/assets/` | The files that pages share |
| `public/personal-picks/`, `public/PPW1/` | Redirects for sites that moved |

`public/tokens/base.css` and `public/components/wana.css` are copies from the
wana design system. Change them there, then copy them again.

`public/_redirects` sends `/wana/` and the other project sites to
`atalariq.github.io`. A new page must not use one of those names.

## Develop

- First run: `bun install`, then `bun run setup:content` to link the vault
- Serve locally: `bun run dev`
- Refresh the films, music, articles, commits and skill names: `bun run data`. It reads public
  sources only. A source that fails keeps its last snapshot.
- Unit tests: `bun test`
- `bun run build` also fails when the build holds an image, a sentence or a page
  from a note that is not marked `publish: true`, or misses a published one
- E2E tests: `bun run build`, then `bun run test:e2e`. Playwright serves `dist/`
  on port 4321 and uses the system Chrome. If Chrome is not at its usual path,
  set `CHROME_PATH`.
- Redraw the link preview after changing the homepage's opening:
  `bun scripts/og.mjs http://localhost:4321/` while `bun run dev` runs

The terminal is a real shell ([just-bash](https://github.com/vercel-labs/just-bash))
on a real emulator ([xterm.js](https://xtermjs.org)). Both load only when the
terminal is about to be seen. Nothing typed there leaves the browser.

## Publish

1. In the vault, set `publish: true` on a note in `notes/` or `logs/weekly/`.
   Notes in `notes/refs/` never go out. A
   note needs `title`, `date`, `description` and `topic`; a journal entry needs
   `title`, `date` and `summary`. Add `lang: en` when the text is in English.
2. Run `bun run publish`. It builds the site, lists the pages that appear or
   disappear, and asks before it uploads.

`bun run publish --dry` only shows the list. `--fresh` also runs `bun run data`.
The first time, log in with `bunx wrangler login`.

## Move atalariq.dev to Cloudflare

1. Verify `atalariq.dev` in the settings of the GitHub account (Settings, Pages),
   so nobody else can claim it on GitHub during the move.
2. Publish, so that the Pages project holds the complete site.
3. Add `atalariq.dev` and `www.atalariq.dev` to the Pages project, and point the
   DNS records at it. The homepage now comes from Cloudflare.
4. Right after that, remove the custom domain from the GitHub Pages settings of
   this repository, and delete `public/CNAME`. Until you do, GitHub sends
   `atalariq.github.io/wana/` back to `atalariq.dev/wana/`, so the project
   addresses loop.
5. Check every address in `public/_redirects`.
6. Redirect `journey.atalariq.dev/*` to the same path here.
7. Rename this repository.

To go back, restore the custom domain on GitHub and the old DNS records.

## Add a scene

1. Create `public/lab/<name>/` with `index.html`, `style.css`, and `scene.js`.
2. Copy the theme script from `public/lab/link-lama/index.html` into `<head>`,
   then load `../../tokens/base.css`, `../../components/wana.css`, and
   `style.css`.
3. Add a link back to `/`, and link to the scene from the homepage.
4. Add the path to `src/pages/sitemap.xml.ts`.
5. Add `e2e/<name>.e2e.js`.
