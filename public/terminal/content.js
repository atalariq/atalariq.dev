// content.js — portfolio content + virtual filesystem tree.
// THIS IS THE FILE YOU EDIT to update the site. Logic lives in commands.js /
// filesystem.js / terminal.js. Renderers return trusted, static HTML strings.

export const links = [
  { name: "GitHub", url: "https://github.com/atalariq" },
  { name: "Codeberg", url: "https://codeberg.org/atalariq" },
  { name: "GitLab", url: "https://gitlab.com/atalariq" },
  { name: "LinkedIn", url: "https://linkedin.com/in/atalariq" },
  { name: "Journey", url: "https://journey.atalariq.dev" },
  { name: "Medium", url: "https://medium.com/@atalariq" },
  { name: "YouTube", url: "https://youtube.com/@atalariq26" },
  { name: "Last.fm", url: "https://www.last.fm/user/atalariq" },
  { name: "Letterboxd", url: "https://letterboxd.com/atalariq" },
];

export const projects = [
  {
    name: "agents.fn",
    desc: "Portable agent toolkit: shared skills, harness config, and pinned workflow tools.",
    tags: ["agents", "skills", "typescript", "pi"],
    url: "https://github.com/atalariq/agents.fn",
  },
  {
    name: "dev-journey",
    desc: "Digital garden and weekly journal at journey.atalariq.dev. Astro; content lives in a private vault.",
    tags: ["astro", "typescript", "bun", "cloudflare"],
    url: "https://journey.atalariq.dev",
  },
  {
    name: "wana",
    desc: "Personal CSS design system built on OKLCH tokens, with Neovim and Yazi companions.",
    tags: ["css", "design-tokens", "oklch"],
    url: "https://www.atalariq.dev/wana/",
  },
  {
    name: "foundational-knowledge",
    desc: "Structured knowledge base on product management, strategy, and UX design.",
    tags: ["knowledge-base", "product", "ux"],
    url: "https://codeberg.org/atalariq/foundational-knowledge",
  },
  {
    name: "nvim.fn",
    desc: "My Neovim configuration and editor workflow.",
    tags: ["neovim", "lua", "nix"],
    url: "https://github.com/atalariq/nvim.fn",
  },
  {
    name: "dotfiles",
    desc: "My dotfiles: fish, neovim, kitty, tmux, deployed with a symlink script.",
    tags: ["bash", "fish", "lua", "linux"],
  },
];

// Curated cheatsheets for the `cheat` command. Topics not listed here link out
// to cht.sh. Keep these practical and short — the tools atalariq is re-learning.
export const cheatsheets = {
  git: [
    "# git — everyday",
    "git status                 working tree status",
    "git add -p                 stage hunks interactively",
    'git commit -m "msg"        commit staged changes',
    "git switch -c <branch>     create + switch branch",
    "git restore <file>         discard unstaged changes",
    "git log --oneline --graph  compact history",
    "git rebase -i <base>       interactive rebase",
    "git stash / stash pop      shelve / restore changes",
  ],
  vim: [
    "# vim — survival",
    ":w  :q  :wq  :q!           write / quit / both / force-quit",
    "i  a  o                    insert before / after / new line",
    "dd  yy  p                  delete / yank / paste line",
    "/pattern   n  N            search, next / prev match",
    ":%s/old/new/g              replace in file",
    "gg  G                      top / bottom of file",
    'ciw   ci"                  change inner word / quotes',
    ":noh                       clear search highlight",
  ],
  tmux: [
    "# tmux  (prefix = Ctrl-b)",
    "tmux new -s <name>         new named session",
    "prefix c   prefix ,        new window / rename window",
    'prefix %   prefix "        split vertical / horizontal',
    "prefix <arrow>             move between panes",
    "prefix z                   zoom pane toggle",
    "prefix d                   detach session",
    "tmux a -t <name>           attach session",
  ],
  fish: [
    "# fish shell",
    "funcsave <name>            persist a function",
    "abbr -a g git              add an abbreviation",
    "set -Ux VAR value          universal exported var",
    "type <cmd>                 what a command resolves to",
    "alt+.                      insert last argument",
    "fish_config               open the web config",
  ],
  docker: [
    "# docker",
    "docker ps -a               list containers",
    "docker compose up -d       start services detached",
    "docker compose logs -f     follow logs",
    "docker exec -it <c> sh     shell into a container",
    "docker images              list images",
    "docker system prune        reclaim space",
  ],
  tar: [
    "# tar",
    "tar -czf out.tgz dir/      create gzip archive",
    "tar -xzf out.tgz           extract gzip archive",
    "tar -tzf out.tgz           list archive contents",
    "tar -xzf a.tgz -C /dest    extract to a directory",
  ],
  ssh: [
    "# ssh",
    "ssh user@host              connect",
    "ssh-keygen -t ed25519      new key pair",
    "ssh-copy-id user@host      install your key",
    "~/.ssh/config              per-host options",
    "ssh -L 8080:localhost:80 h local port forward",
    "scp file user@host:/path   copy over ssh",
  ],
  fzf: [
    "# fzf",
    "fzf                        fuzzy-find stdin",
    "ctrl-r                     fuzzy history (with binding)",
    "ctrl-t                     fuzzy file into command line",
    "vim $(fzf)                 open a chosen file",
    "fzf --preview 'cat {}'     preview the selection",
  ],
};

