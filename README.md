> Live at [`atalariq.dev`](https://atalariq.dev)

# atalariq.dev

My homepage and everything on it. [Astro](https://astro.build) builds the
homepage. The older pages are plain HTML in `public/` and ship unchanged.

## Structure

| Path | What it holds |
| --- | --- |
| `src/writing/*.md` | Everything I write in public: essays, rants, notes, research, learning logs, a diary. `kind:` says which. |
| `src/works/*.md` | One project per file. With text under the frontmatter it also gets a page, a case study. `order` sets its place. |
| `src/experiences/*.md` | One role per file. The highest `order` comes first. |
| `src/creations/*.md` | The gallery. A file without `photo:` is an empty frame. |
| `src/content.config.ts` | The fields those four folders accept. A wrong or missing one fails the build. |
| `src/data/site.ts` | The name, the pitch, the sections and their colours, the social links |
| `src/data/live.json`, `public/posters/`, `public/covers/` | Snapshot of films, music and commits, written by `bun run data` |
| `src/pages/index.astro`, `src/styles/home.css`, `src/scripts/home.js` | Homepage. The letters of the name are partitions. On a wide screen with a mouse, scrolling plays how Windows was lost; everywhere else the story is text. |
| `src/scripts/letters.js` | The name in 3D, with [three.js](https://threejs.org). Loads after the page, and only with a graphics card. |
| `src/scripts/frame.js`, `src/styles/status.css` | Around every page: the block cursor, the status line, the keys, the terminal behind `:`, the favicon |
| `src/scripts/eggs.js` | No comment |
| `src/components/Bar.astro` | The navigation. Below 64rem it becomes a menu that fills the screen. |
| `src/terminal/` | The terminal: `line.ts` (typing), `shell.ts` (bash and its own commands), `vim.ts`, and `view.ts`, which puts them on an xterm.js screen |
| `src/pages/terminal/files.json.ts` | The terminal's home directory, built from the same files as the pages |
| `scripts/headers.mjs` | Writes the security headers after each build, with a hash of every inline script |
| `public/lab/<name>/` | One interactive scene per folder |
| `public/tokens/`, `public/components/`, `public/assets/` | The files that pages share |
| `public/personal-picks/`, `public/PPW1/` | Redirects for sites that moved |

This repository is public, so everything in these folders is too, drafts included.
Private notes stay in another place.

Only `transform` and `opacity` may change while the page scrolls. Anything that
moves other things makes the browser lay the page out on every frame, and that
shows as jitter.

`public/tokens/base.css` and `public/components/wana.css` are copies from the
wana design system. Change them there, then copy them again.

`public/_redirects` sends `/wana/` and the other project sites to
`atalariq.github.io`. A new page must not use one of those names.

## Develop

- First run: `bun install`
- Serve locally: `bun run dev`
- Refresh the films, music and commits: `bun run data`. It reads public
  sources only. A source that fails keeps its last snapshot.
- Unit tests: `bun test`
- E2E tests: `bun run build`, then `bun run test:e2e`. Playwright serves `dist/`
  on port 4321, with the security headers of the real site, and uses the system
  Chrome. If Chrome is not at its usual path,
  set `CHROME_PATH`.
- Redraw the link preview after changing the homepage's opening:
  `bun scripts/og.mjs http://localhost:4321/` while `bun run preview` runs

The terminal is a real shell ([just-bash](https://github.com/vercel-labs/just-bash))
on a real emulator ([xterm.js](https://xtermjs.org)). Both load only when the
terminal is about to be seen. Nothing typed there leaves the browser.

## Write and publish

1. `bun run new rant "The title"` makes the file and prints its name. The kinds
   are `essay`, `rant`, `note`, `research`, `log` and `diary`. Add `--en` when the
   text is in English.
2. Write the text and one line of `summary`. The build stops while it is empty.
   Pictures go in `src/writing/img/`.
3. Run `bun run publish`. It builds the site, lists the pages that appear or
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
