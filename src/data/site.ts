import type { ImageMetadata } from "astro";
import themr from "../work/img/themr-compare.webp";
import wana from "../work/img/wana-dark.webp";

// The disk. Each letter of the name is a partition, and each partition opens a
// section. `size` is its share of the disk, `tone` a Wana colour. The letters
// are strokes in a 100 x 100 box that stretches with the partition.
export const parts = [
  { id: "about", name: "About", letter: "A", size: 12, tone: "warning", path: "M0 100V30L50 6L100 30V100M0 64H100" },
  { id: "work", name: "Works & Projects", short: "Works", letter: "T", size: 15, tone: "accent", path: "M0 0H100M50 0V100" },
  { id: "experience", name: "Experiences", letter: "A", size: 13, tone: "error", path: "M0 100V30L50 6L100 30V100M0 64H100" },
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

// Projects are Markdown files in src/work/, one case study each.

// Newest first. `when` stays empty until the date is certain. Put a photo in
// src/photos/, import it here and add `photo: { src, alt }`.
interface Job {
  place: string;
  when?: string;
  what: string;
  role: string;
  text: string;
  links?: Record<string, string>;
  photo?: { src: ImageMetadata; alt: string };
}
export const experience: Job[] = [
  {
    place: "UGM",
    what: "ASSETS",
    role: "Techdev member, Association of Software Engineering Technology Students",
    text: "On the committee of ORBIT Academy, and a judge for ORBIT Repository Branch Developer.",
  },
  {
    place: "UGM",
    when: "Dec 2025 – now",
    what: "Google Developer Group on Campus",
    role: "Backend developer",
    text: "In teams, I worked on the backends of Sift, which screens job applicants and scores their CVs, and Nyalara, which turns the devices in a house into electricity use and carbon.",
    links: { Sift: "https://github.com/atalariq/sift", Nyalara: "https://github.com/atalariq/nyalara" },
  },
  {
    place: "High school",
    when: "Jun – Jul 2024",
    what: "Si Perisai",
    role: "Mobile developer, for a friend's competition team",
    text: "An app that notices when a driver is falling asleep. It began in MIT App Inventor, and I rewrote it in Flutter with face detection from ML Kit.",
    links: { Code: "https://github.com/atalariq/flutter-drowsiness-detection" },
  },
  {
    place: "High school",
    when: "2023 – 2024",
    what: "Informatics Olympiad team",
    role: "Competitive programming",
    text: "Algorithms and data structures in C++.",
    links: { Code: "https://github.com/atalariq/cp" },
  },
];

// Frames without a photo stay empty until there is one.
export const gallery: { title: string; photo?: ImageMetadata; url?: string }[] = [
  { title: "themr studio", photo: themr, url: "/work/themr-studio/" },
  { title: "Competitions" },
  { title: "wana", photo: wana, url: "/work/wana/" },
  { title: "Teams" },
  { title: "Places I've worked" },
];
