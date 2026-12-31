// Serves dist/ for the tests with the headers of "/*" from dist/_headers, so
// every test also runs under the Content-Security-Policy of the real site.
import { existsSync, readFileSync, statSync } from "node:fs";

const rules = readFileSync("dist/_headers", "utf8").split(/\n(?=\S)/);
const headers = Object.fromEntries(
  rules
    .find((rule) => rule.startsWith("/*\n"))
    .split("\n")
    .slice(1)
    .filter((line) => line.includes(":"))
    .map((line) => [line.slice(0, line.indexOf(":")).trim(), line.slice(line.indexOf(":") + 1).trim()]),
);
Bun.serve({
  port: Number(process.argv[2]),
  fetch(request) {
    const path = decodeURIComponent(new URL(request.url).pathname);
    if (path.includes("..")) return new Response(null, { status: 400 });
    let file = `dist${path}`;
    if (existsSync(file) && statSync(file).isDirectory()) {
      if (!path.endsWith("/")) return Response.redirect(`${path}/`, 308);
      file += "index.html";
    }
    const found = existsSync(file);
    return new Response(Bun.file(found ? file : "dist/404.html"), { status: found ? 200 : 404, headers });
  },
});
