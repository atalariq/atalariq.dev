import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { logSchema, notesSchema } from "./lib/content-schema";
import { publishedOnly } from "./lib/published.mjs";

export const collections = {
  // Case studies. These are public and live in this repository.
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
  log: defineCollection({
    loader: glob({ pattern: publishedOnly("./src/content/log"), base: "./src/content/log" }),
    schema: logSchema,
  }),
  notes: defineCollection({
    loader: glob({ pattern: publishedOnly("./src/content/notes"), base: "./src/content/notes" }),
    schema: notesSchema,
  }),
};
