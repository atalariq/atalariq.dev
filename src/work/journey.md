---
name: journey
order: 4
tone: success
summary: My notes and journal. I write in a private vault, and only the notes I mark get a page.
stack: [Astro, TypeScript, Bun, Cloudflare Pages]
since: June 2026
links:
  Read it: https://journey.atalariq.dev
  Code: https://github.com/atalariq/dev-journey
gallery:
  - src: ./img/journey-home.webp
    alt: The Journey homepage with the latest journal entry and a chosen note
    caption: The front page.
  - src: ./img/journey-note.webp
    alt: A note about frontend tools, with tables
    caption: A note, as it looks once published.
---

## The problem

The first version was a fork of Quartz, a ready-made site for notes. Every
upstream fix had to be merged by hand, and the design could only go as far as
the framework allowed.

## Decisions

### Own the whole site

Astro replaced the fork. It's a library to build with, not a finished site to
keep patching, so there is nothing to merge.

### The writing never enters the code

Notes live in a private vault. The site sees two of its folders through links on
the same computer. The code can be public because no text is in it.

### Private unless marked

A note gets a page only when it says `publish: true`. Forgetting that line keeps
the note off the site, so the easy mistake is the harmless one.

### Publish by hand

The vault exists on one computer, so the site is built there too. That gives up
automatic publishing on every push. For something written once a week, it's one
deliberate command.

## Now

Journey is moving into this site, with the same addresses for every note.
