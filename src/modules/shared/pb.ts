// Minimal, resilient PocketBase REST client for Cloudflare Workers & Bun.
// Never throws on upstream outage — returns null so domain modules fall back
// cleanly to bundled snapshots.
import { getEnv } from "./env";

export interface PBListResponse<T> {
  page: number;
  perPage: number;
  totalItems: number;
  totalPages: number;
  items: T[];
}

export interface PBQuery {
  filter?: string;
  sort?: string;
  expand?: string;
  perPage?: number;
  page?: number;
  fields?: string;
}

const TIMEOUT_MS = 3500;

export async function pbList<T>(collection: string, query: PBQuery = {}, cmsUrlOverride?: string): Promise<T[] | null> {
  const { CMS_URL } = await getEnv();
  const base = (cmsUrlOverride ?? CMS_URL).replace(/\/$/, "");
  if (!base) return null;

  const url = new URL(`${base}/api/collections/${encodeURIComponent(collection)}/records`);
  if (query.filter) url.searchParams.set("filter", query.filter);
  if (query.sort) url.searchParams.set("sort", query.sort);
  if (query.expand) url.searchParams.set("expand", query.expand);
  if (query.fields) url.searchParams.set("fields", query.fields);
  url.searchParams.set("perPage", String(query.perPage ?? 200));
  if (query.page) url.searchParams.set("page", String(query.page));

  try {
    const res = await fetch(url.toString(), {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) {
      console.warn(`[cms] ${collection} answered ${res.status}`);
      return null;
    }
    const payload = (await res.json()) as PBListResponse<T>;
    return Array.isArray(payload.items) ? payload.items : null;
  } catch (err) {
    console.warn(`[cms] ${collection} unreachable: ${(err as Error).message}`);
    return null;
  }
}
