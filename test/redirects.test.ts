import { expect, test } from "bun:test";
import { readdirSync } from "node:fs";
import { HASH_REDIRECTS, matchRedirect } from "../src/modules/shared/redirects";

test("all legacy writing, log, notes, and work addresses redirect to valid destinations", () => {
  const files = (folder: string) => readdirSync(`src/${folder}`).filter((file) => file.endsWith(".md")).map((file) => file.slice(0, -3));
  const works = new Set(files("works").map((slug) => `/works/${slug}/`));
  const journal = new Set(files("writing").map((slug) => `/journal/${slug}/`));

  expect(matchRedirect("/writing")).toEqual({ location: "/journal/", status: 301 });
  expect(matchRedirect("/writing/")).toEqual({ location: "/journal/", status: 301 });
  expect(matchRedirect("/log/")).toEqual({ location: "/journal/#log", status: 301 });
  expect(matchRedirect("/notes/")).toEqual({ location: "/journal/#note", status: 301 });
  expect(matchRedirect("/work")).toEqual({ location: "/#works", status: 301 });
  expect(matchRedirect("/work/")).toEqual({ location: "/#works", status: 301 });
  expect(matchRedirect("/work/journey/")).toEqual({ location: "/#works", status: 301 });

  for (const old of ["/work/wana/", "/work/agents-fn/", "/work/themr-studio/"]) {
    const hit = matchRedirect(old);
    expect(hit?.status).toBe(301);
    expect(works).toContain(hit!.location);
  }
  for (const old of ["/writing/menulis-itu-susah/", "/log/2026-w24/", "/notes/frontend-tools-map/"]) {
    const hit = matchRedirect(old);
    expect(hit?.status).toBe(301);
    expect(journal).toContain(hit!.location);
  }

  for (const repo of ["wana", "comprehensive-rust", "eng-practices", "missing-semester", "nixos-and-flakes-book-id", "system-design-primer", "odin-recipes"]) {
    expect(matchRedirect(`/${repo}/`)).toEqual({
      location: `https://atalariq.github.io/${repo}/?from=atalariq.dev`,
      status: 302,
    });
  }

  expect(HASH_REDIRECTS["#about"]).toBe("#story");
  expect(HASH_REDIRECTS["#experiences"]).toBe("#journey");
  expect(HASH_REDIRECTS["#hobby"]).toBe("#after-hours");
  expect(HASH_REDIRECTS["#music"]).toBe("#sound");
  expect(HASH_REDIRECTS["#film"]).toBe("#cinema");
  expect(HASH_REDIRECTS["#books"]).toBe("#library");
  expect(HASH_REDIRECTS["#terminal"]).toBe("/terminal/");
});
