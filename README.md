> Live at [`atalariq.dev`](https://atalariq.dev)

# atalariq.dev

My homepage and everything on it. [Astro](https://astro.build) builds the
homepage. The older pages are plain HTML in `public/` and ship unchanged.

## Structure

| Path | What it holds |
| --- | --- |
| `src/data/site.ts` | What the site says: partitions, works, experience, links, gallery. Edit this first. |
| `src/pages/index.astro` | Homepage. The letters of the name are the partitions; scrolling erases Windows and brings them back as sections. Readable without JavaScript. |
| `src/styles/home.css`, `src/scripts/home.js` | The script turns scroll and pointer positions into CSS custom properties. The stylesheet decides what they look like. |
| `src/terminal/` | The terminal: `line.ts` (typing), `shell.ts` (bash and its own commands), `vim.ts`, and `view.ts`, which puts them on an xterm.js screen |
| `src/pages/terminal/files.json.ts` | The terminal's home directory, built from the same data as the homepage |
| `src/data/live.json`, `public/posters/`, `public/covers/` | Snapshot of films, music, articles, commits and skill names, written by `bun run data` |
| `src/content/` | Links to the private Grimoire vault. Ignored by git: never commit it. |
| `public/lab/<name>/` | One interactive scene per folder |
| `public/tokens/`, `public/components/`, `public/assets/` | The files that pages share |
| `public/personal-picks/`, `public/PPW1/` | Redirects for sites that moved |

`public/tokens/base.css` and `public/components/wana.css` are copies from the
wana design system. Change them there, then copy them again.

Other repositories publish under the same domain: `/wana/`, for example, is the
Pages site of `atalariq/wana`. Do not give a folder here the name of a
repository that has its own Pages site.

## Develop

- First run: `bun install`, then `bun run setup:content` to link the vault
- Serve locally: `bun run dev`
- Refresh the films, music, articles, commits and skill names: `bun run data`. It reads public
  sources only. A source that fails keeps its last snapshot.
- Unit tests: `bun test`
- `bun run build` also fails when the build holds an image or a sentence from a
  note that is not marked `publish: true`
- E2E tests: `bun run build`, then `bun run test:e2e`. Playwright serves `dist/`
  on port 4321 and uses the system Chrome. If Chrome is not at its usual path,
  set `CHROME_PATH`.
- Redraw the link preview after changing the homepage's opening:
  `bun scripts/og.mjs http://localhost:4321/` while `bun run dev` runs

The terminal is a real shell ([just-bash](https://github.com/vercel-labs/just-bash))
on a real emulator ([xterm.js](https://xtermjs.org)). Both load only when the
terminal is about to be seen. Nothing typed there leaves the browser.

## Add a scene

1. Create `public/lab/<name>/` with `index.html`, `style.css`, and `scene.js`.
2. Copy the theme script from `public/lab/link-lama/index.html` into `<head>`,
   then load `../../tokens/base.css`, `../../components/wana.css`, and
   `style.css`.
3. Add a link back to `/`, and link to the scene from the homepage.
4. Add the URL to `public/sitemap.xml`.
5. Add `e2e/<name>.e2e.js`.
