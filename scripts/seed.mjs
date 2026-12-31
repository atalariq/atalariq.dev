// Idempotent seed script: imports local Markdown & images (`src/works`,
// `src/experiences`, `src/writing`, `src/creations`), initial 5-chapter
// `story_chapters`, and `now_status` into PocketBase CMS.
// Usage: CMS_URL=http://127.0.0.1:8090 CMS_ADMIN_EMAIL=... CMS_ADMIN_PASSWORD=... bun scripts/seed.mjs
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { basename, dirname, extname, join, resolve } from "node:path";
import { DEFAULT_NOW } from "../src/modules/now/index.ts";
import { DEFAULT_STORY } from "../src/modules/story/index.ts";

const CMS_URL = (process.env.CMS_URL ?? "http://127.0.0.1:8090").replace(/\/$/, "");
const ASSETS_URL = (process.env.ASSETS_URL ?? `${CMS_URL}/api/files`).replace(/\/$/, "");
const EMAIL = process.env.CMS_ADMIN_EMAIL ?? "";
const PASSWORD = process.env.CMS_ADMIN_PASSWORD ?? "";

if (!EMAIL || !PASSWORD) {
  console.error("Set CMS_ADMIN_EMAIL and CMS_ADMIN_PASSWORD (e.g. via .env) before running seed.");
  process.exit(1);
}

const hash = (text) => createHash("sha256").update(text).digest("hex");

function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { data: {}, body: raw.trim() };
  const [, yamlText, body] = match;
  // Use Bun's built-in YAML parser when available, else simple parser.
  const data = Bun.YAML.parse(yamlText) ?? {};
  return { data, body: body.trim() };
}

