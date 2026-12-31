> Live at [`atalariq.dev`](https://atalariq.dev)

# atalariq.dev

My homepage and everything on it — an [Astro 6](https://astro.build) modular
monolith running on Cloudflare Workers, backed by a self-hosted
[PocketBase](https://pocketbase.io) CMS (`cms/`) with Cloudflare R2 media
storage (`assets.atalariq.dev`). Older lab scenes in `public/` ship unchanged.

## Structure

| Path | What it holds |
| --- | --- |
| `cms/` | Custom PocketBase Go binary: schema migrations (10 collections), EXIF-stripping WebP image hook (`libvips`/`magick`), Goldmark + Bluemonday Markdown hook, NixOS module, Litestream & Caddy configs. |
| `src/modules/` | Domain modules (`shared`, `story`, `works`, `journey`, `journal`, `albums`, `feeds`, `now`) with graceful fallback to bundled local Markdown when PocketBase is unreachable. |
| `src/middleware.ts` | Cloudflare Workers middleware: canonical 301/302 redirects (`/writing/*` → `/journal/*`, project sites → `atalariq.github.io`), per-response SHA-256 CSP headers, and edge `stale-while-revalidate` caching. |
| `src/writing/*.md` | Journal source files (`essay`, `rant`, `note`, `research`, `log`, `diary`). Synced two-way with PocketBase via `bun run sync`. |
| `src/works/*.md` | One project per file. Case-study pages live at `/works/<slug>/`. |
| `src/experiences/*.md` | Journey roles (highest `order` first). |
| `src/creations/*.md` | Frames gallery fallback records. |
| `src/data/site.ts` | Site copy, 8-section palette (`Story`, `Works`, `Journey`, `Journal`, `Frames`, `After Hours`, `Now`, `Contact`), and social links. |
| `src/data/live.json`, `public/posters/`, `public/covers/` | Snapshot of films, music and commits written by `bun run data`. |
| `src/pages/index.astro`, `src/styles/home.css`, `src/scripts/home.js` | Homepage with 5-chapter Story scroll choreography, Works, Journey, Journal, Frames, After Hours tabs (`Cinema`, `Sound`, `Library`, `Gaming`, `Trails`, `Cafés`), Now panel, and Contact. |
| `src/scripts/letters.js` | The name in 3D with [three.js](https://threejs.org). Loads after the page when WebGL is available. |
| `src/scripts/frame.js`, `src/styles/status.css` | Block cursor, status line, keyboard shortcuts, and `:` / `` ` `` terminal drawer. |
| `src/components/AlbumGrid.astro` | Shared photo/album grid with accessible `<dialog>` lightbox used by Frames and After Hours. |
| `src/components/NowPanel.astro` | Current focus, location, availability, and recent Letterboxd / ListenBrainz / GitHub activity. |
| `src/terminal/` | In-browser shell (`just-bash`) + `xterm.js` + mini `vim`, available at `/terminal/` and via `:` / `` ` ``. |
| `scripts/seed.mjs`, `scripts/sync.mjs` | Idempotent CMS seed and fail-safe 3-way hash sync between local Markdown and PocketBase. |
| `scripts/headers.mjs` | Writes security headers (`dist/client/_headers`) for static assets. |
| `public/lab/<name>/` | Interactive standalone scenes. |

This repository is public, so everything in these folders is too, drafts included.
Private notes stay in another place.

Only `transform` and `opacity` may change while the page scrolls. Anything that
moves other things makes the browser lay the page out on every frame, and that
shows as jitter.

`public/tokens/base.css` and `public/components/wana.css` are copies from the
wana design system. Change them there, then copy them again.

`src/modules/shared/redirects.ts` sends `/wana/` and the other project sites to
`atalariq.github.io`, and `/writing/*` to `/journal/*`. A new page must not
collide with those paths.

## Develop

- First run: `bun install`
- Serve locally: `bun run dev` (set `CMS_URL` in `.env` or omit it to use local fallback)
- Run CMS locally: `cd cms && go run . serve`
- Seed CMS from local Markdown: `bun run seed`
- Two-way sync Markdown ↔ CMS: `bun run sync` (`--prefer-local` or `--prefer-remote` to resolve conflicts)
- Refresh films, music and commits snapshot: `bun run data`
- Unit tests: `bun test` and `cd cms && go test ./...`
- Build & E2E tests: `bun run build`, then `bun run test:e2e` (runs Playwright against `wrangler dev` on port 4321). Set `CHROME_PATH` if Chromium is at a non-standard path.
- Deploy to Cloudflare Workers: `bun run publish` (`--dry` to preview without deploying)

The terminal is a real shell ([just-bash](https://github.com/vercel-labs/just-bash))
on a real emulator ([xterm.js](https://xtermjs.org)). Both load only when the
terminal is about to be seen. Nothing typed there leaves the browser.

## Write and publish

1. Write from your phone directly in `https://cms.atalariq.dev/_/` (changes appear live within ~60s via edge SWR, no rebuild needed), **or** locally:
2. `bun run new rant "The title"` creates a Markdown file in `src/writing/`. Kinds: `essay`, `rant`, `note`, `research`, `log`, `diary`. Add `--en` for English.
3. Push local changes to PocketBase with `bun run sync`.
4. To deploy site code changes, run `bun run publish` (`wrangler deploy`).

## Add a scene

1. Create `public/lab/<name>/` with `index.html`, `style.css`, and `scene.js`.
2. Copy the theme script from `public/lab/link-lama/index.html` into `<head>`,
   then load `../../tokens/base.css`, `../../components/wana.css`, and
   `style.css`.
3. Add a link back to `/`, and link to the scene from the homepage.
4. Add the path to `src/pages/sitemap.xml.ts`.
5. Add `e2e/<name>.e2e.js`.
