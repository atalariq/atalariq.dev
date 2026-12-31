// The disk. Each letter of the name is a partition, and each partition opens a
// section. `size` is its share of the disk, `tone` a Wana colour. The letters
// are strokes in a 100 x 100 box that stretches with the partition.
export const parts = [
  { id: "story", name: "Story", letter: "A", size: 12, tone: "warning", path: "M0 100V30L50 6L100 30V100M0 64H100" },
  { id: "works", name: "Works", letter: "T", size: 15, tone: "accent", path: "M0 0H100M50 0V100" },
  { id: "journey", name: "Journey", letter: "A", size: 13, tone: "error", path: "M0 100V30L50 6L100 30V100M0 64H100" },
  { id: "journal", name: "Journal", letter: "L", size: 14, tone: "success", path: "M0 0V100H100" },
  { id: "frames", name: "Frames", letter: "A", size: 12, tone: "info", path: "M0 100V30L50 6L100 30V100M0 64H100" },
  { id: "after-hours", name: "After Hours", letter: "R", size: 13, tone: "warning", path: "M0 100V0H100V52H0M46 52L100 100" },
  { id: "now", name: "Now", letter: "I", size: 11, tone: "text", path: "M0 0H100M50 0V100M0 100H100" },
  { id: "contact", name: "Contact", letter: "Q", size: 12, tone: "free", path: "M0 0H100V100H0ZM62 72L100 100" },
];

export const NAME = "Atalariq Barra Hadinugraha";
export const PITCH = "Backend and DevOps, mostly from a terminal. I'm moving to Rust, and I write down what I learn.";
export const LINE =
  "I got into computers the way most programmers do: I wanted to play games.";
/** What was on the disk in those years, for the story. University is the name itself. */
export const ON_DISK = {
  TK: ["Plants vs. Zombies", "Yu-Gi-Oh!", "Digimon", "Warcraft", "Counter-Strike", "Need for Speed"],
  SD: ["Point Blank", "Elsword", "Mobile Legends", "Free Fire", "Arena of Valor"],
  SMP: ["Linux Mint", "Scratch", "HTML", "CSS", "JS", "Ricing"],
  SMA: ["Competitive programming", "IoT", "Networking", "SiPerisai"],
};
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
