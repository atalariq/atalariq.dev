import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { KINDS } from "./lib/kinds";

const tone = z.enum(["warning", "accent", "error", "success", "info", "text"]);

// Everything here is public, and so is this repository. Private notes and
// drafts stay in another place.
export const collections = {
  // A project. With text under the frontmatter it gets a page: a case study.
  works: defineCollection({
    loader: glob({ pattern: "*.md", base: "./src/works" }),
    schema: ({ image }) =>
      z.object({
        name: z.string(),
        order: z.number(),
        year: z.number(),
        tone,
        summary: z.string(),
        stack: z.array(z.string()),
        since: z.string().optional(),
        numbers: z.array(z.tuple([z.number(), z.string()])).default([]),
        links: z.record(z.string(), z.url()),
        gallery: z.array(z.object({ src: image(), alt: z.string(), caption: z.string() })).default([]),
        published: z.boolean().default(true),
      }),
  }),
  // The highest order comes first. `when` stays out until the date is certain.
  experiences: defineCollection({
    loader: glob({ pattern: "*.md", base: "./src/experiences" }),
    schema: ({ image }) =>
      z.object({
        order: z.number(),
        place: z.string(),
        when: z.string().optional(),
        what: z.string(),
        role: z.string(),
        links: z.record(z.string(), z.url()).default({}),
        photo: image().optional(),
        alt: z.string().default(""),
        published: z.boolean().default(true),
      }),
  }),
  // The gallery. An empty frame waits for its photo.
  creations: defineCollection({
    loader: glob({ pattern: "*.md", base: "./src/creations" }),
    schema: ({ image }) =>
      z.object({
        order: z.number(),
        title: z.string(),
        kind: z.string(),
        photo: image().optional(),
        alt: z.string().default(""),
        url: z.string().optional(),
        published: z.boolean().default(true),
      }),
  }),
  writing: defineCollection({
    loader: glob({ pattern: "*.md", base: "./src/writing" }),
    schema: z.object({
      title: z.string().trim().min(1),
      summary: z.string().trim().min(1),
      date: z.date(),
      updated: z.date().optional(),
      kind: z.enum(Object.keys(KINDS) as [keyof typeof KINDS]),
      // The language of the text. The menus around it stay in English.
      lang: z.enum(["id", "en"]).default("id"),
      tags: z.array(z.string()).default([]),
      // Other places that carry the same text.
      also: z.record(z.string(), z.url()).default({}),
      published: z.boolean().default(true),
    }),
  }),
};
