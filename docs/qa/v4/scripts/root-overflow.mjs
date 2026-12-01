// To2-qa v4: sideways scroll on "/" for a returning guest and a fresh visitor, sampled over 6 s.
import { chromium } from "@playwright/test";
const BASE = process.argv[2] ?? "http://localhost:5218";
const b = await chromium.launch();
for (const guest of [true, false]) for (const w of [360, 390]) {
  const ctx = await b.newContext({ viewport: { width: w, height: 844 }, isMobile: true, hasTouch: true, baseURL: BASE });
  const page = await ctx.newPage(); await page.route("**/api/tts**", (x) => x.fulfill({ status: 204 }));
  if (guest) await page.request.post("/api/user", { data: { nickname: "QA", grade: 5, characterId: "ziyo" } });
  await page.goto("/");
  const s = [];
  for (let i = 0; i < 12; i++) { await page.waitForTimeout(500); s.push(await page.evaluate(() => `${location.pathname}:${document.documentElement.scrollWidth - document.documentElement.clientWidth}`)); }
  const canScroll = await page.evaluate(() => { scrollTo(50, scrollY); return scrollX; });
  console.log(`${guest ? "returning guest" : "fresh visitor"} @${w}: ${s.join(" ")} | window.scrollTo(50) → scrollX ${canScroll}`);
  await ctx.close();
}
await b.close();
