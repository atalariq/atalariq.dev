// Fail-safe 3-way two-way CLI sync between local Markdown (`src/works`,
// `src/experiences`, `src/writing`) and PocketBase (`works`, `journey`, `journal`).
//
// Safety invariants:
//   - Unpublished CMS drafts (`published = false`) are NEVER pulled into this
//     public repository unless a local file for that slug already exists.
//   - Both normalized frontmatter metadata and Markdown body are hashed so
//     title/summary/tag/published edits sync and detect conflicts cleanly.
//   - Two-sided edits halt with exit code 2 unless --prefer-local or
//     --prefer-remote is explicitly specified.
//
// Usage:
//   bun run sync                    # safe 3-way sync; halts on two-sided conflict
//   bun run sync --prefer-local     # resolve conflicts using local Markdown
//   bun run sync --prefer-remote    # resolve conflicts using PocketBase
//   bun run sync --dry              # preview actions without writing
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, extname, join, resolve } from "node:path";

export const hashContent = (value) => createHash("sha256").update(value.replace(/\r\n/g, "\n")).digest("hex");

function sortValue(value) {
  if (Array.isArray(value)) return value.map(sortValue);
  if (value && typeof value === "object" && !(value instanceof Date)) {
    const out = {};
    for (const key of Object.keys(value).sort()) {
      const v = value[key];
      if (v === undefined || v === null || v === "") continue;
      if (Array.isArray(v) && v.length === 0) continue;
      if (typeof v === "object" && !Array.isArray(v) && !(v instanceof Date) && Object.keys(v).length === 0) continue;
      out[key] = sortValue(v);
    }
    return out;
  }
  return value instanceof Date ? value.toISOString().slice(0, 10) : value;
}

export function hashRecord(metadata, body) {
  const canonical = JSON.stringify({
    meta: sortValue(metadata),
    body: String(body ?? "").replace(/\r\n/g, "\n").trim(),
  });
  return hashContent(canonical);
}

export function parseMarkdownFile(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { data: {}, body: raw.trim() };
  return { data: Bun.YAML.parse(match[1]) ?? {}, body: match[2].trim() };
}

export function serializeMarkdownFile(data, body) {
  const clean = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined && v !== null && v !== ""));
  const yaml = Bun.YAML.stringify(clean).trimEnd();
  return `---\n${yaml}\n---\n\n${body.trim()}\n`;
}

/**
 * Pure 3-way decision function: given base, local, and remote hashes, returns
 * the action to take without silently overwriting concurrent edits.
 */
export function decideSyncAction({ base, local, remote, remotePublished = true, prefer = "none" }) {
  if (!local && remote && !remotePublished) return "skip_unpublished";
  if (local === remote) return "noop";
  if (local && !remote) return "push";
  if (!local && remote) return "pull";
  if (base && local === base && remote !== base) return "pull";
  if (base && remote === base && local !== base) return "push";
  if (prefer === "local") return "push";
  if (prefer === "remote") return "pull";
  return "conflict";
}

const isoDay = (v) => (v ? new Date(v).toISOString().slice(0, 10) : undefined);

