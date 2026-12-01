// To2-qa v4 re-check B1: does the app reach the v4 lesson without ?ui=v4 — Main's button, a scripted skill, a
// non-scripted skill (script from /api/tutor steps), and ?ui=v2 still gives the classic player?
import { chromium } from "@playwright/test";
const BASE = process.argv[2] ?? "http://localhost:5218";
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, baseURL: BASE });
const page = await ctx.newPage(); await page.route("**/api/tts**", (x) => x.fulfill({ status: 204 }));
await page.request.post("/api/user", { data: { nickname: "QA", grade: 5, characterId: "ziyo" } });
await page.goto("/home"); await page.waitForTimeout(2000);
const docs = []; page.on("request", (r) => r.resourceType() === "document" && docs.push(r.url()));
await page.getByRole("link", { name: /darsni boshlash/i }).first().click();
await page.waitForTimeout(5000);
console.log("Main → 'Darsni boshlash':", new URL(page.url()).pathname + new URL(page.url()).search, "| v4 stage:", await page.getByTestId("stage-lesson").count(), "| document loads:", docs.length);
for (const r of ["/lesson/nat-mul", "/lesson/frac-add-like", "/lesson/nat-mul?ui=v2"]) {
  await page.goto(r); await page.waitForTimeout(6000);
  console.log(r, "→ v4 stage:", await page.getByTestId("stage-lesson").count(), "| caption:", (await page.getByTestId("caption").textContent().catch(() => "")).slice(0, 60));
}
await b.close();
