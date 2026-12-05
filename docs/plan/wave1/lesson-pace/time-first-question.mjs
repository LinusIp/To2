// Times ready -> first question on /lesson/<skill>?speed=<n> (Pixel 7, 375x812, TTS stubbed 204 = captions-only) and
// measures chalk-to-hand distance on every pen-down frame (same method as scripts/chalk-tip-check.mjs).
// SLACK=[floor,share] only works with a temporarily instrumented write.ts (globalThis.__slack), not the committed one.
// usage: node time.mjs <base> <skill> [speed]
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const [base, skill, speed = "4"] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" }).catch(() => chromium.launch());
const ctx = await browser.newContext({ ...devices["Pixel 7"], viewport: { width: 375, height: 812 }, baseURL: base });
const page = await ctx.newPage();
if (process.env.SLACK) await page.addInitScript((v) => { globalThis.__slack = JSON.parse(v); }, process.env.SLACK);
if (process.env.TUNE) await page.addInitScript((v) => { Object.assign(globalThis, JSON.parse(v)); }, process.env.TUNE);
const logs = [];
page.on("console", (m) => { const t = m.text(); if (t.startsWith("[pace]")) logs.push(t); });
page.on("pageerror", (e) => console.log("pageerror", e.message));
await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
const r = await page.request.post("/api/user", { data: { nickname: "Pace", grade: 6, characterId: "blokbek" } });
if (!r.ok()) throw new Error("user " + r.status());
await page.goto(`/lesson/${skill}?speed=${speed}`);
const lesson = page.getByTestId("stage-lesson");
const start = page.getByTestId("start");
await Promise.race([start.waitFor({ state: "visible", timeout: 60000 }).then(() => start.click()), lesson.and(page.locator('[data-ready="1"]')).waitFor({ timeout: 60000 })]).catch(() => {});
await page.locator('[data-testid="stage-lesson"][data-ready="1"]').waitFor({ timeout: 60000 });

await page.evaluate(() => {
  const s = window.__stage; const board = s.board;
  const chalkNode = s.tutor.root.getObjectByName("chalkW");
  const d = []; window.__tipD = d;
  const tipOf = () => {
    const snap = board.snapshot();
    if (!snap.active || snap.active.p <= 0.03 || snap.active.p >= 0.97) return null;
    const el = snap.board.els.find((e) => e.key === snap.active.key);
    if (!el) return null;
    const strokes = board.strokes(el.cmd, el.layer);
    const GAP = 18;
    const total = strokes.reduce((a, st) => a + st.len + GAP, 0);
    let at = snap.active.p * total;
    for (const st of strokes) {
      if (at <= st.len) {
        let acc = 0;
        for (let i = 1; i < st.pts.length; i++) {
          const [x0, y0] = st.pts[i - 1]; const [x1, y1] = st.pts[i];
          const seg = Math.hypot(x1 - x0, y1 - y0);
          if (acc + seg >= at) { const t = seg ? (at - acc) / seg : 0; return s.flatToWorld(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t); }
          acc += seg;
        }
        return null;
      }
      at -= st.len;
      if (at <= GAP) return null;
      at -= GAP;
    }
    return null;
  };
  let lastClock = board.clockMs();
  const loop = () => {
    if (window.__tipStop) return;
    const clk = board.clockMs(); const drawing = clk > lastClock + 0.5; lastClock = clk;
    const tip = drawing ? tipOf() : null;
    if (tip && chalkNode) { s.tutor.root.updateMatrixWorld(true); const m = chalkNode.matrixWorld.elements; d.push(Math.hypot(m[12] - tip.x, m[13] - tip.y)); }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
});
const t0 = Date.now();
const fpsT = setInterval(async () => { try { const st = await page.evaluate(() => window.__stage?.stats()); if (st) logs.push(`[fps] ${st.fps.toFixed(1)} ms ${st.ms.toFixed(1)}`); } catch {} }, 5000);
await page.locator('[data-testid="stage-lesson"][data-panel="ask"], [data-testid="stage-lesson"][data-panel="type"]').first().waitFor({ timeout: 300000 });
clearInterval(fpsT);
const s = (Date.now() - t0) / 1000;
const st = await page.evaluate(() => { window.__tipStop = true; const d = [...window.__tipD].sort((a, b) => a - b); const q = (p) => d[Math.min(d.length - 1, Math.floor(d.length * p))]; return { n: d.length, med: q(0.5), p90: q(0.9), p95: q(0.95), max: d[d.length - 1], over40: d.filter((x) => x > 40).length / d.length, over100: d.filter((x) => x > 100).length / d.length }; });
console.log(`${skill} speed=${speed}${process.env.SLACK ? " slack " + process.env.SLACK : ""}${process.env.TUNE ? " " + process.env.TUNE : ""}: ready -> first question ${s.toFixed(1)} s | chalk-to-tip (image px, ${st.n} pen-down frames) median ${st.med?.toFixed(0)} p90 ${st.p90?.toFixed(0)} p95 ${st.p95?.toFixed(0)} max ${st.max?.toFixed(0)} | >40px ${(st.over40 * 100).toFixed(0)}% >100px ${(st.over100 * 100).toFixed(0)}%`);
if (logs.length) console.log(logs.join("\n"));
await browser.close();