export const SYNC_TARGETS = [
  {
    collection: "journal",
    dir: "src/writing",
    normalizeMeta: (d) => ({
      title: d.title ?? "",
      summary: d.summary ?? "",
      date: isoDay(d.date),
      updated: isoDay("updated_at" in d ? d.updated_at : d.updated),
      kind: d.kind ?? "note",
      lang: d.lang ?? "id",
      tags: d.tags ?? [],
      also: d.also ?? {},
      published: d.published ?? true,
    }),
    toRemote: (slug, data, body, hash) => ({
      slug,
      title: data.title,
      summary: data.summary,
      date: new Date(data.date).toISOString(),
      updated_at: data.updated ? new Date(data.updated).toISOString() : "",
      kind: data.kind,
      lang: data.lang ?? "id",
      tags: data.tags ?? [],
      also: data.also ?? {},
      body,
      published: data.published ?? true,
      content_hash: hash,
    }),
    fromRemote: (r) => ({
      data: {
        title: r.title,
        summary: r.summary,
        date: String(r.date).slice(0, 10),
        updated: r.updated_at ? String(r.updated_at).slice(0, 10) : undefined,
        kind: r.kind,
        lang: r.lang,
        tags: r.tags?.length ? r.tags : undefined,
        also: r.also && Object.keys(r.also).length ? r.also : undefined,
        published: r.published === false ? false : undefined,
      },
      body: (r.body ?? "").trim(),
    }),
  },
  {
    collection: "journey",
    dir: "src/experiences",
    normalizeMeta: (d) => ({
      order: d.order ?? 0,
      place: d.place ?? "",
      when: d.when ?? "",
      what: d.what ?? "",
      role: d.role ?? "",
      links: d.links ?? {},
      alt: d.alt ?? "",
      published: d.published ?? true,
    }),
    toRemote: (slug, data, body, hash) => ({
      slug,
      order: data.order,
      place: data.place,
      when: data.when ?? "",
      what: data.what,
      role: data.role,
      links: data.links ?? {},
      body,
      alt: data.alt ?? "",
      published: data.published ?? true,
      content_hash: hash,
    }),
    fromRemote: (r) => ({
      data: {
        order: r.order,
        place: r.place,
        when: r.when || undefined,
        what: r.what,
        role: r.role,
        links: r.links && Object.keys(r.links).length ? r.links : undefined,
        alt: r.alt || undefined,
        published: r.published === false ? false : undefined,
      },
      body: (r.body ?? "").trim(),
    }),
  },
  {
    collection: "works",
    dir: "src/works",
    normalizeMeta: (d) => ({
      name: d.name ?? "",
      order: d.order ?? 0,
      year: d.year ?? 0,
      tone: d.tone ?? "text",
      summary: d.summary ?? "",
      stack: d.stack ?? [],
      since: d.since ?? "",
      numbers: d.numbers ?? [],
      links: d.links ?? {},
      published: d.published ?? true,
    }),
    toRemote: (slug, data, body, hash) => ({
      slug,
      name: data.name,
      order: data.order,
      year: data.year,
      tone: data.tone,
      summary: data.summary,
      stack: data.stack ?? [],
      since: data.since ?? "",
      numbers: data.numbers ?? [],
      links: data.links ?? {},
      body,
      published: data.published ?? true,
      content_hash: hash,
    }),
    fromRemote: (r) => ({
      data: {
        name: r.name,
        order: r.order,
        year: r.year,
        tone: r.tone,
        summary: r.summary,
        stack: r.stack ?? [],
        since: r.since || undefined,
        numbers: r.numbers?.length ? r.numbers : undefined,
        links: r.links ?? {},
        published: r.published === false ? false : undefined,
      },
      body: (r.body ?? "").trim(),
    }),
  },
];

