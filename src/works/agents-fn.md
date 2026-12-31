---
year: 2026
name: agents.fn
order: 3
tone: info
summary: The skills, settings and pinned tools that my coding agents share.
stack: [Nix, TypeScript, Python, Bash, MCP]
since: December 2026
numbers:
  - [5, agents that share one setup]
  - [7, groups of skills]
links:
  Code: https://github.com/atalariq/agents.fn
gallery:
  - src: ./img/agents-loop.webp
    alt: A slide titled One loop, any tool, with the skills for each step from question to release
    caption: Each step answers one question, and names the skills for it.
  - src: ./img/agents-problem.webp
    alt: A slide titled The work is scattered, with three boxes
    caption: The problem, from the deck that explains the workflow to a team.
  - src: ./img/agents-questions.webp
    alt: A table that maps questions to skills and to where the result is kept
    caption: Start from the question, not from the app.
---

## The problem

Five coding agents, five folders of settings. A lesson taught to one was unknown
to the others, and some updated themselves whenever they liked.

## Decisions

### Write a skill once

Every skill is a folder with a Markdown file, in an open format. Claude Code,
Codex, Pi, OpenCode and Antigravity all get them from this one repository.

### Pin the tools, don't rebuild them

The agents are official releases with a fixed version and checksum. Nix only
makes them run on NixOS. An update happens when it's asked for, and can be undone.

### Nix is optional

The skills install without Nix, in most agents with one command. Only the
packaged tools need Nix, so a teammate can take part without learning it.

### Leave some files alone

The agents write to their own settings: a theme, a login, a trusted folder.
For Claude Code and Codex, those files are merged on every update instead of
replaced, so choices made in the app survive.

### A person starts a release

An agent can plan, build and review by itself. The skill that carries work to a
release only runs when a person starts it, and starting it isn't permission to
publish. That needs its own yes.

## What was left out

A ready-made workflow existed, with its own ticket states and a gate that blocks
unreviewed code. Its ideas were useful. Its machinery would have been one more
thing to maintain, so it stayed a page of rules. The idea of an extension comes back
if the rules turn out not to be enough.
