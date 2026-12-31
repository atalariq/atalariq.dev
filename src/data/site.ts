// The disk. Each letter of the name is a partition, and each partition opens a
// section. `size` is its share of the disk, `tone` a Wana colour. The letters
// are strokes in a 100 x 100 box that stretches with the partition.
export const parts = [
  { id: "about", name: "About", letter: "A", size: 12, tone: "warning", path: "M0 100V30L50 6L100 30V100M0 64H100" },
  { id: "works", name: "Works & Projects", short: "Works", letter: "T", size: 15, tone: "accent", path: "M0 0H100M50 0V100" },
  { id: "experiences", name: "Experiences", letter: "A", size: 13, tone: "error", path: "M0 100V30L50 6L100 30V100M0 64H100" },
  { id: "writing", name: "Writing", letter: "L", size: 14, tone: "success", path: "M0 0V100H100" },
  { id: "gallery", name: "Gallery", letter: "A", size: 12, tone: "info", path: "M0 100V30L50 6L100 30V100M0 64H100" },
  { id: "hobby", name: "Hobby", letter: "R", size: 13, tone: "warning", path: "M0 100V0H100V52H0M46 52L100 100" },
  { id: "terminal", name: "Terminal", letter: "I", size: 11, tone: "text", path: "M0 0H100M50 0V100M0 100H100" },
  { id: "contact", name: "Contact", letter: "Q", size: 12, tone: "free", path: "M0 0H100V100H0ZM62 72L100 100" },
];

export const NAME = "Atalariq Barra Hadinugraha";
export const PITCH = "Backend and DevOps, mostly from a terminal. I'm moving to Rust, and I write down what I learn.";
export const LINE =
  "More than five years on Linux, comfortable in the terminal, and yes, I can use Vim. I work with AI agents and keep sharpening my fundamentals.";
export const OPEN_TO = "Open to internships, research collaboration, and interesting open-source work.";

export const links = {
  GitHub: "https://github.com/atalariq",
  LinkedIn: "https://linkedin.com/in/atalariq",
  Instagram: "https://www.instagram.com/atalariq.dev/",
  YouTube: "https://www.youtube.com/@atalariqfn",
  Threads: "https://www.threads.com/@atalariq__",
  Medium: "https://atalariq.medium.com/",
  GitLab: "https://gitlab.com/atalariq",
  Codeberg: "https://codeberg.org/atalariq",
  Letterboxd: "https://letterboxd.com/atalariq/",
  ListenBrainz: "https://listenbrainz.org/user/atalariq/",
  Hardcover: "https://hardcover.app/@atalariq",
};
/** The row at the bottom of the homepage. */
export const social = ["GitHub", "LinkedIn", "Instagram", "YouTube", "Threads", "GitLab", "Codeberg"] as const;

// Everything longer is a Markdown file: src/works/, src/experiences/,
// src/creations/ and src/writing/.
