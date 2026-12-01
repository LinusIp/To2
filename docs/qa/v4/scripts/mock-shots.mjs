// Renders the v4 mockup screens (docs/design/buddy-design-v4/mockup/project/*.dc.html) to 390×844 PNGs.
// /_blob/<id> images only resolve on claude.ai, so they are swapped for the closest real art in public/ui.
//   node scripts/v4-mock-shots.mjs [outDir=docs/screenshots/v4/ui/mock] [--only=Main,Path]
import { chromium } from "@playwright/test";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const OUT = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? "docs/screenshots/v4/ui/mock";
const only = process.argv.find((a) => a.startsWith("--only="))?.split("=")[1]?.split(",");
const DIR = path.resolve("docs/design/buddy-design-v4/mockup/project");
const BLOB = {
  "962c1deb": "public/ui/ziyo_idle_face.webp", ac493c77: "public/ui/ziyo_wave_half.webp", d754f11c: "public/ui/lola_wave_half.webp",
  "76d54cf6": "public/ui/lola_idle_face.webp", "43413839": "public/ui/blokbek_idle_face.webp", "749210c1": "public/ui/ziyo_cheer_half.webp",
  "23e8f920": "public/ui/ziyo_cheer_half.webp", "580b7c1a": "public/ui/island.webp", "37162549": "docs/design/buddy-design-v4/renders/map.jpg",
  d3373182: "public/ui/ziyo_point_full.webp", f0800c1b: "public/ui/ziyo_thumbs_half.webp", "9dd4a8dd": "public/ui/ziyo_think1.webp",
  "8c2c1a24": "public/ui/ziyo_wave_half.webp", "7799b4d8": "public/ui/ziyo_idle_half.webp", "098627c8": "docs/design/buddy-design-v4/renders/sc_write.jpg",
  bb4cffc5: "docs/design/buddy-design-v4/renders/sc_ask.jpg", d82d7706: "docs/design/buddy-design-v4/renders/sc_cheer.jpg",
  "5d212991": "docs/design/buddy-design-v4/renders/sc_wave.jpg", f8418f72: "docs/design/game-art/game-tezkor-hisob.webp",
  "1287298a": "docs/design/game-art/game-blok-minorasi.webp", "9ecacbc6": "docs/design/game-art/game-qizil-avtobus.webp",
};
const canvas = JSON.parse(fs.readFileSync(path.join(DIR, "canvas.json"), "utf8"));
const names = Object.keys(canvas.boards).map((f) => f.replace(".dc.html", "")).filter((n) => !only || only.includes(n));
const TYPES = { ".webp": "image/webp", ".jpg": "image/jpeg", ".png": "image/png", ".html": "text/html" };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split("?")[0]);
  let file;
  if (u.startsWith("/_blob/")) file = BLOB[Object.keys(BLOB).find((k) => u.slice(7).startsWith(k))];
  else file = path.join(DIR, u.slice(1));
  if (!file || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const port = server.address().port;
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
for (const n of names) {
  await page.goto(`http://localhost:${port}/${n}.dc.html`, { waitUntil: "load" });
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, `${n}.png`) });
  console.log(n);
}
await browser.close();
server.close();