export async function runSync({
  cmsUrl,
  assetsUrl,
  email,
  password,
  rootDir = process.cwd(),
  stateFile = join(rootDir, ".sync-state.json"),
  prefer = "none",
  dry = false,
  targets = SYNC_TARGETS,
}) {
  const baseUrl = cmsUrl.replace(/\/$/, "");
  const effectiveAssetsUrl = (assetsUrl ?? `${baseUrl}/api/files`).replace(/\/$/, "");
  const authRes = await fetch(`${baseUrl}/api/collections/_superusers/auth-with-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identity: email, password }),
  });
  if (!authRes.ok) throw new Error(`Auth failed (${authRes.status}): ${await authRes.text()}`);
  const { token } = await authRes.json();

  const pb = async (method, path, body, isForm = false) => {
    const headers = { Authorization: `Bearer ${token}` };
    if (!isForm) headers["Content-Type"] = "application/json";
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: isForm ? body : body !== undefined ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) throw new Error(`${method} ${path} failed (${res.status}): ${await res.text()}`);
    return res.json();
  };

  const listAll = async (collection) => {
    const items = [];
    for (let page = 1; page <= 20; page++) {
      const res = await pb("GET", `/api/collections/${collection}/records?perPage=200&page=${page}`);
      items.push(...res.items);
      if (page >= (res.totalPages || 1)) break;
    }
    return items;
  };

  // Load existing media records once so relative ./img/... links match seeded URLs.
  const mediaBySlug = new Map((await listAll("media")).map((m) => [m.slug, m]));

  const resolveInlineImages = async (mdDir, prefix, body, uploadMissing) => {
    let out = body;
    for (const match of [...body.matchAll(/!\[([^\]]*)\]\((\.\/[^)]+)\)/g)]) {
      const [full, alt, rel] = match;
      const abs = resolve(mdDir, rel);
      if (!existsSync(abs)) continue;
      const mediaSlug = `${prefix}-${basename(rel, extname(rel))}`.toLowerCase().replace(/[^a-z0-9-]+/g, "-");
      let rec = mediaBySlug.get(mediaSlug);
      if (!rec && uploadMissing) {
        const bytes = readFileSync(abs);
        const ext = extname(abs).toLowerCase();
        const mime = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp" }[ext] ?? "application/octet-stream";
        const form = new FormData();
        form.set("slug", mediaSlug);
        form.set("alt", alt);
        form.set("published", "true");
        form.set("image", new File([bytes], basename(abs), { type: mime }));
        rec = await pb("POST", "/api/collections/media/records", form, true);
        mediaBySlug.set(mediaSlug, rec);
      }
      if (rec) {
        const url = `${effectiveAssetsUrl}/${rec.collectionId}/${rec.id}/${rec.image}`;
        out = out.replace(full, `![${alt}](${url})`);
      }
    }
    return out;
  };

  const state = existsSync(stateFile) ? JSON.parse(readFileSync(stateFile, "utf8")) : { hashes: {} };
  const summary = { pushed: [], pulled: [], conflicts: [], noop: [], skipped: [] };

  for (const target of targets) {
    const dir = join(rootDir, target.dir);
    mkdirSync(dir, { recursive: true });
    const mediaPrefix = target.collection === "works" ? "work" : target.collection;

    const localFiles = new Map();
    for (const file of readdirSync(dir).filter((f) => f.endsWith(".md"))) {
      const slug = file.slice(0, -3);
      const parsed = parseMarkdownFile(readFileSync(join(dir, file), "utf8"));
      const resolvedBody = await resolveInlineImages(dir, `${mediaPrefix}-${slug}`, parsed.body, false);
      const normMeta = target.normalizeMeta(parsed.data);
      localFiles.set(slug, { ...parsed, resolvedBody, normMeta, hash: hashRecord(normMeta, resolvedBody) });
    }

    const remoteRecords = new Map();
    for (const rec of await listAll(target.collection)) {
      const remoteNorm = target.normalizeMeta(rec);
      const remoteBody = (rec.body ?? "").trim();
      remoteRecords.set(rec.slug, { rec, hash: hashRecord(remoteNorm, remoteBody) });
    }

    const allSlugs = new Set([...localFiles.keys(), ...remoteRecords.keys()]);
    for (const slug of [...allSlugs].sort()) {
      const key = `${target.collection}:${slug}`;
      const local = localFiles.get(slug);
      const remote = remoteRecords.get(slug);
      const action = decideSyncAction({
        base: state.hashes[key],
        local: local?.hash,
        remote: remote?.hash,
        remotePublished: remote ? Boolean(remote.rec.published) : true,
        prefer,
      });

      if (action === "skip_unpublished") {
        summary.skipped.push(key);
        continue;
      }
      if (action === "noop") {
        if (local) state.hashes[key] = local.hash;
        summary.noop.push(key);
        continue;
      }
      if (action === "conflict") {
        summary.conflicts.push({
          key,
          localPreview: `${JSON.stringify(local.normMeta)}\n${local.resolvedBody.slice(0, 120)}`,
          remotePreview: `${JSON.stringify(target.normalizeMeta(remote.rec))}\n${(remote.rec.body ?? "").slice(0, 120)}`,
        });
        continue;
      }
      if (action === "push") {
        summary.pushed.push(key);
        if (!dry) {
          const uploadBody = await resolveInlineImages(dir, `${mediaPrefix}-${slug}`, local.body, true);
          const nextHash = hashRecord(local.normMeta, uploadBody);
          const payload = target.toRemote(slug, local.data, uploadBody, nextHash);
          if (remote) await pb("PATCH", `/api/collections/${target.collection}/records/${remote.rec.id}`, payload);
          else await pb("POST", `/api/collections/${target.collection}/records`, payload);
          state.hashes[key] = nextHash;
        }
      } else if (action === "pull") {
        summary.pulled.push(key);
        if (!dry) {
          const { data, body } = target.fromRemote(remote.rec);
          if (target.collection === "works" && local?.data?.gallery) data.gallery = local.data.gallery;
          writeFileSync(join(dir, `${slug}.md`), serializeMarkdownFile(data, body));
          state.hashes[key] = remote.hash;
        }
      }
    }
  }

  if (!dry && summary.conflicts.length === 0) {
    writeFileSync(stateFile, JSON.stringify(state, null, 2) + "\n");
  }
  return summary;
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const dry = args.includes("--dry");
  const prefer = args.includes("--prefer-local") ? "local" : args.includes("--prefer-remote") ? "remote" : "none";
  const cmsUrl = process.env.CMS_URL;
  const assetsUrl = process.env.ASSETS_URL;
  const email = process.env.CMS_ADMIN_EMAIL;
  const password = process.env.CMS_ADMIN_PASSWORD;
  if (!cmsUrl || !email || !password) {
    console.error("Set CMS_URL, CMS_ADMIN_EMAIL, and CMS_ADMIN_PASSWORD (e.g. via .env.cms) to run sync.");
    process.exit(1);
  }
  const res = await runSync({ cmsUrl, assetsUrl, email, password, prefer, dry });
  console.log(
    `Sync ${dry ? "(dry) " : ""}done: pushed=${res.pushed.length} pulled=${res.pulled.length} noop=${res.noop.length} skipped=${res.skipped.length} conflicts=${res.conflicts.length}`,
  );
  if (res.conflicts.length > 0) {
    for (const c of res.conflicts) {
      console.error(`\nCONFLICT ${c.key}\n  local : ${c.localPreview}\n  remote: ${c.remotePreview}`);
    }
    console.error("\nRe-run with --prefer-local or --prefer-remote to resolve.");
    process.exit(2);
  }
}
