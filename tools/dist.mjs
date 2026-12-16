// Готовит папку dist — только то, что видят гости (без tools/, tests/, server/).
//   node tools/dist.mjs          — тестовая выкладка: страница закрыта от поисковиков (noindex)
//   node tools/dist.mjs --live   — боевой запуск на koshkodak.com: noindex снимается
// Перед этим: node tools/build.mjs https://www.koshkodak.com (меню, schema.org, sitemap под настоящий адрес).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "dist");
const LIVE = process.argv.includes("--live");

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT);
const FILES = ["index.html", "app.js", "styles.css", "menu-data.js", "llms.txt", "robots.txt", "sitemap.xml",
  ...fs.readdirSync(ROOT).filter((f) => /^[0-9a-f]{32}\.txt$/.test(f))];   // файл-ключ IndexNow
for (const f of FILES) fs.copyFileSync(path.join(ROOT, f), path.join(OUT, f));
fs.cpSync(path.join(ROOT, "assets"), path.join(OUT, "assets"), { recursive: true });

let html = fs.readFileSync(path.join(OUT, "index.html"), "utf8");
if (LIVE) html = html.replace(/\s*<meta name="robots" content="noindex, nofollow">/, "");
fs.writeFileSync(path.join(OUT, "index.html"), html);

fs.writeFileSync(path.join(OUT, "_headers"), `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()
${LIVE ? "" : "  X-Robots-Tag: noindex, nofollow\n"}
/assets/*
  Cache-Control: public, max-age=2592000
`);

const n = fs.readdirSync(OUT, { recursive: true }).length;
console.log(`dist: ${n} файлов, ${LIVE ? "БОЕВОЙ (без noindex)" : "тестовый (noindex)"}`);
