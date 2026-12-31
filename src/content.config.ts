import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { KINDS } from "./lib/kinds";

// Everything here is public, and so is this repository. Private notes and
// drafts stay in another place.
export const collections = {
  work: defineCollection({
    loader: glob({ pattern: "*.md", base: "./src/work" }),
    schema: ({ image }) =>
      z.object({
        name: z.string(),
        order: z.number(),
        tone: z.enum(["warning", "accent", "error", "success", "info"]),
        summary: z.string(),
        stack: z.array(z.string()),
        since: z.string(),
        numbers: z.array(z.tuple([z.number(), z.string()])).default([]),
        links: z.record(z.string(), z.url()),
        gallery: z.array(z.object({ src: image(), alt: z.string(), caption: z.string() })).min(1),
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
    }),
  }),
};
