// To2-qa v4: why can't "Darsni boshlash" be tapped on a cold lesson load at 4× CPU (after another context ran /dev/tutor)?
import { chromium } from "@playwright/test";
const BASE = process.argv[2] ?? "http://localhost:5218";
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const mk = async () => { const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true, baseURL: BASE });
  const page = await ctx.newPage(); await page.route("**/api/tts**", (x) => x.fulfill({ status: 204 }));
  await page.addInitScript(() => { localStorage.setItem("to2-a11y", JSON.stringify({ asked: true, presets: [] })); for (const k of Object.keys(localStorage)) if (k.startsWith("to2:stage-lesson")) localStorage.removeItem(k); });
  await page.request.post("/api/user", { data: { nickname: "QA", grade: 5, characterId: "ziyo" } }); return { ctx, page, cdp: await ctx.newCDPSession(page) }; };
{ const { ctx, page } = await mk(); await page.goto("/dev/tutor?bare=1"); await page.waitForTimeout(5000); await ctx.close(); }
const { page, cdp } = await mk(); await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
await page.goto("/lesson/nat-mul?ui=v4"); await page.waitForTimeout(3000);
const info = await page.evaluate(() => { const s = document.querySelector('[data-testid="start"]'); if (!s) return "no start"; const r = s.getBoundingClientRect(); const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
  return { rect: [r.x, r.y, r.width, r.height].map(Math.round), top: top === s || s.contains(top) ? "the button" : `${top?.tagName}.${top?.className}`, anim: getComputedStyle(s).animationName, tr: getComputedStyle(s).transform,
    ready: document.querySelector('[data-testid="stage-lesson"]')?.dataset.ready, mode: document.querySelector('[data-testid="tutor-mode"]')?.textContent, customEls: [...document.querySelectorAll("body > *")].map((e) => e.tagName).join(",") }; });
console.log(JSON.stringify(info));
await page.screenshot({ path: "docs/qa/v4/lesson/start-cold-4x.png" });
await page.getByTestId("start").click({ timeout: 8000 }).then(() => console.log("tap ok")).catch((e) => console.log("tap failed:", e.message.split("\n").slice(0, 6).join(" / ")));
await page.waitForTimeout(4000);
console.log("after: ready =", await page.getByTestId("stage-lesson").getAttribute("data-ready"), "| mode =", await page.getByTestId("tutor-mode").textContent());
await b.close();
