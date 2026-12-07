// Board monitor screenshots — 0 credits (TTS stubbed, mock dev server), board-only mode (no three.js), DSF 1.
//   1. BOARD_SHOTS=<dir> pnpm vitest run src/lib/board/audit.shots.test.ts     (renders boards to <dir>/*.html)
//   2. node scripts/board-monitor-shots.mjs <dir> [baseUrl] [outDir]
// Static renders: every <dir>/*.html → <outDir>/<name>.png (1000 px wide).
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
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".html"))) {
    await p.goto(pathToFileURL(path.resolve(dir, f)).href);
    await p.screenshot({ path: path.join(out, f.replace(/\.html$/, ".png")), fullPage: true });
    console.log("board", f);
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
  }
} finally {
  await b.close();
}
