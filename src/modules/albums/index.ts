import { assetUrl } from "../shared/assets";
import { getEnv } from "../shared/env";
import { pbList } from "../shared/pb";
import type { ModuleResult } from "../story";

export type AlbumSpace = "frames" | "works" | "cinema" | "sound" | "library" | "gaming" | "trails" | "cafes";

export interface PhotoItem {
  id: string;
  image: string;
  thumb: string;
  alt: string;
  caption: string;
  width: number;
  height: number;
  order: number;
}

export interface AlbumItem {
  id: string;
  slug: string;
  title: string;
  space: AlbumSpace;
  date?: string;
  locationLabel?: string;
  caption?: string;
  url?: string;
  workId?: string;
  journeyId?: string;
  order: number;
  photos: PhotoItem[];
}

interface PBAlbumRecord {
  id: string;
  slug: string;
  title: string;
  space: AlbumSpace;
  date?: string;
  location_label?: string;
  caption?: string;
  url?: string;
  work_id?: string;
  journey_id?: string;
  order?: number;
}

interface PBPhotoRecord {
  id: string;
  collectionId: string;
  album_id: string;
  image: string;
  thumb?: string;
  alt?: string;
  caption?: string;
  width?: number;
  height?: number;
  order?: number;
}

export async function loadAlbums(space?: AlbumSpace, cmsUrl?: string): Promise<ModuleResult<AlbumItem[]>> {
  const { ASSETS_URL } = await getEnv();
  const filter = space ? `published = true && space = "${space}"` : "published = true";
  const albums = await pbList<PBAlbumRecord>("albums", { filter, sort: "order,-date" }, cmsUrl);
  if (albums && albums.length > 0) {
    const photos = (await pbList<PBPhotoRecord>("photos", { sort: "order,created", perPage: 500 }, cmsUrl)) ?? [];
    const byAlbum = new Map<string, PhotoItem[]>();
    for (const p of photos) {
      const list = byAlbum.get(p.album_id) ?? [];
      const full = assetUrl(p.collectionId, p.id, p.image, ASSETS_URL);
      const thumb = assetUrl(p.collectionId, p.id, p.thumb || p.image, ASSETS_URL);
      list.push({
        id: p.id,
        image: full,
        thumb,
        alt: p.alt ?? "",
        caption: p.caption ?? "",
        width: p.width || 1600,
        height: p.height || 1067,
        order: p.order ?? 0,
      });
      byAlbum.set(p.album_id, list);
    }
    return {
      source: "cms",
      data: albums.map((a) => ({
        id: a.id,
        slug: a.slug,
        title: a.title,
        space: a.space,
        date: a.date || undefined,
        locationLabel: a.location_label || undefined,
        caption: a.caption || undefined,
        url: a.url || undefined,
        workId: a.work_id || undefined,
        journeyId: a.journey_id || undefined,
        order: a.order ?? 0,
        photos: byAlbum.get(a.id) ?? [],
      })),
    };
  }
  return { source: "fallback", data: [] };
}
