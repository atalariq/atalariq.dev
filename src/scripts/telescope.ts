// Fuzzy matcher + Telescope.nvim modal + which-key.nvim leader chord menu.
import { next, setTheme } from "./theme.ts";

export interface SearchItem {
  id: string;
  kind: "journal" | "work" | "journey" | "section" | "after-hours" | "lab" | "action";
  badge: string;
  title: string;
  subtitle: string;
  preview: string;
  url: string;
  keywords: string;
  action?: string;
}

/** Simple fzf-style subsequence scorer: returns null if no match, else score + title match indices. */
export function fuzzyScore(query: string, text: string): { score: number; indices: number[] } | null {
  const q = query.trim().toLowerCase();
  if (!q) return { score: 1, indices: [] };
  const hay = text.toLowerCase();
  let qi = 0;
  let score = 0;
  let streak = 0;
  const indices: number[] = [];
  for (let hi = 0; hi < hay.length && qi < q.length; hi++) {
    if (hay[hi] === q[qi]) {
      indices.push(hi);
      streak++;
      const boundary = hi === 0 || /[\s\-_/:#.]/.test(hay[hi - 1]);
      score += 10 + streak * 6 + (boundary ? 14 : 0);
      qi++;
    } else {
      streak = 0;
      score -= 0.25;
    }
  }
  return qi === q.length ? { score, indices } : null;
}

interface WhichKeyEntry {
  key: string;
  label: string;
  group?: boolean;
  children?: WhichKeyEntry[];
  run?: () => void;
}

export interface NeovimUI {
  openTelescope: (filter?: string) => void;
  openWhichKey: () => void;
  closeAll: () => void;
  isOpen: () => boolean;
  handleWhichKeyPress: (key: string) => boolean;
}

export function initNeovimUI(opts: {
  openShell: (search?: boolean) => void;
  toggleCursor: () => void;
  setMode: (mode: string) => void;
}): NeovimUI {
  const dialog = document.querySelector<HTMLDialogElement>("dialog.telescope");
  const wk = document.querySelector<HTMLElement>(".whichkey");
  const toastEl = document.querySelector<HTMLElement>(".wk-toast");
  if (!dialog || !wk) {
    return {
      openTelescope: () => {},
      openWhichKey: () => {},
      closeAll: () => {},
      isOpen: () => false,
      handleWhichKeyPress: () => false,
    };
  }

  const input = dialog.querySelector<HTMLInputElement>("input")!;
  const resultsEl = dialog.querySelector<HTMLElement>(".tele-results")!;
  const previewEl = dialog.querySelector<HTMLElement>(".tele-preview")!;
  const countEl = dialog.querySelector<HTMLElement>(".tele-count")!;
  const filterBtns = [...dialog.querySelectorAll<HTMLButtonElement>(".tele-filters button")];
  const wkCrumb = wk.querySelector<HTMLElement>(".whichkey-crumb")!;
  const wkGrid = wk.querySelector<HTMLElement>(".whichkey-grid")!;

  let indexCache: SearchItem[] | null = null;
  let activeFilter = "all";
  let filtered: { item: SearchItem; indices: number[] }[] = [];
  let cursor = 0;
  let prevFocus: HTMLElement | null = null;

  let toastTimer = 0;
  function toast(msg: string) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => (toastEl.hidden = true), 2200);
  }

  async function ensureIndex(): Promise<SearchItem[]> {
    if (indexCache) return indexCache;
    try {
      const res = await fetch("/search.json");
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as { items: SearchItem[] };
      indexCache = Array.isArray(data.items) ? data.items : [];
    } catch {
      indexCache = [];
    }
    return indexCache;
  }

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText("hi@atalariq.dev");
      toast("Copied hi@atalariq.dev");
    } catch {
      location.href = "mailto:hi@atalariq.dev";
    }
  }

  function runItem(item: SearchItem) {
    closeTelescope();
    if (item.action === "terminal") return opts.openShell(false);
    if (item.action === "theme") {
      setTheme(next());
      return toast("Theme switched");
    }
    if (item.action === "copy-email") return void copyEmail();
    if (item.url.startsWith("http")) {
      window.open(item.url, "_blank", "noopener");
    } else if (item.url && item.url !== "#") {
      location.href = item.url;
    }
  }

  function renderPreview(item: SearchItem | undefined) {
    if (!item) {
      previewEl.innerHTML = `<p class="tele-empty">Nothing matches that query. Try a shorter keyword or switch tabs.</p>`;
      return;
    }
    previewEl.innerHTML = "";
    const kicker = document.createElement("span");
    kicker.className = "tele-preview-kicker";
    kicker.textContent = item.badge;
    const h3 = document.createElement("h3");
    h3.textContent = item.title;
    const sub = document.createElement("p");
    sub.className = "tele-preview-sub";
    sub.textContent = item.subtitle;
    const body = document.createElement("p");
    body.className = "tele-preview-body";
    body.textContent = item.preview;
    const url = document.createElement("p");
    url.className = "tele-preview-url";
    url.textContent = item.url;
    previewEl.append(kicker, h3, sub, body, url);
  }

  function renderResults() {
    const q = input.value;
    const items = indexCache ?? [];
    const scored: { item: SearchItem; score: number; indices: number[] }[] = [];
    for (const item of items) {
      if (activeFilter !== "all" && item.kind !== activeFilter) continue;
      const titleHit = fuzzyScore(q, item.title);
      const extraHit = titleHit ? null : fuzzyScore(q, `${item.badge} ${item.keywords}`);
      if (titleHit) scored.push({ item, score: titleHit.score + 20, indices: titleHit.indices });
      else if (extraHit) scored.push({ item, score: extraHit.score, indices: [] });
    }
    if (q.trim()) scored.sort((a, b) => b.score - a.score);
    filtered = scored.map(({ item, indices }) => ({ item, indices }));
    cursor = Math.min(cursor, Math.max(0, filtered.length - 1));
    countEl.textContent = `${filtered.length} / ${items.length}`;

    resultsEl.innerHTML = "";
    if (!filtered.length) {
      resultsEl.innerHTML = `<p class="tele-empty">No matches for "${q.replace(/</g, "&lt;")}".</p>`;
      renderPreview(undefined);
      return;
    }

    filtered.forEach(({ item, indices }, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tele-row";
      btn.setAttribute("role", "option");
      btn.setAttribute("aria-selected", String(idx === cursor));

      const ptr = document.createElement("span");
      ptr.className = "tele-ptr";
      ptr.textContent = ">";

      const name = document.createElement("span");
      name.className = "tele-name";
      if (indices.length) {
        const hitSet = new Set(indices);
        for (let i = 0; i < item.title.length; i++) {
          if (hitSet.has(i)) {
            const m = document.createElement("mark");
            m.textContent = item.title[i];
            name.append(m);
          } else {
            name.append(item.title[i]);
          }
        }
      } else {
        name.textContent = item.title;
      }

      const badge = document.createElement("span");
      badge.className = "tele-badge";
      badge.textContent = item.badge;

      btn.append(ptr, name, badge);
      btn.addEventListener("mouseenter", () => {
        cursor = idx;
        syncSelection();
      });
      btn.addEventListener("click", () => runItem(item));
      resultsEl.append(btn);
    });
    renderPreview(filtered[cursor]?.item);
  }

  function syncSelection() {
    const rows = [...resultsEl.querySelectorAll<HTMLButtonElement>(".tele-row")];
    rows.forEach((r, i) => r.setAttribute("aria-selected", String(i === cursor)));
    rows[cursor]?.scrollIntoView({ block: "nearest" });
    renderPreview(filtered[cursor]?.item);
  }

  async function openTelescope(filter = "all") {
    closeWhichKey();
    prevFocus = document.activeElement as HTMLElement | null;
    activeFilter = filter;
    filterBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.filter === filter)));
    input.value = "";
    cursor = 0;
    if (!dialog.open) dialog.showModal();
    opts.setMode("FIND");
    input.focus();
    countEl.textContent = "…";
    await ensureIndex();
    renderResults();
  }

  function closeTelescope() {
    input.blur(); // WebKit sends the next key here, even when the dialog is gone
    if (dialog.open) dialog.close();
    opts.setMode("NORMAL");
    prevFocus?.focus?.({ preventScroll: true });
  }

  input.addEventListener("input", () => {
    cursor = 0;
    renderResults();
  });

  dialog.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || (e.ctrlKey && e.key === "n")) {
      e.preventDefault();
      if (filtered.length) {
        cursor = (cursor + 1) % filtered.length;
        syncSelection();
      }
    } else if (e.key === "ArrowUp" || (e.ctrlKey && e.key === "p")) {
      e.preventDefault();
      if (filtered.length) {
        cursor = (cursor - 1 + filtered.length) % filtered.length;
        syncSelection();
      }
    } else if (e.key === "Enter" && filtered[cursor]) {
      e.preventDefault();
      runItem(filtered[cursor].item);
    } else if (e.key === "Escape") {
      e.preventDefault();
      closeTelescope();
    }
  });

  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) closeTelescope();
  });
  dialog.querySelector(".tele-close")?.addEventListener("click", closeTelescope);
  filterBtns.forEach((btn) =>
    btn.addEventListener("click", () => {
      activeFilter = btn.dataset.filter ?? "all";
      filterBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      cursor = 0;
      renderResults();
      input.focus();
    }),
  );

  // ── which-key.nvim tree ───────────────────────────────────────────
  const jump = (hash: string) => () => {
    closeWhichKey();
    location.href = `/#${hash}`;
  };

  const ROOT_TREE: WhichKeyEntry[] = [
    {
      key: "f",
      label: "+find (Telescope)",
      group: true,
      children: [
        { key: "f", label: "Find anything", run: () => openTelescope("all") },
        { key: "j", label: "Find journal posts", run: () => openTelescope("journal") },
        { key: "w", label: "Find works & case studies", run: () => openTelescope("work") },
        { key: "a", label: "Find After Hours tabs", run: () => openTelescope("after-hours") },
        { key: "g", label: "Live grep in terminal", run: () => (closeWhichKey(), opts.openShell(true)) },
      ],
    },
    {
      key: "g",
      label: "+goto section",
      group: true,
      children: [
        { key: "1", label: "Story", run: jump("story") },
        { key: "2", label: "Works", run: jump("works") },
        { key: "3", label: "Journey", run: jump("journey") },
        { key: "4", label: "Journal", run: jump("journal") },
        { key: "5", label: "Frames", run: jump("frames") },
        { key: "6", label: "After Hours", run: jump("after-hours") },
        { key: "7", label: "Now", run: jump("now") },
        { key: "8", label: "Contact", run: jump("contact") },
      ],
    },
    {
      key: "t",
      label: "+toggle / terminal",
      group: true,
      children: [
        { key: "t", label: "Cycle theme", run: () => (closeWhichKey(), setTheme(next()), toast("Theme switched")) },
        { key: "s", label: "Open terminal drawer", run: () => (closeWhichKey(), opts.openShell(false)) },
        { key: "c", label: "Toggle block cursor", run: () => (closeWhichKey(), opts.toggleCursor()) },
      ],
    },
    {
      key: "c",
      label: "+craft / quick",
      group: true,
      children: [
        { key: "e", label: "Copy hi@atalariq.dev", run: () => (closeWhichKey(), void copyEmail()) },
        { key: "w", label: "Open Writer Studio", run: () => (closeWhichKey(), window.open("https://cms.atalariq.dev/write", "_blank", "noopener")) },
        { key: "l", label: "Play Link Lama lab", run: () => (closeWhichKey(), (location.href = "/lab/link-lama/")) },
      ],
    },
    { key: "Space", label: "Telescope (quick find)", run: () => openTelescope("all") },
  ];

  let wkStack: { crumb: string; items: WhichKeyEntry[] }[] = [];

  function renderWhichKey() {
    const top = wkStack[wkStack.length - 1];
    if (!top) return closeWhichKey();
    wkCrumb.textContent = top.crumb;
    wkGrid.innerHTML = "";
    for (const entry of top.items) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "whichkey-item";
      btn.dataset.group = String(Boolean(entry.group));
      btn.innerHTML = `<span class="whichkey-key"></span><span class="whichkey-arrow">→</span><span class="whichkey-label"></span>`;
      btn.querySelector(".whichkey-key")!.textContent = entry.key === "Space" ? "␣" : entry.key;
      btn.querySelector(".whichkey-label")!.textContent = entry.label;
      btn.addEventListener("click", () => activateEntry(entry));
      wkGrid.append(btn);
    }
  }

  function activateEntry(entry: WhichKeyEntry) {
    if (entry.children) {
      wkStack.push({ crumb: `${wkStack[wkStack.length - 1].crumb} ${entry.key}`, items: entry.children });
      renderWhichKey();
    } else if (entry.run) {
      entry.run();
    }
  }

  function openWhichKey() {
    wkStack = [{ crumb: "<Space>", items: ROOT_TREE }];
    wk.hidden = false;
    opts.setMode("LEADER");
    renderWhichKey();
  }

  function closeWhichKey() {
    wkStack = [];
    wk.hidden = true;
    if (!dialog.open) opts.setMode("NORMAL");
  }

  function handleWhichKeyPress(key: string): boolean {
    if (wk.hidden) return false;
    if (key === "Escape") {
      closeWhichKey();
      return true;
    }
    if (key === "Backspace") {
      wkStack.pop();
      if (!wkStack.length) closeWhichKey();
      else renderWhichKey();
      return true;
    }
    const normalized = key === " " ? "Space" : key.toLowerCase();
    const current = wkStack[wkStack.length - 1];
    const hit = current?.items.find((e) => e.key.toLowerCase() === normalized.toLowerCase());
    if (hit) {
      activateEntry(hit);
      return true;
    }
    closeWhichKey();
    return true;
  }

  document.addEventListener("click", (e) => {
    if (!wk.hidden && !wk.contains(e.target as Node) && !(e.target as Element).closest?.("[data-whichkey]")) {
      closeWhichKey();
    }
  });

  // Global Ctrl+K / Cmd+K opens Telescope on any screen size.
  addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (dialog.open) closeTelescope();
      else void openTelescope("all");
    }
  });

  return {
    openTelescope: (f) => void openTelescope(f),
    openWhichKey,
    closeAll: () => {
      closeWhichKey();
      closeTelescope();
    },
    isOpen: () => dialog.open || !wk.hidden,
    handleWhichKeyPress,
  };
}