async function auth() {
  const res = await fetch(`${CMS_URL}/api/collections/_superusers/auth-with-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identity: EMAIL, password: PASSWORD }),
  });
  if (!res.ok) throw new Error(`PocketBase auth failed (${res.status}): ${await res.text()}`);
  return (await res.json()).token;
}

async function pb(token, method, path, body, isForm = false) {
  const headers = { Authorization: `Bearer ${token}` };
  if (!isForm) headers["Content-Type"] = "application/json";
  const res = await fetch(`${CMS_URL}${path}`, {
    method,
    headers,
    body: isForm ? body : body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`${method} ${path} failed (${res.status}): ${await res.text()}`);
  return res.status === 204 ? null : res.json();
}

async function findBy(token, collection, filter) {
  const res = await pb(token, "GET", `/api/collections/${collection}/records?filter=${encodeURIComponent(filter)}&perPage=1`);
  return res.items[0] ?? null;
}

async function upsertBySlug(token, collection, slug, payload) {
  const existing = await findBy(token, collection, `slug="${slug}"`);
  if (existing) return pb(token, "PATCH", `/api/collections/${collection}/records/${existing.id}`, payload);
  return pb(token, "POST", `/api/collections/${collection}/records`, { slug, ...payload });
}

function fileBlob(filePath) {
  const bytes = readFileSync(filePath);
  const ext = extname(filePath).toLowerCase();
  const mime = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp" }[ext] ?? "application/octet-stream";
  return new File([bytes], basename(filePath), { type: mime });
}

async function uploadInlineMedia(token, slug, filePath, alt = "") {
  const existing = await findBy(token, "media", `slug="${slug}"`);
  if (existing) return `${ASSETS_URL}/${existing.collectionId}/${existing.id}/${existing.image}`;
  const form = new FormData();
  form.set("slug", slug);
  form.set("alt", alt);
  form.set("published", "true");
  form.set("image", fileBlob(filePath));
  const rec = await pb(token, "POST", "/api/collections/media/records", form, true);
  return `${ASSETS_URL}/${rec.collectionId}/${rec.id}/${rec.image}`;
}

async function rewriteInlineImages(token, mdDir, prefix, body) {
  let out = body;
  for (const match of [...body.matchAll(/!\[([^\]]*)\]\((\.\/[^)]+)\)/g)]) {
    const [full, alt, rel] = match;
    const abs = resolve(mdDir, rel);
    if (!existsSync(abs)) continue;
    const mediaSlug = `${prefix}-${basename(rel, extname(rel))}`.toLowerCase().replace(/[^a-z0-9-]+/g, "-");
    const url = await uploadInlineMedia(token, mediaSlug, abs, alt);
    out = out.replace(full, `![${alt}](${url})`);
  }
  return out;
}

const token = await auth();
console.log(`Authenticated against ${CMS_URL}`);

// 1. Story chapters
for (const ch of DEFAULT_STORY) {
  const existing = await findBy(token, "story_chapters", `era="${ch.era}"`);
  const payload = { order: ch.order, era: ch.era, title: ch.title, body: ch.body, windows_share: ch.windowsShare, published: true };
  if (existing) await pb(token, "PATCH", `/api/collections/story_chapters/records/${existing.id}`, payload);
  else await pb(token, "POST", "/api/collections/story_chapters/records", payload);
}
console.log(`story_chapters: ${DEFAULT_STORY.length}`);

// 2. Now status
const nowList = await pb(token, "GET", "/api/collections/now_status/records?perPage=1");
const nowPayload = {
  headline: DEFAULT_NOW.headline,
  focus_items: DEFAULT_NOW.focusItems,
  location: DEFAULT_NOW.location,
  availability: DEFAULT_NOW.availability,
  updated_at: DEFAULT_NOW.updatedAt,
};
if (nowList.items[0]) await pb(token, "PATCH", `/api/collections/now_status/records/${nowList.items[0].id}`, nowPayload);
else await pb(token, "POST", "/api/collections/now_status/records", nowPayload);
console.log("now_status: ok");

// 3. Works + case study galleries
const workFiles = readdirSync("src/works").filter((f) => f.endsWith(".md"));
for (const file of workFiles) {
  const slug = file.slice(0, -3);
  const { data, body } = parseFrontmatter(readFileSync(join("src/works", file), "utf8"));
  const rewritten = await rewriteInlineImages(token, "src/works", `work-${slug}`, body);
  const workRec = await upsertBySlug(token, "works", slug, {
    name: data.name,
    order: data.order,
    year: data.year,
    tone: data.tone,
    summary: data.summary,
    stack: data.stack ?? [],
    since: data.since ?? "",
    numbers: data.numbers ?? [],
    links: data.links ?? {},
    body: rewritten,
    published: true,
    content_hash: hash(rewritten),
  });

  const shots = Array.isArray(data.gallery) ? data.gallery : [];
  if (shots.length > 0) {
    const albumSlug = `work-${slug}`;
    const albumRec = await upsertBySlug(token, "albums", albumSlug, {
      title: `${data.name} screenshots`,
      space: "works",
      work_id: workRec.id,
      order: data.order,
      published: true,
    });
    const existingPhotos = await pb(token, "GET", `/api/collections/photos/records?filter=${encodeURIComponent(`album_id="${albumRec.id}"`)}&perPage=100`);
    if (existingPhotos.items.length === 0) {
      for (let i = 0; i < shots.length; i++) {
        const shot = shots[i];
        const abs = resolve("src/works", shot.src);
        if (!existsSync(abs)) continue;
        const form = new FormData();
        form.set("album_id", albumRec.id);
        form.set("image", fileBlob(abs));
        form.set("alt", shot.alt ?? "");
        form.set("caption", shot.caption ?? "");
        form.set("order", String(i));
        await pb(token, "POST", "/api/collections/photos/records", form, true);
      }
    }
  }
}
console.log(`works: ${workFiles.length}`);

// 4. Journey (experiences)
const expFiles = readdirSync("src/experiences").filter((f) => f.endsWith(".md"));
for (const file of expFiles) {
  const slug = file.slice(0, -3);
  const { data, body } = parseFrontmatter(readFileSync(join("src/experiences", file), "utf8"));
  await upsertBySlug(token, "journey", slug, {
    order: data.order,
    place: data.place,
    when: data.when ?? "",
    what: data.what,
    role: data.role,
    links: data.links ?? {},
    body,
    alt: data.alt ?? "",
    published: true,
    content_hash: hash(body),
  });
}
console.log(`journey: ${expFiles.length}`);

// 5. Journal (writing)
const postFiles = readdirSync("src/writing").filter((f) => f.endsWith(".md"));
for (const file of postFiles) {
  const slug = file.slice(0, -3);
  const { data, body } = parseFrontmatter(readFileSync(join("src/writing", file), "utf8"));
  const rewritten = await rewriteInlineImages(token, "src/writing", `journal-${slug}`, body);
  await upsertBySlug(token, "journal", slug, {
    title: data.title,
    summary: data.summary,
    date: new Date(data.date).toISOString(),
    updated_at: data.updated ? new Date(data.updated).toISOString() : "",
    kind: data.kind,
    lang: data.lang ?? "id",
    tags: data.tags ?? [],
    also: data.also ?? {},
    body: rewritten,
    published: true,
    content_hash: hash(rewritten),
  });
}
console.log(`journal: ${postFiles.length}`);

// 6. Frames (creations)
const frameFiles = readdirSync("src/creations").filter((f) => f.endsWith(".md"));
for (const file of frameFiles) {
  const slug = file.slice(0, -3);
  const { data } = parseFrontmatter(readFileSync(join("src/creations", file), "utf8"));
  const albumRec = await upsertBySlug(token, "albums", `frame-${slug}`, {
    title: data.title,
    space: "frames",
    caption: data.kind ?? "",
    url: data.url ?? "",
    order: data.order ?? 0,
    published: true,
  });
  if (data.photo) {
    const abs = resolve("src/creations", data.photo);
    const existingPhotos = await pb(token, "GET", `/api/collections/photos/records?filter=${encodeURIComponent(`album_id="${albumRec.id}"`)}&perPage=10`);
    if (existsSync(abs) && existingPhotos.items.length === 0) {
      const form = new FormData();
      form.set("album_id", albumRec.id);
      form.set("image", fileBlob(abs));
      form.set("alt", data.alt ?? "");
      form.set("caption", data.kind ?? "");
      form.set("order", "0");
      await pb(token, "POST", "/api/collections/photos/records", form, true);
    }
  }
}
console.log(`frames: ${frameFiles.length}`);
console.log("Seed complete.");