// ── Extension placeholders ───────────────────────────────────────────────
// To add a section later: fill one of these arrays AND add a node to `tree`
// below. Example for certs:
//   { type: "dir", name: "certs",
//     children: certs.map((c) => ({
//       type: "file", name: c.name.toLowerCase().replace(/\s+/g, "-"),
//       render: () => `<p>${c.name} — ${c.issuer} (${c.year})</p>`,
//     })) }
export const certs = []; // { name, issuer, year, url }
export const experience = []; // { role, org, period, summary }

// ── Prose renderers (return HTML strings) ────────────────────────────────
export function renderAbout() {
  return [
    `<p><span class="green">Atalariq Barra Hadinugraha</span>. Software engineering student, terminal-first builder, and lifelong learner.</p>`,
    `<p class="dim"># whereami</p>`,
    `<p>D4 Teknologi Rekayasa Perangkat Lunak at UGM Sekolah Vokasi, Yogyakarta.</p>`,
    `<p class="dim"># focus</p>`,
    `<p>I build agentic workflows, developer tools, and the systems around them. Right now I am strengthening the fundamentals — distributed systems, platform engineering, Go and TypeScript — while using agents to ship and learn in parallel.</p>`,
    `<p class="dim"># principles</p>`,
    `<p>Fundamentals first. Teach, don't just deliver. Ship small, verify honestly. Write so another person can follow.</p>`,
    `<p class="dim"># stack</p>`,
    `<p>TS/JS and Go, mostly. Python, Bash/Fish, Lua, and Typst when the task calls for them. Linux, Neovim, tmux, Fish, Obsidian.</p>`,
    `<p class="dim"># interests</p>`,
    `<p>agentic AI, platform engineering, education, writing, books, music, and film.</p>`,
  ].join("");
}

export function renderVision() {
  return [
    `<h2 class="green"># vision</h2>`,
    `<p class="dim">## north star</p>`,
    `<p>I want to work in platform or infrastructure engineering — Go and TypeScript, close to deployment, reliability, and the developer experience. Long term I want to keep learning formally as well; graduate study is part of the plan.</p>`,
    `<p class="dim">## how i work</p>`,
    `<p>I build with AI agents, and I'm working on understanding what they build. I use agents to explore and ship, then go back through the fundamentals until I can explain the mechanism without the tool. I learn by writing, teaching, and testing what I claim.</p>`,
    `<p class="dim">## learning in public</p>`,
    `<p>I write on Journey, keep a structured knowledge base, and share small notes as I learn. The goal is useful, honest explanations — not volume.</p>`,
    `<p class="dim">## the long game</p>`,
    `<p>Graduate, work on systems that matter, contribute to open source, and keep a body of writing worth reading.</p>`,
  ].join("");
}

export function renderContact() {
  return [
    `<p class="dim"># get in touch</p>`,
    `<p><a href="mailto:hi@atalariq.dev">hi@atalariq.dev</a></p>`,
    `<p class="dim"># status</p>`,
    `<p>Open to internships, research collaboration, and interesting open-source work.</p>`,
    `<p class="dim"># elsewhere</p>`,
    `<p>The rest of my links are in <a href="#linktree">~/links</a> (run: tree links).</p>`,
  ].join("");
}

function renderProject(p) {
  const tags = p.tags.map((t) => `[${t}]`).join(" ");
  const link = p.url
    ? `<p><a href="${p.url}">${p.url.replace(/^https?:\/\/(www\.)?/, "")}</a></p>`
    : "";
  return (
    `<article class="project"><h2 class="green">${p.name}</h2>` +
    `<p>${p.desc}</p>${link}<p class="tags">${tags}</p></article>`
  );
}

function linkSlug(l) {
  return l.name.toLowerCase();
}

// ── The virtual filesystem ───────────────────────────────────────────────
export const tree = {
  type: "dir",
  name: "~",
  children: [
    { type: "file", name: "about.md", render: renderAbout },
    { type: "file", name: "vision.md", render: renderVision },
    { type: "file", name: "contact.md", render: renderContact },
    {
      type: "dir",
      name: "links",
      children: links.map((l) => ({
        type: "file",
        name: linkSlug(l),
        url: l.url,
        render: () =>
          `<p><a href="${l.url}">${l.url.replace(/^https?:\/\/(www\.)?/, "")}</a></p>`,
      })),
    },
    {
      type: "dir",
      name: "projects",
      children: projects.map((p) => ({
        type: "file",
        name: p.name,
        desc: p.desc,
        tags: p.tags,
        url: p.url,
        render: () => renderProject(p),
      })),
    },
  ],
};
