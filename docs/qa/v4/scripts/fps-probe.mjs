// To2-qa v4: rAF frame rate under Chrome 4× CPU throttle at 390×844, DPR 2.625 (a mid-range Android), GPU GL.
//  - /dev/tutor (bare stage) idle, 4 s
//  - the v4 lesson (/lesson/nat-mul?ui=v4): talking, writing (+ push-in + IK), waiting on a question
//  - the race (/games/speed) while racing
//   node docs/qa/v4/scripts/fps-probe.mjs http://localhost:5218 [throttle=4] [swiftshader]
import { chromium } from "@playwright/test";
import fs from "node:fs";

const [BASE = "http://localhost:5218", thr = "4", sw] = process.argv.slice(2);
const args = sw ? [] : ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"];
const b = await chromium.launch({ args });
const lines = [];
const out = (l) => (lines.push(l), console.log(l), fs.writeFileSync(`docs/qa/v4/logs/fps${sw ? "-swiftshader" : ""}.log`, lines.join("\n") + "\n"));
async function page0() {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true, baseURL: BASE });
  const page = await ctx.newPage();
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  await page.addInitScript(() => {
    localStorage.setItem("to2-a11y", JSON.stringify({ asked: true, presets: [] }));
    for (const k of Object.keys(localStorage)) if (k.startsWith("to2:stage-lesson")) localStorage.removeItem(k);
  });
  await page.request.post("/api/user", { data: { nickname: "QA", grade: 5, characterId: "ziyo" } });
  const cdp = await ctx.newCDPSession(page);
  return { ctx, page, cdp };
}
const fps = (page, ms) =>
  page.evaluate(
    (ms) =>
      new Promise((done) => {
        const ts = [];
        const t0 = performance.now();
        const f = (t) => {
          ts.push(t);
          if (t - t0 < ms) requestAnimationFrame(f);
          else {
            const g = ts.slice(1).map((x, i) => x - ts[i]).sort((a, b) => a - b);
            done({ fps: (1000 * g.length) / (ts[ts.length - 1] - ts[0]), p95: g[Math.floor(g.length * 0.95)], worst: g[g.length - 1], long: g.filter((x) => x > 50).length, n: g.length });
          }
        };
        requestAnimationFrame(f);
      }),
    ms,
  );
const fmt = (label, r) => out(`${label}: ${r.fps.toFixed(1)} fps, p95 ${r.p95.toFixed(1)} ms, worst ${r.worst.toFixed(0)} ms, ${r.long}/${r.n} frames > 50 ms`);
const gl = await (async () => {
  const { ctx, page } = await page0();
  await page.goto("/maxfiylik");
  const r = await page.evaluate(() => {
    const c = document.createElement("canvas").getContext("webgl");
    const e = c?.getExtension("WEBGL_debug_renderer_info");
    return e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : "no webgl";
  });
  await ctx.close();
  return r;
})();
out(`GL renderer: ${gl}; CPU throttle ${thr}×; viewport 390×844 @ DPR 2.625`);
{
  const { ctx, page, cdp } = await page0();
  await page.goto("/dev/tutor?bare=1");
  await page.waitForTimeout(8000);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: +thr });
  await page.waitForTimeout(1000);
  fmt("/dev/tutor idle", await fps(page, 4000));
  await ctx.close();
}
{
  const { ctx, page, cdp } = await page0();
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: +thr });
  const t0 = Date.now();
  await page.goto("/lesson/nat-mul?ui=v4");
  const s = page.getByTestId("start");
  await page.waitForTimeout(1500);
  // dev only: the hydration-error overlay (vinext) covers "Darsni boshlash" — remove it, then tap normally
  const overlay = await page.evaluate(() => { let n = 0; const st = document.querySelector('[data-testid="start"]'); if (st) { const r = st.getBoundingClientRect(); let top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); while (top && top.parentElement && top.parentElement !== document.body) top = top.parentElement; if (top && !st.contains(top) && !top.contains(st)) { top.remove(); n++; } } return n; });
  out(`dev error overlays removed: ${overlay}; "Darsni boshlash" visible: ${await s.isVisible().catch(() => false)}`);
  if (await s.isVisible().catch(() => false)) await s.click({ timeout: 10000 }).catch((e) => out("start tap failed: " + e.message.split("\n")[0])); // the lesson starts by itself when no tap is needed
  await page.waitForSelector('[data-ready="1"]', { state: "attached", timeout: 120000 });
  out(`lesson ready (stage + tutor) in ${((Date.now() - t0) / 1000).toFixed(1)} s at ${thr}× CPU`);
  await page.waitForFunction(() => (document.querySelector('[data-testid="caption"]')?.textContent ?? "").length > 3, null, { timeout: 60000 });
  fmt("lesson talking (intro)", await fps(page, 3000));
  await page.waitForFunction(() => document.querySelector('[data-testid="tutor-mode"]')?.textContent === "doskaga yozmoqda", null, { timeout: 180000 });
  await page.waitForTimeout(600);
  fmt("lesson writing + push-in + IK", await fps(page, 3000));
  await page.waitForSelector('[data-panel="ask"]', { timeout: 240000 });
  fmt("lesson question (idle)", await fps(page, 3000));
  await ctx.close();
}
{
  const { ctx, page, cdp } = await page0();
  await page.goto("/games/speed?skill=nat-mul");
  await page.waitForFunction(() => !document.querySelector('[data-testid="race-go"]')?.hasAttribute("disabled"), null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: +thr });
  await page.getByTestId("race-go").click();
  await page.waitForSelector('[data-phase="racing"]', { timeout: 20000 });
  fmt("race (racing)", await fps(page, 3000));
  await ctx.close();
}
fs.writeFileSync(`docs/qa/v4/logs/fps${sw ? "-swiftshader" : ""}.log`, lines.join("\n") + "\n");
await b.close();
