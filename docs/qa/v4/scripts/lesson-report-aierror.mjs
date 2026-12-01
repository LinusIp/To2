// To2-qa v4: in the real v4 lesson — (1) what "Xabar" opens (v4 ReportSheet or the v2 ReportButton sheet?),
// (2) what happens when STT hears nothing (v4 AIError screen?), (3) what shows while the stage loads (v4 Loading?).
import { chromium } from "@playwright/test";
const BASE = process.argv[2] ?? "http://localhost:5218";
const b = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, baseURL: BASE, permissions: ["microphone"] });
const page = await ctx.newPage();
await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
await page.route("**/api/stt**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ text: "" }) }));
// slow the 3D chunk a little so the loading state is visible
await page.route("**/*.glb*", async (r) => { await new Promise((x) => setTimeout(x, 2500)); await r.continue(); });
await page.request.post("/api/user", { data: { nickname: "QA", grade: 5, characterId: "ziyo" } });
await page.addInitScript(() => Object.keys(localStorage).filter((k) => k.startsWith("to2:stage-lesson")).forEach((k) => localStorage.removeItem(k)));
await page.goto("/lesson/nat-mul?ui=v4&speed=3");
await page.waitForTimeout(700);
await page.screenshot({ path: "docs/qa/v4/lesson/0-loading-state.png" });
// dev only: remove the hydration-error overlay that covers "Darsni boshlash", then tap it
await page.waitForTimeout(1500);
await page.evaluate(() => { const st = document.querySelector("[data-testid=start]"); if (!st) return; const r = st.getBoundingClientRect(); let t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); while (t && t.parentElement && t.parentElement !== document.body) t = t.parentElement; if (t && !t.contains(st)) t.remove(); });
if (await page.getByTestId("start").isVisible().catch(() => false)) await page.getByTestId("start").click({ timeout: 10000 });
await page.waitForFunction(() => (document.querySelector('[data-testid="caption"]')?.textContent ?? "").length > 3, null, { timeout: 60000 });
await page.waitForTimeout(500);
await page.getByTestId("report").click();
await page.waitForTimeout(800);
const dlg = await page.locator('[role="dialog"]').last().textContent().catch(() => "");
console.log("Xabar opens:", (dlg ?? "").replace(/\s+/g, " ").slice(0, 200));
await page.screenshot({ path: "docs/qa/v4/lesson/10-report-from-lesson.png" });
await page.keyboard.press("Escape");
await page.waitForTimeout(500);
await page.locator('[role="dialog"] button[aria-label]').first().click().catch(() => {});
await page.waitForSelector('[data-panel="ask"]', { timeout: 180000 });
await page.getByTestId("talk").click();
await page.waitForTimeout(1200);
await page.getByTestId("stop-talk").click().catch(() => {});
await page.waitForTimeout(2500);
console.log("after an empty STT result: panel =", await page.getByTestId("stage-lesson").getAttribute("data-panel"), "| caption =", (await page.getByTestId("caption").textContent().catch(() => "")).slice(0, 120));
await page.screenshot({ path: "docs/qa/v4/lesson/11-stt-heard-nothing.png" });
await b.close();
