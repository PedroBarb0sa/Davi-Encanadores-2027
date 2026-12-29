/* Build pro Cloudflare Workers: copia SÓ os arquivos públicos pra dist/.
   O resto (server.js, configs, README, data/) fica fora do site publicado. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const DIST = path.join(ROOT, "dist");
const FILES = ["index.html", "admin.html", "admin.css", "admin.js", "app.js",
  "styles.css", "robots.txt", "sitemap.xml"];
const DIRS = ["assets", "vendor"];

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });
for (const f of FILES) fs.copyFileSync(path.join(ROOT, f), path.join(DIST, f));
for (const d of DIRS) {
  fs.cpSync(path.join(ROOT, d), path.join(DIST, d), {
    recursive: true,
    filter: (src) => !src.includes(`${path.sep}uploads${path.sep}`) &&
                     !src.endsWith(`${path.sep}uploads`),
  });
}
console.log("dist/ pronto:", fs.readdirSync(DIST).join(", "));
