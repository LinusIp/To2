// QA M1 probe: 360 px wide, text 150 % (to2-a11y textScale 1.5): the lesson tutor row's report ("Xabar berish") and
// replay buttons must be inside the viewport, be the top element at their centre, and react to a tap.
// usage: node m1probe.mjs <outdir> [width=360] [height=740]
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire("/home/user/To2/package.json");
const { chromium } = require("playwright");
const BASE = process.env.BASE ?? "http://localhost:5218";
const out = process.argv[2] ?? ".";
const W = Number(process.argv[3] ?? 360), H = Number(process.argv[4] ?? 740);
const SKILL = process.env.SKILL ?? "nat-place-value";
const SCALE = Number(process.env.SCALE ?? 1.5);
fs.mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
const logs = [];
page.on("pageerror", (e) => logs.push("pageerror: " + String(e).slice(0, 300)));
await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
await page.addInitScript((s) => {
  for (const k of Object.keys(localStorage)) if (k.startsWith("to2:stage-lesson")) localStorage.removeItem(k);
  localStorage.setItem("to2-a11y", JSON.stringify({ textScale: s, asked: true }));
}, SCALE);
await page.request.post(BASE + "/api/user", { data: { nickname: "QA", grade: 6, characterId: "ziyo" } });
await page.goto(`${BASE}/lesson/${SKILL}`);
const startBtn = page.getByTestId("start");
await startBtn.waitFor({ state: "visible", timeout: 60000 }).catch(() => {});
if (await startBtn.isVisible()) await startBtn.click();
await page.getByTestId("stage-lesson").waitFor({ state: "visible", timeout: 60000 });
// wait until there is a caption (report needs captionText) and the row is ready
await page.waitForFunction(() => (document.querySelector('[data-testid="caption"]')?.textContent ?? "").length > 3, null, { timeout: 60000 }).catch(() => {});
await page.waitForTimeout(1500);

const measure = () => page.evaluate(() => {
  const r = {};
  r.dataText = document.documentElement.getAttribute("data-text");
  r.rootFont = getComputedStyle(document.documentElement).fontSize;
  r.vw = innerWidth; r.vh = innerHeight; r.scrollW = document.documentElement.scrollWidth;
  for (const id of ["report", "replay"]) {
    const b = document.querySelector(`[data-testid="${id}"]`);
    if (!b) { r[id] = null; continue; }
    const bb = b.getBoundingClientRect();
    const cx = bb.left + bb.width / 2, cy = bb.top + bb.height / 2;
    const top = document.elementFromPoint(cx, cy);
    r[id] = { text: b.textContent.trim(), aria: b.getAttribute("aria-label"), left: Math.round(bb.left), right: Math.round(bb.right), top: Math.round(bb.top), bottom: Math.round(bb.bottom),
      w: Math.round(bb.width), h: Math.round(bb.height), disabled: b.disabled, inViewport: bb.left >= 0 && bb.right <= innerWidth && bb.top >= 0 && bb.bottom <= innerHeight,
      hitSelf: !!top && (top === b || b.contains(top)), fontSize: getComputedStyle(b).fontSize };
  }
  const row = document.querySelector('[data-testid="tutor-mode"]')?.parentElement;
  if (row) { const bb = row.getBoundingClientRect(); r.row = { left: Math.round(bb.left), right: Math.round(bb.right), top: Math.round(bb.top), bottom: Math.round(bb.bottom), h: Math.round(bb.height) }; }
  return r;
});
const m = await measure();
await page.screenshot({ path: `${out}/lesson-${W}-text${Math.round(SCALE * 100)}.png` });
// tap them: report should open the report sheet; replay should not throw and the lesson should keep going
const taps = {};
for (const id of ["replay", "report"]) {
  const b = page.getByTestId(id);
  try {
    await b.tap({ timeout: 5000 });
    await page.waitForTimeout(800);
    taps[id] = "tapped";
    if (id === "report") {
      const dlg = await page.locator('[role="dialog"]').count();
      taps.reportDialogs = dlg;
      await page.screenshot({ path: `${out}/report-open-${W}-text${Math.round(SCALE * 100)}.png` });
    }
  } catch (e) { taps[id] = "FAILED: " + String(e).split("\n")[0].slice(0, 200); }
}
const res = { W, H, SCALE, SKILL, m, taps, logs };
fs.writeFileSync(`${out}/m1-${W}-text${Math.round(SCALE * 100)}.json`, JSON.stringify(res, null, 1));
console.log(JSON.stringify(res));
await browser.close();
