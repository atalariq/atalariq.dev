// The Markdown folders, in the order the site shows them.
import { getCollection } from "astro:content";

export const works = async () =>
  (await getCollection("works"))
    .sort((a, b) => a.data.order - b.data.order)
    .map((entry) => {
      const study = Boolean(entry.body?.trim());
      return { ...entry.data, id: entry.id, entry, study, url: study ? `/works/${entry.id}/` : Object.values(entry.data.links)[0] };
    });
export const experiences = async () => (await getCollection("experiences")).sort((a, b) => b.data.order - a.data.order);
export const creations = async () => (await getCollection("creations")).sort((a, b) => a.data.order - b.data.order);
