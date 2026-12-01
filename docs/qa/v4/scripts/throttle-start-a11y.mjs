// To2-qa v4: the v4 lesson cold start at 4× CPU throttle (GPU): when does the caption start, when is data-ready=1,
// is "Darsni boshlash" shown? Samples every second for 60 s.
import { chromium } from "@playwright/test";
const BASE = process.argv[2] ?? "http://localhost:5218"; const thr = +(process.argv[3] ?? 4);
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true, baseURL: BASE });
const page = await ctx.newPage(); await page.route("**/api/tts**", (x) => x.fulfill({ status: 204 }));
page.on("pageerror", (e) => console.log("pageerror:", e.message.slice(0, 90)));
await page.request.post("/api/user", { data: { nickname: "QA", grade: 5, characterId: "ziyo" } });
await page.addInitScript(() => localStorage.setItem("to2-a11y", JSON.stringify({ asked: true, presets: [] })));
await page.addInitScript(() => Object.keys(localStorage).filter((k) => k.startsWith("to2:stage-lesson")).forEach((k) => localStorage.removeItem(k)));
const cdp = await ctx.newCDPSession(page); await cdp.send("Emulation.setCPUThrottlingRate", { rate: thr });
const t0 = Date.now(); await page.goto("/lesson/nat-mul?ui=v4", { waitUntil: "load" }); console.log("load event", Date.now() - t0, "ms");
let clicked = false;
for (let i = 0; i < 60; i++) {
  const s = await page.evaluate(() => { const L = document.querySelector('[data-testid="stage-lesson"]'); return L ? `ready=${L.dataset.ready} status=${L.dataset.status} step=${L.dataset.step} panel=${L.dataset.panel} mode=${document.querySelector('[data-testid="tutor-mode"]')?.textContent} start=${!!document.querySelector('[data-testid="start"]')} cap="${(document.querySelector('[data-testid="caption"]')?.textContent ?? "").slice(0, 30)}"` : "no lesson"; });
  if (i % 3 === 0 || i < 6) console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s: ${s}`);
  if (!clicked && s.includes("start=true") && i >= 0) { await page.getByTestId("start").click({ force: true, timeout: 3000 }).catch((e) => console.log("click failed", e.message.slice(0, 60))); clicked = true; console.log("clicked start"); }
  if (s.includes("ready=1") && s.includes("step=1")) break;
  await page.waitForTimeout(1000);
}
await b.close();
