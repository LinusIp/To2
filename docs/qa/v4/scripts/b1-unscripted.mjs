// To2-qa v4 re-check B1: a non-scripted skill (frac-add-like) on the v4 stage after "Darsni boshlash": does it play?
import { chromium } from "@playwright/test";
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, baseURL: process.argv[2] ?? "http://localhost:5218" });
const page = await ctx.newPage(); await page.route("**/api/tts**", (x) => x.fulfill({ status: 204 }));
page.on("pageerror", (e) => console.log("pageerror", e.message.slice(0, 120)));
await page.request.post("/api/user", { data: { nickname: "QA", grade: 5, characterId: "ziyo" } });
await page.goto("/lesson/frac-add-like"); await page.waitForTimeout(2500);
if (await page.getByTestId("start").isVisible().catch(() => false)) await page.getByTestId("start").click();
const caps = [];
for (let i = 0; i < 30; i++) { const c = (await page.getByTestId("caption").textContent().catch(() => "")) ?? ""; if (c && caps[caps.length - 1] !== c) caps.push(c); const p = await page.getByTestId("stage-lesson").getAttribute("data-panel"); if (p === "ask" || p === "type") { console.log("reached panel", p); break; } await page.waitForTimeout(1000); }
console.log("captions:", caps.map((c) => c.slice(0, 50)).join(" | "));
await page.screenshot({ path: "docs/qa/v4/recheck/lesson/unscripted-frac-add-like.png" });
await b.close();
