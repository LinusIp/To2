// Lesson look check for the createTutor refactor (REPORT.md "createTutor"): each playable tutor in the
// lesson at 390×844, frozen at 3 moments — talking to the learner (mouth open: lip-sync), mid-turn to the
// board, and writing (chalk on the tip). Run it on the old and the new code and compare.
//   node scripts/tutor-embed-shots.mjs http://localhost:5182 <outDir> <prefix: before|after>
// Dev server only (window.__tutor exists only outside production). 0 credits: TTS is stubbed, so the
// mouth follows the caption-text envelope (the same path as a muted lesson).
import fs from "node:fs";
import { chromium } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:5182";
const out = process.argv[3] ?? "shots";
const prefix = process.argv[4] ?? "after";
fs.mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ headless: true });
const log = [];
for (const id of ["blokbek", "lola", "ziyo"]) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  const r = await page.request.post(`${base}/api/user`, { data: { nickname: "Shots", grade: 6, characterId: id } });
  if (!r.ok()) throw new Error(`/api/user ${r.status()}`);
  await page.goto(`${base}/lesson/frac-add-unlike`, { waitUntil: "networkidle" });
  await page.waitForFunction(() => !!window.__tutor?.ch?.faceSwap, null, { timeout: 60_000 });
  const start = page.getByRole("button", { name: /Darsni boshlash|Davom etish/ }).first();
  if (await start.isVisible().catch(() => false)) await start.click();
  // a watcher in the page: freeze the animation clock the first time each moment happens
  await page.evaluate(() => {
    const T = window.__tutor;
    const w = (window.__shots = { hit: "", done: new Set(), states: new Set(), mouths: new Set(), enter: 0, last: "" });
    const tick = (now) => {
      const st = T.anim.state;
      if (st !== w.last) {
        w.last = st;
        w.enter = now;
      }
      w.states.add(st);
      const m = T.ch.faceSwap.mouths.findIndex((o) => o.visible);
      if (m >= 0) w.mouths.add(m);
      const inState = now - w.enter;
      if (!w.hit && T.anim.speed > 0) {
        const want =
          !w.done.has("talk") && st === "talk" && m >= 2 ? "talk"
          : !w.done.has("turn") && st === "turnToBoard" && inState > 170 ? "turn"
          : !w.done.has("write") && st === "write" && inState > 500 && T.ch.armW.chalk?.visible ? "write"
          : "";
        if (want) {
          w.hit = want;
          w.done.add(want);
          T.anim.speed = 0;
        }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  for (let n = 0; n < 3; n++) {
    const hit = await page
      .waitForFunction(() => window.__shots.hit || null, null, { timeout: 40_000 })
      .then((h) => h.jsonValue())
      .catch(() => "");
    if (!hit) break;
    await page.waitForTimeout(250);
    const file = `${out}/${prefix}-${id}-${hit}.png`;
    await page.screenshot({ path: file });
    console.log("saved", file);
    await page.evaluate(() => {
      window.__shots.hit = "";
      window.__tutor.anim.speed = 1;
    });
  }
  const seen = await page.evaluate(() => ({ done: [...window.__shots.done], states: [...window.__shots.states], mouths: [...window.__shots.mouths].sort() }));
  log.push({ id, ...seen });
  console.log(id, JSON.stringify(seen));
  await ctx.close();
}
fs.writeFileSync(`${out}/${prefix}-states.json`, JSON.stringify(log, null, 2));
await browser.close();
