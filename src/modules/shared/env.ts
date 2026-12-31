// Reads runtime configuration in Cloudflare Workers (via `cloudflare:workers`)
// and falls back to `process.env` in Bun/Node unit tests and build scripts.
export interface RuntimeEnv {
  CMS_URL: string;
  ASSETS_URL: string;
  HARDCOVER_TOKEN: string;
  STEAM_API_KEY: string;
  STEAM_ID: string;
}

let cachedWorkerEnv: Record<string, string | undefined> | null | undefined;

async function workerEnv(): Promise<Record<string, string | undefined> | null> {
  if (cachedWorkerEnv !== undefined) return cachedWorkerEnv;
  try {
    const mod = await import(/* @vite-ignore */ "cloudflare:workers");
    cachedWorkerEnv = (mod?.env as Record<string, string | undefined>) ?? null;
  } catch {
    cachedWorkerEnv = null;
  }
  return cachedWorkerEnv;
}

export async function getEnv(): Promise<RuntimeEnv> {
  const cf = await workerEnv();
  const proc = typeof process !== "undefined" ? process.env : {};
  const pick = (key: string, fallback = "") => (cf?.[key] ?? proc[key] ?? fallback).replace(/\/$/, "");
  return {
    CMS_URL: pick("CMS_URL", ""),
    ASSETS_URL: pick("ASSETS_URL", "https://assets.atalariq.dev"),
    HARDCOVER_TOKEN: pick("HARDCOVER_TOKEN", ""),
    STEAM_API_KEY: pick("STEAM_API_KEY", ""),
    STEAM_ID: pick("STEAM_ID", ""),
  };
}
