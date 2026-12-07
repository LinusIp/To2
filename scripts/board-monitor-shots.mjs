// Board monitor screenshots — 0 credits (TTS stubbed, mock dev server), board-only mode (no three.js), DSF 1.
//   1. BOARD_SHOTS=<dir> pnpm vitest run src/lib/board/audit.shots.test.ts     (renders boards to <dir>/*.html)
//   2. node scripts/board-monitor-shots.mjs <dir> [baseUrl] [outDir]
// Static renders: every <dir>/*.html → <outDir>/<name>.png (1000 px wide), <dir>/lessons/*.html → <outDir>/lessons/.
// With baseUrl (a MOCK dev server): the coordinates lesson at 390×844 in "Faqat doska" mode → <outDir>/lesson-coord-plane-after.png
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const [dir, base, out = "docs/plan/board-monitor/shots"] = process.argv.slice(2);
if (!dir) throw new Error("usage: node scripts/board-monitor-shots.mjs <htmlDir> [baseUrl] [outDir]");
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch();
try {
  const ctx = await b.newContext({ viewport: { width: 1000, height: 662 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  // <dir>/*.html and <dir>/lessons/*.html (the per-lesson contact sheets of lessonCheck.test.ts)
  for (const sub of ["", "lessons"]) {
    const from = path.join(dir, sub);
    if (!fs.existsSync(from)) continue;
    fs.mkdirSync(path.join(out, sub), { recursive: true });
    for (const f of fs.readdirSync(from).filter((x) => x.endsWith(".html"))) {
      // contact sheets (lessons/*, bug2.html) are wider than one board
      await p.setViewportSize({ width: sub || f === "bug2.html" ? 1290 : 1000, height: 662 });
      await p.goto(pathToFileURL(path.resolve(from, f)).href);
      await p.screenshot({ path: path.join(out, sub, f.replace(/\.html$/, ".png")), fullPage: true });
      console.log("board", sub, f);
    }
  }
  await ctx.close();
  if (base) {
    const lc = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, baseURL: base });
    // board only (no 3D), not full screen — the lesson's own "Faqat doska" switch, remembered per device
    await lc.addInitScript(() => localStorage.setItem("to2-lesson-view", JSON.stringify({ fullscreen: false, boardOnly: true })));
    const lp = await lc.newPage();
    await lp.route("**/api/tts**", (x) => x.fulfill({ status: 204 }));
    await lp.request.post("/api/user", { data: { nickname: "Aziz", grade: 6, characterId: "ziyo" } });
    await lp.goto("/lesson/coord-plane", { waitUntil: "load" });
    // the lesson waits for a tap (audio unlock)
    // (it pulses, so Playwright never sees it "stable": click it from the page)
    await lp.waitForSelector('[data-testid="start"]', { timeout: 45000 }).catch(() => null);
    const tapped = await lp.evaluate(() => {
      const el = document.querySelector('[data-testid="start"]');
      if (el instanceof HTMLElement) el.click();
      return !!el;
    });
    console.log(tapped ? "start tapped" : "no start button");
    // with TTS stubbed the mock lesson reaches its first question (the plane, A and B drawn) in a few seconds
    await lp.waitForTimeout(20000);
    await lp.screenshot({ path: path.join(out, "lesson-coord-plane-after.png") });
    console.log("lesson shot");
    await lc.close();
    // Bug 2: a typed question in the middle of a bundled lesson, at phone and tablet size — the answer on the board,
    // then "Davom et" (the lesson's work is back, the lesson goes on)
    for (const [w, h] of [[390, 844], [1024, 768]]) {
      const qc = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, baseURL: base });
      await qc.addInitScript(() => localStorage.setItem("to2-lesson-view", JSON.stringify({ fullscreen: false, boardOnly: true })));
      const qp = await qc.newPage();
      // a stubbed line takes 4 s, like a short spoken line, so the question lands in the middle of the explanation
      await qp.route("**/api/tts**", async (x) => {
        await new Promise((r) => setTimeout(r, 4000));
        await x.fulfill({ status: 204 }).catch(() => {});
      });
      await qp.request.post("/api/user", { data: { nickname: "Aziz", grade: 6, characterId: "blokbek" } });
      await qp.goto("/lesson/frac-add-unlike", { waitUntil: "load" });
      await qp.waitForSelector('[data-testid="start"]', { timeout: 45000 }).catch(() => null);
      await qp.evaluate(() => document.querySelector('[data-testid="start"]')?.click());
      await qp.waitForTimeout(9000);
      await qp.screenshot({ path: path.join(out, `question-${w}-1-lesson.png`) });
      await qp.evaluate(() => document.querySelector('[data-testid="keyboard"]')?.click());
      await qp.fill('[data-testid="question-input"]', "Nega maxrajlarni ko'paytirdik?");
      await qp.press('[data-testid="question-input"]', "Enter");
      // the answer is on the board once "Davom et" is offered (its last step, the check)
      const davom = qp.locator("button", { hasText: /^\s*Davom et/i }).first();
      await davom.waitFor({ timeout: 45000 }).catch(() => null);
      await qp.screenshot({ path: path.join(out, `question-${w}-2-answer.png`) });
      const resumed = await qp.evaluate(() => {
        const b = [...document.querySelectorAll("button")].find((x) => /^\s*Davom et/i.test(x.textContent ?? ""));
        b?.click();
        return !!b;
      });
      console.log(w, resumed ? "Davom et tapped" : "no Davom et button");
      await qp.waitForTimeout(2500);
      await qp.screenshot({ path: path.join(out, `question-${w}-3-resumed.png`) });
      await qc.close();
    }
  }
} finally {
  await b.close();
}
