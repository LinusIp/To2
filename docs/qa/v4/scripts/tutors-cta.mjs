// To2-qa v4: is the Tutors screen's one primary button ("Ziyodan so'rash") on screen at 390x844?
import { chromium } from "@playwright/test";
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, baseURL: process.argv[2] ?? "http://localhost:5218" });
const page = await ctx.newPage(); await page.request.post("/api/user", { data: { nickname: "QA", grade: 5, characterId: "ziyo" } });
await page.goto("/tutors"); await page.waitForTimeout(2000);
const r = await page.evaluate(() => { const els = [...document.querySelectorAll("a,button")].filter((e) => /so.rash/i.test(e.textContent ?? "")); const tab = document.querySelector('[data-testid="tabbar"]')?.getBoundingClientRect();
  return { found: els.map((e) => { const x = e.getBoundingClientRect(); return `${e.textContent.trim()} @ y ${Math.round(x.top)}–${Math.round(x.bottom)}`; }), tabbarTop: tab ? Math.round(tab.top) : null, docH: document.documentElement.scrollHeight, vh: innerHeight }; });
console.log(JSON.stringify(r));
await b.close();
