// Unified content facade: loads live records from PocketBase CMS when
// `CMS_URL` is configured and reachable, and falls back transparently to
// bundled local Markdown collections.
import { getCollection } from "astro:content";
import { loadAlbums, type AlbumItem, type AlbumSpace } from "../modules/albums";
import { loadJourneyFromCMS, type JourneyItem } from "../modules/journey";
import { loadWorksFromCMS, type WorkItem } from "../modules/works";

export type { AlbumItem, AlbumSpace, JourneyItem, WorkItem };

export async function works(cmsUrl?: string): Promise<WorkItem[]> {
  const cms = await loadWorksFromCMS(cmsUrl);
  if (cms) return cms.data;

  return (await getCollection("works"))
    .filter((entry) => entry.data.published !== false)
    .sort((a, b) => a.data.order - b.data.order)
    .map((entry) => {
      const body = entry.body?.trim() ?? "";
      const study = Boolean(body);
      return {
        ...entry.data,
        id: entry.id,
        slug: entry.id,
        body,
        entry,
        study,
        url: study ? `/works/${entry.id}/` : Object.values(entry.data.links)[0] ?? "#works",
        gallery: entry.data.gallery.map((shot) => ({
          src: shot.src.src,
          alt: shot.alt,
          caption: shot.caption,
          astroImg: shot.src,
        })),
      };
    });
}

export async function journey(cmsUrl?: string): Promise<JourneyItem[]> {
  const cms = await loadJourneyFromCMS(cmsUrl);
  if (cms) return cms.data;

  return (await getCollection("experiences"))
    .filter((entry) => entry.data.published !== false)
    .sort((a, b) => b.data.order - a.data.order)
    .map((entry) => ({
      id: entry.id,
      slug: entry.id,
      order: entry.data.order,
      place: entry.data.place,
      when: entry.data.when,
      what: entry.data.what,
      role: entry.data.role,
      links: entry.data.links,
      body: entry.body?.trim() ?? "",
      coverUrl: entry.data.photo?.src,
      coverThumbUrl: entry.data.photo?.src,
      alt: entry.data.alt,
      astroPhoto: entry.data.photo,
    }));
}

export async function frames(cmsUrl?: string, prefetched?: AlbumItem[] | null): Promise<AlbumItem[]> {
  if (prefetched && prefetched.length > 0) return prefetched;
  if (prefetched === undefined) {
    const cms = await loadAlbums("frames", cmsUrl);
    if (cms.source === "cms" && cms.data.length > 0) return cms.data;
  }

  return (await getCollection("creations"))
    .filter((entry) => entry.data.published !== false)
    .sort((a, b) => a.data.order - b.data.order)
    .map((entry) => ({
      id: entry.id,
      slug: entry.id,
      title: entry.data.title,
      space: "frames" as const,
      caption: entry.data.kind,
      url: entry.data.url,
      order: entry.data.order,
      photos: entry.data.photo
        ? [
            {
              id: entry.id,
              image: entry.data.photo.src,
              thumb: entry.data.photo.src,
              alt: entry.data.alt,
              caption: entry.data.kind,
              width: entry.data.photo.width,
              height: entry.data.photo.height,
              order: 0,
            },
          ]
        : [],
    }));
}

export async function allAlbumsBySpace(cmsUrl?: string): Promise<Record<AlbumSpace, AlbumItem[]>> {
  const empty: Record<AlbumSpace, AlbumItem[]> = {
    frames: [],
    works: [],
    cinema: [],
    sound: [],
    library: [],
    gaming: [],
    trails: [],
    cafes: [],
  };
  const { data } = await loadAlbums(undefined, cmsUrl);
  for (const album of data) {
    if (album.space in empty) empty[album.space].push(album);
  }
  return empty;
}

export async function albumsBySpace(space: AlbumSpace, cmsUrl?: string): Promise<AlbumItem[]> {
  const cms = await loadAlbums(space, cmsUrl);
  return cms.data;
}

// Backwards-compatible aliases during migration.
export const experiences = journey;
export const creations = frames;
