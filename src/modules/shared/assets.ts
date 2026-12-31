// Builds public asset URLs for PocketBase records backed by Cloudflare R2
// (`https://assets.atalariq.dev/<collectionId>/<recordId>/<filename>`).
// Local static fallback paths (`/posters/...`, `/_astro/...`) pass through unchanged.
export function assetUrl(
  collectionId: string | undefined,
  recordId: string | undefined,
  filename: string | undefined,
  baseUrl = "https://assets.atalariq.dev",
): string {
  if (!filename) return "";
  if (filename.startsWith("/") || /^https?:\/\//.test(filename)) return filename;
  if (!collectionId || !recordId) return filename;
  return `${baseUrl.replace(/\/$/, "")}/${encodeURIComponent(collectionId)}/${encodeURIComponent(recordId)}/${encodeURIComponent(filename)}`;
}
