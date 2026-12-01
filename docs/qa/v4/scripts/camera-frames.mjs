// To2-qa v4: per-frame camera scale/translate of the v4 lesson around (a) the first answer sheets and (b) "Davom etish"
// after a right answer → the next write (push-in). Finds frame-to-frame jumps (cuts / pops) outside calm mode.
//   node docs/qa/v4/scripts/camera-frames.mjs http://localhost:5218
import { chromium } from "@playwright/test";
import fs from "node:fs";
const BASE = process.argv[2] ?? "http://localhost:5218";
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, baseURL: BASE });
const page = await ctx.newPage();
await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
await page.request.post("/api/user", { data: { nickname: "QA", grade: 5, characterId: "ziyo" } });
await page.addInitScript(() => {
  for (const k of Object.keys(localStorage)) if (k.startsWith("to2:stage-lesson")) localStorage.removeItem(k);
  window.__cf = [];
  const f = () => {
    const w = document.querySelector('[role="img"] > div');
    const L = document.querySelector('[data-testid="stage-lesson"]');
    if (w && L) {
      const m = getComputedStyle(w).transform.match(/matrix\(([^)]+)\)/);
      if (m) {
        const v = m[1].split(",").map(Number);
        window.__cf.push({ t: Math.round(performance.now()), s: v[0], x: v[4], y: v[5], panel: L.dataset.panel, step: +L.dataset.step, h: Math.round(document.querySelector('[role="img"]').getBoundingClientRect().height) });
      }
    }
    requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
});
await page.goto("/lesson/nat-mul?ui=v4");
const s = page.getByTestId("start");
await s.waitFor({ timeout: 30000 }).catch(() => {});
if (await s.isVisible()) await s.click();
await page.waitForSelector('[data-panel="ask"]', { timeout: 180000 });
const tiles = page.getByRole("group", { name: "Javob variantlari" });
await tiles.getByRole("button", { name: "20", exact: true }).click();
await page.waitForTimeout(1200);
await page.getByTestId("right-sheet").getByRole("button", { name: "Davom etish" }).click();
await page.waitForTimeout(3000);
const cf = await page.evaluate(() => window.__cf);
const lines = [];
for (let i = 1; i < cf.length; i++) {
  const a = cf[i - 1], c = cf[i];
  const ds = Math.abs(c.s - a.s), dy = Math.abs(c.y - a.y), dx = Math.abs(c.x - a.x);
  if (ds > 0.02 || dy > 15 || dx > 15 || a.h !== c.h) lines.push(`${c.t} ms step ${c.step} ${a.panel}→${c.panel}: scale ${a.s.toFixed(3)}→${c.s.toFixed(3)}, x ${a.x.toFixed(0)}→${c.x.toFixed(0)}, y ${a.y.toFixed(0)}→${c.y.toFixed(0)}, stage height ${a.h}→${c.h} px (one frame, ${c.t - a.t} ms)`);
}
const out = [`${cf.length} frames; jumps > 0.02 scale or > 15 px in one frame:`, ...lines].join("\n");
console.log(out);
fs.writeFileSync("docs/qa/v4/lesson/camera-frames.log", out + "\n");
await b.close();
