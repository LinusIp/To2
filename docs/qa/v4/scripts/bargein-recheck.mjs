// To2-qa v4 re-check: barge-in mid-line on a `say` step ("Endi kattaroq son: yigirma uch karra to‘rt.", nat-mul step 5).
// Records step/said/caption/board before, during the freeze (0 s, 2 s), the answer, and every 100 ms for 4 s after "Davom et".
//   node docs/qa/v4/scripts/bargein-recheck.mjs http://localhost:5218
import { chromium } from "@playwright/test";
import fs from "node:fs";
const BASE = process.argv[2] ?? "http://localhost:5218";
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, baseURL: BASE });
const page = await ctx.newPage();
await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
await page.request.post("/api/user", { data: { nickname: "QA", grade: 5, characterId: "ziyo" } });
await page.addInitScript(() => Object.keys(localStorage).filter((k) => k.startsWith("to2:stage-lesson")).forEach((k) => localStorage.removeItem(k)));
const st = () =>
  page.evaluate(() => {
    const L = document.querySelector('[data-testid="stage-lesson"]');
    const c = document.querySelector('[data-testid="caption"]');
    return { step: +L.dataset.step, status: L.dataset.status, said: c?.querySelectorAll(".said").length ?? 0, words: c?.querySelectorAll("[data-w]").length ?? 0, cap: c?.textContent ?? "", els: window.__stage?.board.getState().els.map((e) => e.key) ?? [] };
  });
const out = [];
const say = (...a) => (out.push(a.join(" ")), console.log(a.join(" ")));
await page.goto("/lesson/nat-mul?ui=v4");
await page.waitForTimeout(1500);
if (await page.getByTestId("start").isVisible().catch(() => false)) await page.getByTestId("start").click();
await page.waitForSelector('[data-panel="ask"]', { timeout: 180000 });
await page.getByRole("group", { name: "Javob variantlari" }).getByRole("button", { name: "20", exact: true }).click();
await page.getByTestId("right-sheet").getByRole("button", { name: "Davom etish" }).click();
await page.waitForFunction(
  () => {
    const c = document.querySelector('[data-testid="caption"]');
    const n = c?.querySelectorAll("[data-w]").length ?? 0;
    const s = c?.querySelectorAll(".said").length ?? 0;
    return /Endi kattaroq/.test(c?.textContent ?? "") && s >= 2 && s <= n - 3;
  },
  null,
  { timeout: 90000, polling: 30 },
);
const before = await st();
await page.getByTestId("keyboard").click();
const f0 = await st();
await page.waitForTimeout(2000);
const f2 = await st();
say("before :", JSON.stringify({ step: before.step, said: `${before.said}/${before.words}`, cap: before.cap, els: before.els.length }));
say("frozen :", JSON.stringify({ step: f0.step, status: f0.status, said: f0.said, els: f0.els.length }), "→ +2 s", JSON.stringify({ step: f2.step, status: f2.status, said: f2.said, els: f2.els.length }));
await page.getByTestId("question-input").fill("Nega yigirma uchni bo‘lamiz?");
await page.getByTestId("question-input").press("Enter");
await page.getByTestId("check").waitFor({ timeout: 30000 });
const ans = await st();
say("answer :", JSON.stringify({ step: ans.step, cap: ans.cap, notes: ans.els.filter((k) => !k.startsWith("main")) }));
await page.getByTestId("check").getByRole("button", { name: "Davom et" }).click();
const seen = [];
for (let i = 0; i < 40; i++) {
  const s = await st();
  const k = `${s.step} ${s.status} said ${s.said}/${s.words} "${s.cap}" els ${s.els.length} notes ${s.els.filter((x) => !x.startsWith("main")).length}`;
  if (seen[seen.length - 1]?.k !== k) seen.push({ t: i * 100, k });
  await page.waitForTimeout(100);
}
for (const s of seen) say(`after Davom et +${s.t} ms: ${s.k}`);
const later = await st();
say("board keys unique:", new Set(later.els).size === later.els.length, "count", later.els.length);
fs.mkdirSync("docs/qa/v4/recheck/lesson", { recursive: true });
fs.writeFileSync("docs/qa/v4/recheck/lesson/bargein.log", out.join("\n") + "\n");
await b.close();
