// Buddy UI v2: phone screenshots of the built screens next to the mockup PNGs (docs/mockups/v2).
//   node scripts/v2-compare.mjs [baseUrl=http://localhost:5181] [outDir=docs/screenshots/v2/compare] [--only=2,7]
// Uses a guest learner (POST /api/user) and stubs /api/tts, so it spends 0 VoiceLab credits.
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const BASE = args[0] ?? "http://localhost:5181";
const OUT = args[1] ?? "docs/screenshots/v2/compare";
const only = process.argv.find((a) => a.startsWith("--only="))?.split("=")[1]?.split(",");
fs.mkdirSync(OUT, { recursive: true });

// mockup PNG → how to reach the built screen (route, optional action after load)
const SCREENS = [
  { id: "1", mock: "1-xush-kelibsiz.png", route: "/", fresh: true },
  { id: "2", mock: "2-dunyo-xaritasi.png", route: "/home" },
  { id: "3", mock: "3-fan-mavzular.png", route: "/fan/matematika" },
  { id: "4", mock: "4-mavzu-minorasi.png", route: "/tower/kasrlar?course=matematika", keepScroll: true },
  { id: "5", mock: "5-dars.png", route: "/lesson/frac-add-unlike" },
  { id: "6", mock: "6-mashq.png", route: "/practice/frac-add-unlike" },
  { id: "7", mock: "7-o-yinlar.png", route: "/games" },
  { id: "8", mock: "8-blok-minorasi.png", route: "/games/tower" },
  { id: "9", mock: "9-qizil-avtobus-ingliz-tili.png", route: "/games/bus" },
  { id: "10", mock: "10-kasb-sinovi.png", route: "/games/mission?skill=geo-area-rect" },
  { id: "9a", mock: "9a-juftini-top-karta-o-yini.png", route: "/games/memory" },
  { id: "9b", mock: "9b-tezkor-hisob-poyga.png", route: "/games/speed" },
  { id: "11", mock: "11-ustoz-tanlash.png", route: "/tutors" },
  { id: "12", mock: "12-profil.png", route: "/profile" },
  { id: "13", mock: "13-qulaylik.png", route: "/qulaylik" },
].filter((s) => !only || only.includes(s.id));

const browser = await chromium.launch();
const START = /^(boshlash|o'ynash|ishni boshlash)(\s*·.*)?$/i;
for (const s of SCREENS) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, baseURL: BASE });
  const page = await ctx.newPage();
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  if (!s.fresh) {
    const r = await page.request.post("/api/user", { data: { nickname: "Aziz", grade: 7, characterId: "lola" } });
    if (!r.ok()) console.warn("guest failed", r.status());
  }
  await page.goto(s.route, { waitUntil: "load" });
  await page.waitForTimeout(2500);
  // games open on an intro card: start them so the shot shows play, like the mockup
  if (s.route.startsWith("/games/")) {
    const start = page.getByRole("button", { name: START }).first();
    if (await start.isVisible().catch(() => false)) await start.click();
    await page.waitForTimeout(2000);
  }
  // let images fade in / lazy images load
  // (the tower scrolls itself to the current stop: leave it where it put itself)
  if (!s.keepScroll) await page.evaluate(async () => { for (const y of [400, 800, 0]) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 400)); } });
  await page.waitForTimeout(1200);
  const built = path.join(OUT, `${s.id}-built.png`);
  await page.screenshot({ path: built });
  await ctx.close();

  // side by side: mockup | built, same height
  const pair = await browser.newPage({ viewport: { width: 860, height: 900 }, deviceScaleFactor: 1 });
  // a page built with setContent can't load file:// images, so embed both as data URLs
  const mockUrl = "data:image/png;base64," + fs.readFileSync(path.resolve("docs/mockups/v2", s.mock)).toString("base64");
  const builtUrl = "data:image/png;base64," + fs.readFileSync(path.resolve(built)).toString("base64");
  await pair.setContent(`<body style="margin:0;background:#e9e4da;font:600 15px system-ui;display:flex;gap:20px;padding:12px 20px">
    <figure style="margin:0"><figcaption>Mockup · ${s.mock}</figcaption><div style="width:390px;height:844px;overflow:hidden"><img src="${mockUrl}" style="width:390px;display:block;margin-top:-30px"></div></figure>
    <figure style="margin:0"><figcaption>Built · ${BASE.replace(/^https?:\/\//, "")}${s.route}</figcaption><img src="${builtUrl}" style="width:390px;height:844px;display:block"></figure></body>`);
  await pair.waitForTimeout(400);
  await pair.screenshot({ path: path.join(OUT, `${s.id}-compare.png`) });
  await pair.close();
  console.log(`${s.id}: ${s.route} → ${s.id}-compare.png`);
}
await browser.close();
