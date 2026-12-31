---
name: themr studio
order: 1
tone: accent
summary: A workbench for colour themes. Edit a palette, see where it fails, fix it with one click, and take it to any app.
stack: [Rust, Leptos, WebAssembly, clap, MCP]
since: December 2026, now at v0.8
numbers:
  - [29, presets to start from]
  - [26, contrast pairs checked at once]
  - [6, export formats]
  - [12, tools an AI agent can call]
links:
  Open the app: https://themr.atalariq.dev
  Code: https://github.com/atalariq/themr-studio
gallery:
  - src: ./img/themr-editor.webp
    alt: themr studio with a Rust file in its editor preview, sliders on the left and contrast results on the right
    caption: Every slider on the left repaints the preview. The checks on the right run on every change.
  - src: ./img/themr-map.webp
    alt: A scatter plot and a hue wheel showing each colour of the palette
    caption: The palette as points in OKLCH, so "a bit more like Gruvbox" becomes a distance.
  - src: ./img/themr-ramp.webp
    alt: One green at fifteen lightness steps with a contrast grade under each
    caption: One hue at every lightness, with its contrast against the page.
  - src: ./img/themr-compare.webp
    alt: Wana Dark and Nord side by side with a table of audit results
    caption: Two themes next to each other, down to the number of failed checks.
---

## The problem

Colour tools are either pickers or platforms. A picker knows one colour at a
time. A theme generator gives you a palette but no reason to trust it. The tools
that write themes for terminals and editors start from hex codes and check
nothing.

Nothing covered the whole loop: edit, verify, export, hand off.

## Decisions

### Rust for the engine and for the interface

The colour maths is the kind of code Rust suits: pure functions, exact results,
easy to test. It lives in its own crate that knows no framework, no network and
no files. The web app, the command line tool and the server for AI agents all
read that one crate, so they can't disagree about a colour.

It has a price. The first version of the interface, in Svelte, was 33 KB. The
first Rust version was 212 KB, and it has grown since.

### OKLCH is the source, hex is output

Lightness in OKLCH matches what people see, so a colour can be made readable by
moving one number. You can type a hex code, but it's turned into OKLCH first, and
every hex code that comes out is computed.

### A warning must come with a fix

"Contrast too low" leaves you guessing. Each failed check shows the number and
the nearest colour that passes, and one click applies it. When no lightness can
fix a pair, it says that too.

### Six exports instead of twenty

Earlier versions wrote config files for kitty, Alacritty, Ghostty, WezTerm,
Neovim, CSS and shadcn. Each was one more format to keep correct. They were all
removed. What's left are the formats other tools already read, plus a brief for
a person or an AI agent to finish the job.

### No accounts, no server

Palettes stay in the browser. A share link carries the whole palette in the part
of the address that is never sent to a server.

## What went differently

There was a hard limit on the download size: 230 KB, checked on every push.
Then every useful feature failed it. A limit that always fails becomes a reason
not to ship, so it was removed. The size is still printed on every build, where
growth can be seen and argued about.

## Still open

Version 1.0 comes with promises: files, links and commands that keep working.
They are written down and tested. The release itself isn't out yet.
