// Final-board screenshots of every bundled lesson (docs/plan/wave1/w6-chalk/), for before/after comparisons.
// Needs a MOCK_AI=1 dev server. TTS/STT are stubbed (204, captions only): 0 voice credits.
//   node scripts/chalk-relayout/shots.mjs <base url> <out dir> <tag> [WxH ...] [skill ...]
//   e.g. node scripts/chalk-relayout/shots.mjs http://localhost:5173 docs/plan/wave1/w6-chalk after 390x844 820x1180
// Each lesson resumes at its last step (the board is rebuilt instantly up to there; resume after refresh), then plays
// that step at ?speed=4 and the lesson stage is captured once the lesson is done. Files: <skill>.<W>x<H>.<tag>.png
import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const [base, outDir, tag, ...rest] = process.argv.slice(2);
const sizes = rest.filter((a) => /^\d+x\d+$/.test(a)).map((a) => a.split("x").map(Number));
const only = rest.filter((a) => !/^\d+x\d+$/.test(a));
const LESSONS = path.resolve(import.meta.dirname, "../../src/data/lessons");
const lessons = fs
  .readdirSync(LESSONS)
  .filter((f) => f.endsWith(".json"))
  .map((f) => JSON.parse(fs.readFileSync(path.join(LESSONS, f), "utf8")))
  .filter((j) => !only.length || only.includes(j.skillId));
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? "/opt/pw-browsers/chromium" });
for (const [w, h] of sizes.length ? sizes : [[390, 844]]) {
  for (const j of lessons) {
    const ctx = await browser.newContext({ baseURL: base, viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
    await page.route("**/api/stt**", (r) => r.fulfill({ status: 204 }));
    const r = await page.request.post("/api/user", { data: { nickname: "Shot", grade: 6, characterId: "ziyo" } });
    if (!r.ok()) throw new Error(`/api/user ${r.status()}`);
    const last = j.steps.length - 1;
    await page.addInitScript(
      ([id, skillId, index]) => localStorage.setItem(`to2:stage-lesson:${id}`, JSON.stringify({ scriptId: id, skillId, index, xp: 0, at: Date.now() })),
      [j.id, j.skillId, last],
    );
    await page.goto(`/lesson/${j.skillId}?speed=4`);
    const start = page.getByTestId("start");
    await start.waitFor({ state: "visible", timeout: 30_000 }).catch(() => {});
    if (await start.isVisible()) await start.click();
    const stage = page.getByTestId("stage-lesson");
    await stage.locator('xpath=self::*[@data-ready="1"]').waitFor({ timeout: 60_000 });
    // the last step played (its chalk, if any, written); "done" = the end of the lesson
    const t0 = Date.now();
    await page.waitForFunction(() => document.querySelector('[data-testid="stage-lesson"]')?.getAttribute("data-status") === "done", null, { timeout: 120_000 }).catch(() => {});
    await page.waitForTimeout(1200);
    // the lesson-end screen (fixed, full page) would cover the stage: hide it, the board under it is what we capture
    await page.addStyleTag({ content: '[data-testid="stage-lesson"] > .fixed.inset-0[role="status"] { display: none !important }' });
    await page.waitForTimeout(200);
    const file = path.join(outDir, `${j.skillId}.${w}x${h}.${tag}.png`);
    await page.locator(".lesson-stage-box").screenshot({ path: file, animations: "disabled" });
    console.log(file, `step ${await stage.getAttribute("data-step")}/${last}`, await stage.getAttribute("data-status"), `${((Date.now() - t0) / 1000).toFixed(1)} s`);
    await ctx.close();
  }
}
await browser.close();
