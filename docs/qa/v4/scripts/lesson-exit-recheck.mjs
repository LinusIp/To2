// To2-qa v4: LessonRight (wait for the green sheet) + LessonExit layout check (where is "Chiqish"?).
import { chromium } from "@playwright/test";
const BASE = process.argv[2] ?? "http://localhost:5218";
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, baseURL: BASE });
const page = await ctx.newPage();
await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
await page.request.post("/api/user", { data: { nickname: "QA", grade: 5, characterId: "ziyo" } });
await page.addInitScript(() => Object.keys(localStorage).filter((k) => k.startsWith("to2:stage-lesson")).forEach((k) => localStorage.removeItem(k)));
await page.goto("/lesson/nat-mul?ui=v4&speed=3");
await page.waitForSelector('[data-panel="ask"]', { timeout: 180000 });
const t = Date.now();
await page.getByRole("group", { name: "Javob variantlari" }).getByRole("button", { name: "20", exact: true }).click();
await page.getByTestId("right-sheet").waitFor();
console.log("tap → right sheet:", Date.now() - t, "ms");
await page.waitForTimeout(400);
await page.screenshot({ path: "docs/qa/v4/recheck/lesson/5-LessonRight.png" });
await page.getByRole("button", { name: "Darsni yopish" }).click();
await page.waitForTimeout(1200);
await page.screenshot({ path: "docs/qa/v4/recheck/lesson/9-LessonExit.png" });
const boxes = await page.evaluate(() => {
  const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return `${Math.round(b.left)},${Math.round(b.top)} ${Math.round(b.width)}×${Math.round(b.height)} pos=${getComputedStyle(e).position} bg=${getComputedStyle(e).backgroundColor} color=${getComputedStyle(e).color}`; };
  const d = document.querySelector('[role="dialog"]');
  return { dialog: r(d), title: r(d?.querySelector("h2, h1, [id]")), stay: r(document.querySelector('[data-testid="exit-stay"]')), leave: r(document.querySelector('[data-testid="exit-leave"]')), leaveText: document.querySelector('[data-testid="exit-leave"]')?.textContent, vh: innerHeight };
});
console.log(JSON.stringify(boxes, null, 1));
await b.close();
