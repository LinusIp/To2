// Frame rate of the v4 lesson (/lesson/<skill>?ui=v4) on a phone viewport with Chrome CPU throttling, on the GPU:
// while the tutor talks (intro), writes on the board (fixed camera), and waits on a question. Needs the mock dev server.
//   node scripts/lesson-v4-perf.mjs http://localhost:5212 [cpuThrottle=4] [calm]
import { chromium } from "@playwright/test";
const [base = "http://localhost:5212", thr = "4", calm] = process.argv.slice(2);
const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true, reducedMotion: calm ? "reduce" : "no-preference" });
const page = await ctx.newPage();
page.on("pageerror", (e) => console.log("[pageerror]", e.message));
await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
await page.request.post(`${base}/api/user`, { data: { nickname: "Perf", grade: 6, characterId: "ziyo" } });
await page.addInitScript(() => Object.keys(localStorage).filter((k) => k.startsWith("to2:stage-lesson")).forEach((k) => localStorage.removeItem(k)));
const cdp = await ctx.newCDPSession(page);
await cdp.send("Emulation.setCPUThrottlingRate", { rate: +thr });
const t0 = Date.now();
await page.goto(`${base}/lesson/frac-add-unlike`, { waitUntil: "load" });
await Promise.race([page.waitForSelector('[data-testid="start"]', { timeout: 120000 }).then((b) => b.click()), page.waitForSelector('[data-ready="1"]', { timeout: 120000 })]);
await page.waitForSelector('[data-ready="1"]', { timeout: 120000 });
console.log(`ready (stage + tutor) in ${((Date.now() - t0) / 1000).toFixed(1)} s at ${thr}× CPU`);
await page.evaluate(() => {
  window.__f = [];
  let last = performance.now();
  const loop = (t) => { window.__f.push(t - last); last = t; requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
});
const sample = async (label, ms) => {
  await page.evaluate(() => { window.__f = []; window.__stage.stats(); });
  await page.waitForTimeout(ms);
  const f = (await page.evaluate(() => window.__f.slice(1))).sort((a, b) => a - b);
  const avg = f.reduce((a, b) => a + b, 0) / f.length;
  const s = await page.evaluate(() => window.__stage.stats());
  console.log(`${label}: ${(1000 / avg).toFixed(1)} fps avg, p95 frame ${f[Math.floor(f.length * 0.95)].toFixed(1)} ms, ${f.filter((x) => x > 50).length}/${f.length} frames > 50 ms, worst ${f[f.length - 1].toFixed(0)} ms; three ${s.ms.toFixed(2)} ms/frame, ${s.calls} draw calls, ${(s.triangles / 1000).toFixed(1)}k tris, dpr ${s.dpr}`);
};
await sample("talking (intro)", 3000);
await page.waitForFunction(() => document.querySelector('[data-testid="tutor-mode"]')?.textContent === "doskaga yozmoqda", null, { timeout: 120000 });
await page.waitForTimeout(800);
await sample("writing + IK (fixed camera)", 3000);
await page.waitForSelector('[data-panel="ask"]', { timeout: 180000 });
await sample("question (idle)", 3000);
await browser.close();
