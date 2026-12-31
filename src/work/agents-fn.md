---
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
    alt: A slide titled One loop, any tool, with a skill for each step from question to release
    caption: Each step answers one question, and has one skill.
  - src: ./img/agents-problem.webp
    alt: A slide titled The work is scattered, with three boxes
    caption: The problem, from the deck that explains the workflow to a team.
  - src: ./img/agents-questions.webp
    alt: A table that maps questions to skills and to where the result is kept
    caption: Start from the question, not from the app.
---

## The problem

Five coding agents, five folders of settings. A lesson taught to one was unknown
to the others, and each updated itself whenever it liked.

## Decisions

### Write a skill once

Every skill is a plain Markdown file in an open format. Claude Code, Codex, Pi,
OpenCode and Antigravity read the same folder.

### Pin the tools, don't rebuild them

Each tool is the official release with a fixed version and checksum. Nix only
makes it run on NixOS. An update happens when it's asked for, and can be undone.

### Nix is optional

The skills install with one command on any system. Only the packaged tools need
Nix, so a teammate can take part without learning it.

### Leave some files alone

The agents write to their own settings: a theme, a login, a trusted folder.
Those files are merged on every update instead of replaced, so choices made in
the app survive.

### A person starts a release

An agent can plan, build and review by itself. Releasing and publishing are
skills that only a person can start. Antigravity has no way to hide a skill from
the model, so it doesn't get them at all.

## What was left out

A ready-made workflow existed, with its own ticket states and a gate that blocks
unreviewed code. Its ideas were useful. Its machinery would have been one more
thing to maintain, so it stayed a page of rules. The extension gets built if the
rules turn out not to be enough.
