// /dev/stage frame rate (page rAF) with Chrome CPU throttling, on the GPU. Needs the dev server on :5202.
// usage: node scripts/stage-perf.mjs <w> <h> <deviceScaleFactor> <cpuThrottle> [calm]
import { chromium } from "@playwright/test";
const [w, h, dsf, thr, calm] = process.argv.slice(2);
const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dsf });
const page = await ctx.newPage();
page.on("pageerror", (e) => console.log("[pageerror]", e.message));
await page.goto("http://localhost:5202/dev/stage", { waitUntil: "load" });
await page.waitForSelector('main[data-phase="rest"]', { timeout: 60000 });
if (calm) await page.getByRole("button", { name: "Sokin rejim" }).click();
await page.getByRole("button", { name: "Ovoz" }).click();
const cdp = await ctx.newCDPSession(page);
await cdp.send("Emulation.setCPUThrottlingRate", { rate: +thr });
await page.evaluate(() => {
  const w = window;
  w.__f = [];
  let last = performance.now();
  const loop = (t) => { w.__f.push(t - last); last = t; requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
});
const sample = async (label, ms) => {
  await page.evaluate(() => (window.__f = []));
  await page.waitForTimeout(ms);
  const f = await page.evaluate(() => window.__f.slice(1));
  f.sort((a, b) => a - b);
  const avg = f.reduce((a, b) => a + b, 0) / f.length;
  const p95 = f[Math.floor(f.length * 0.95)];
  const s = await page.evaluate(() => window.__stage.stats());
  console.log(`${label}: ${(1000 / avg).toFixed(1)} fps avg, p95 frame ${p95.toFixed(1)} ms, ${f.filter((x) => x > 50).length} frames >50ms of ${f.length}; three ${s.ms.toFixed(2)} ms/frame, ${s.calls} calls, dpr ${s.dpr}`);
};
await sample("rest", 3000);
await page.getByRole("button", { name: "Demo" }).click();
await page.waitForSelector('main[data-phase="writing"]', { timeout: 30000 });
await sample("writing+push", 2500);
await page.waitForSelector('main[data-phase="done"]', { timeout: 60000 });
await sample("done", 2000);
await browser.close();
