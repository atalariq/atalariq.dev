// Old links such as atalariq.dev/#linktree pointed into the terminal, which now
// lives at /terminal/. #projects and #contact stay: the homepage has them.
if (["#about", "#linktree", "#vision"].includes(location.hash)) {
  location.replace("/terminal/" + location.hash);
}
