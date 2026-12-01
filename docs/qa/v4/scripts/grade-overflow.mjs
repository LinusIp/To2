// To2-qa v4 re-check: what overflows /onboarding?s=grade at 360 px with textScale 1.5?
import { chromium } from "@playwright/test";
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 360, height: 844 }, isMobile: true, hasTouch: true, baseURL: process.argv[2] ?? "http://localhost:5218" });
const page = await ctx.newPage(); await page.addInitScript(() => localStorage.setItem("to2-a11y", JSON.stringify({ asked: true, presets: [], textScale: 1.5 })));
await page.request.post("/api/user", { data: { nickname: "QA", grade: 5, characterId: "ziyo" } });
await page.goto("/onboarding?s=grade"); await page.waitForTimeout(2000);
console.log(JSON.stringify(await page.evaluate(() => [...document.querySelectorAll("body *")].filter((e) => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1 && e.children.length === 0).slice(0, 5).map((e) => `${e.tagName} "${e.textContent.trim().slice(0, 40)}" right=${Math.round(e.getBoundingClientRect().right)} parent=${e.parentElement.className.slice(0, 60)}`))));
await page.screenshot({ path: "docs/qa/v4/recheck/native/grade-360-150.png", fullPage: false });
await b.close();
