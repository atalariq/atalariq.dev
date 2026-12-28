> Live at [`atalariq.dev`](https://atalariq.dev)

# atalariq.github.io

A personal portfolio. Pure static site: HTML + CSS + native ES modules, no
framework, no bundler.

## Structure

| Path | What it holds |
| --- | --- |
| `index.html`, `home.css`, `home.js` | Homepage: an installer whose disk becomes the map of the page. Readable without JavaScript. |
| `terminal/` | The terminal-UI portfolio, served at `/terminal/` |
| `lab/<name>/` | One interactive scene per folder |
| `tokens/`, `components/`, `assets/` | The only files that pages share |
| `personal-picks/`, `PPW1/` | Redirects for sites that moved |

`tokens/base.css` and `components/wana.css` are copies from the wana design
system. Change them there, then copy them again.

Other repositories publish under the same domain: `/wana/`, for example, is the
Pages site of `atalariq/wana`. Do not give a folder here the name of a
repository that has its own Pages site.

## Develop

- Serve locally: `bun run dev` (the site uses ES modules — it must be served
  over HTTP, not opened as a `file://` path)
- Run unit tests: `bun test`
- Run E2E tests: `bun run test:e2e` (Playwright against the real site at
  desktop + mobile viewports; uses the system Chrome, no browser download).
  If Chrome is not at its usual path, set `CHROME_PATH` to a Chromium-based
  browser binary. Port 4321 must be free.
- Redraw the link preview after changing the homepage's opening: serve the site,
  then `bun scripts/og.mjs http://localhost:3000/`

Terminal content lives in `terminal/content.js` — the virtual filesystem tree
plus the prose renderers; `terminal/data.js` holds config. The engine is split
across `terminal.js` (DOM + bootstrap), `commands.js` (command registry),
`filesystem.js` (path resolution), and `terminal-keys.js` (key bindings).

The homepage prompt runs the same commands through `terminal/commands.js`. Its
project list and links are static HTML: when you change them in
`terminal/content.js`, change `index.html` too.

## Add a scene

1. Create `lab/<name>/` with `index.html`, `style.css`, and `scene.js`.
2. In `index.html`, copy the theme script from `lab/link-lama/index.html` into
   `<head>`, then load `../../tokens/base.css`, `../../components/wana.css`, and
   `style.css`.
3. Add a link back to `/`, and link to the scene from the homepage.
4. Add the URL to `sitemap.xml`.
5. Add `e2e/<name>.e2e.js`.
