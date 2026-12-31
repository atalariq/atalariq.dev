> Live at [`atalariq.dev`](https://atalariq.dev)

# atalariq.dev

My homepage and everything on it. [Astro](https://astro.build) builds the
homepage. The older pages are plain HTML in `public/` and ship unchanged.

## Structure

| Path | What it holds |
| --- | --- |
| `src/pages/index.astro` | Homepage: scrolling erases Windows and partitions the disk; each partition opens as a section. Readable without JavaScript. |
| `src/styles/home.css`, `src/scripts/home.js` | The script turns scroll positions into CSS custom properties. The stylesheet decides what they look like. |
| `src/data/live.json`, `public/posters/` | Snapshot of films, commits and skill names, written by `bun run data` |
| `src/content/` | Links to the private Grimoire vault. Ignored by git: never commit it. |
| `public/terminal/` | The terminal-UI portfolio, served at `/terminal/` |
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
- Refresh the films, commits and skill names: `bun run data`. It reads public
  sources only. A source that fails keeps its last snapshot.
- Unit tests: `bun test`
- `bun run build` also fails when the build holds an image or a sentence from a
  note that is not marked `publish: true`
- E2E tests: `bun run build`, then `bun run test:e2e`. Playwright serves `dist/`
  on port 4321 and uses the system Chrome. If Chrome is not at its usual path,
  set `CHROME_PATH`.
- Redraw the link preview after changing the homepage's opening:
  `bun scripts/og.mjs http://localhost:4321/` while `bun run dev` runs

Terminal content lives in `public/terminal/content.js`: the virtual filesystem
and the prose. The homepage prompt runs the same commands.

## Add a scene

1. Create `public/lab/<name>/` with `index.html`, `style.css`, and `scene.js`.
2. Copy the theme script from `public/lab/link-lama/index.html` into `<head>`,
   then load `../../tokens/base.css`, `../../components/wana.css`, and
   `style.css`.
3. Add a link back to `/`, and link to the scene from the homepage.
4. Add the URL to `public/sitemap.xml`.
5. Add `e2e/<name>.e2e.js`.
