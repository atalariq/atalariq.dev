import type { ImageMetadata } from "astro";

// The disk. Each letter of the name is a partition, and each partition opens a
// section. `size` is its share of the disk, `tone` a Wana colour. The letters
// are strokes in a 100 x 100 box that stretches with the partition.
export const parts = [
  { id: "about", name: "About", letter: "A", size: 12, tone: "warning", path: "M0 100V30L50 6L100 30V100M0 64H100" },
  { id: "work", name: "Work", letter: "T", size: 15, tone: "accent", path: "M0 0H100M50 0V100" },
  { id: "experience", name: "Experience", letter: "A", size: 13, tone: "error", path: "M0 100V30L50 6L100 30V100M0 64H100" },
  { id: "writing", name: "Writing", letter: "L", size: 14, tone: "success", path: "M0 0V100H100" },
  { id: "gallery", name: "Gallery", letter: "A", size: 12, tone: "info", path: "M0 100V30L50 6L100 30V100M0 64H100" },
  { id: "hobby", name: "Hobby", letter: "R", size: 13, tone: "warning", path: "M0 100V0H100V52H0M46 52L100 100" },
  { id: "terminal", name: "Terminal", letter: "I", size: 11, tone: "text", path: "M0 0H100M50 0V100M0 100H100" },
  { id: "contact", name: "Free", letter: "Q", size: 12, tone: "free", path: "M0 0H100V100H0ZM62 72L100 100" },
];

export const NAME = "Atalariq Barra Hadinugraha";
export const PITCH = "I build backends, and tools for people who live in the terminal.";
export const LINE =
  "More than five years on Linux, comfortable in the terminal, and yes, I can use Vim. I work with AI agents and keep sharpening my fundamentals.";
export const OPEN_TO = "Open to internships, research collaboration, and interesting open-source work.";

export const links = {
  GitHub: "https://github.com/atalariq",
  LinkedIn: "https://linkedin.com/in/atalariq",
  Medium: "https://atalariq.medium.com/",
  Threads: "https://www.threads.com/@atalariq__",
  Letterboxd: "https://letterboxd.com/atalariq/",
  ListenBrainz: "https://listenbrainz.org/user/atalariq/",
  Hardcover: "https://hardcover.app/@atalariq",
  Codeberg: "https://codeberg.org/atalariq",
  GitLab: "https://gitlab.com/atalariq",
};

export const works = [
  { name: "wana", url: "https://www.atalariq.dev/wana/", text: "One palette for my terminal, editor, websites and this page." },
  { name: "agents.fn", url: "https://github.com/atalariq/agents.fn", text: "The skills, settings and pinned tools that my coding agents share." },
  { name: "dev-journey", url: "https://journey.atalariq.dev", text: "My notes and journal. I write in a private vault, and only what I mark gets published." },
];

// From cv/main.typ in atalariq/atalariq. Newest first.
export const experience = [
  {
    when: "Dec 2025 – now",
    what: "Google Developer Group on Campus UGM",
    role: "Hacker, backend",
    text: "Building backend APIs together: a menu catalogue, a recruitment screening platform, and an app about waste.",
    links: { "menu-api": "https://github.com/atalariq/menu-api", sift: "https://github.com/atalariq/sift", sipilah: "https://github.com/ayashar/sipilah" },
  },
  {
    when: "Jan – Feb 2026",
    what: "Sift",
    role: "Backend developer",
    text: "A REST API in Express.js for screening job applicants. It scores CVs with the Gemini API.",
    links: { sift: "https://github.com/atalariq/sift" },
  },
  {
    when: "Aug 2025 – now",
    what: "Universitas Gadjah Mada",
    role: "Bachelor of Applied Science, software engineering",
    text: "Data structures and algorithms, databases, and web programming, among others.",
    links: {},
  },
  {
    when: "Jun – Jul 2024",
    what: "Si Perisai",
    role: "Mobile developer",
    text: "Drowsiness detection for drivers. I rewrote the app from MIT App Inventor to Flutter, with face detection from ML Kit.",
    links: { "flutter-drowsiness-detection": "https://github.com/atalariq/flutter-drowsiness-detection" },
  },
];

// Photos arrive with the gallery collection. Until then the frames stay empty.
export const gallery: { title: string; photo?: ImageMetadata; shape: "wide" | "tall" | "square" }[] = [
  { title: "Competitions", shape: "wide" },
  { title: "Projects", shape: "tall" },
  { title: "Places I've worked", shape: "square" },
  { title: "Teams", shape: "wide" },
];
