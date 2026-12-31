---
year: 2026
name: wana
order: 2
tone: warning
summary: One palette for my terminal, editor, websites and this page.
stack: [OKLCH, Python, CSS, Lua, Nix]
since: June 2026
numbers:
  - [13, colour roles in each theme]
  - [66, apps and formats]
  - [2, "themes, light and dark"]
links:
  See the palette: https://www.atalariq.dev/wana/
  Code: https://github.com/atalariq/wana
gallery:
  - src: ./img/wana-dark.webp
    alt: The Wana site in its dark theme, with a table of colours and contrast grades
    caption: "Dune Dark: spice orange over teal-grey."
  - src: ./img/wana-light.webp
    alt: The Wana site in its light theme
    caption: "Sietch Light: ink on warm paper."
  - src: ./img/wana-playground.webp
    alt: The playground with a grid of colour swatches and their contrast
    caption: The playground, where a token can be changed and checked.
---

## The problem

The palette began as ten colours in one CSS file. Then the terminal needed it,
then the editor, then a long list of small tools, each with its own format.
Copying colours by hand works until the first time you change one.

## Decisions

### Two files are the palette, everything else is generated

Two JSON files hold the colours, one for each theme. themr studio checks them and
writes the standard formats, and Python scripts write the rest. There was an
existing tool for this, but scripts in the same repository can check their own
work.

### Readable on every surface, not only on the page

Text and status colours have to reach 4.5:1 on the page and on cards. An early
audit measured only the page, and three colours had slipped below the line on
cards without anyone noticing.

### A red that isn't about contrast

Error red in the light theme already passed. It was still made darker: to
someone with deuteranopia, the red and the green were nearly the same brown.

## What went wrong

The CSS file listed each colour twice: the real value, and its hex code in a
comment. A test compared the comments and passed. The real values had drifted,
so browsers painted colours that nobody had chosen. Now the test reads what a
browser would paint.

There were also two different files called "Wana Dark", because two programs
filled in the format's 24 slots in their own way. One of them is gone.

## Still open

Not every port has been opened in its app. For the newest ones, the README lists
which were loaded in the app and which were only checked as files.
