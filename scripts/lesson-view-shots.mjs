// Screenshots of the lesson in its view modes (feat/lesson-fullscreen): normal · full screen · board only · both,
// mid-writing and at a question, at 390×844, 844×390, 1024×768 and 1440×900. Mock mode, TTS stubbed (captions-only):
// 0 VoiceLab credits. Also writes an fps note (<outDir>/fps.json): the page's frame rate and main-thread busy time over 3 s
// of writing, per mode (headless Chromium renders the 3D tutor with software WebGL: compare modes, not absolute numbers).
//   node scripts/lesson-view-shots.mjs <baseUrl> <outDir> [modes=normal,fs,board,both] [sizes=390x844,...]
//   PW_CHROMIUM=/path/to/chrome   a browser other than the one @playwright/test downloaded
// The lesson starts at step 5 (a resume point): it writes "EKUK" and then asks the first question. The view comes from
// the remembered setting (localStorage "to2-lesson-view"): full screen = the app chrome hidden (a screenshot never shows
// the browser's own chrome, and the browser's full screen needs a tap).
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";

const base = process.argv[2] ?? "http://localhost:5181";
const out = process.argv[3] ?? "docs/plan/lesson-fullscreen/shots";
const modes = (process.argv[4] ?? "normal,fs,board,both").split(",");
const sizes = (process.argv[5] ?? "390x844,844x390,1024x768,1440x900").split(",").map((s) => s.split("x").map(Number));
mkdirSync(out, { recursive: true });

const VIEW = { normal: { fullscreen: false, boardOnly: false }, fs: { fullscreen: true, boardOnly: false }, board: { fullscreen: false, boardOnly: true }, both: { fullscreen: true, boardOnly: true } };
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined });
const notes = [];
for (const [w, h] of sizes) {
  for (const mode of modes) {
    const phone = w < 768 || h < 500;
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: phone, hasTouch: phone });
    const page = await ctx.newPage();
    await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
    const r = await page.request.post(`${base}/api/user`, { data: { nickname: "Shot", grade: 6, characterId: "ziyo" } });
    if (!r.ok()) throw new Error(`guest: ${r.status()}`);
    await page.addInitScript(
      ({ view }) => {
        for (const k of Object.keys(localStorage)) if (k.startsWith("to2:stage-lesson")) localStorage.removeItem(k);
        localStorage.setItem("to2:stage-lesson:demo-frac-add-unlike", JSON.stringify({ scriptId: "demo-frac-add-unlike", skillId: "frac-add-unlike", index: 5, xp: 0, at: Date.now() }));
        localStorage.setItem("to2-lesson-view", JSON.stringify(view));
      },
      { view: VIEW[mode] },
    );
    await page.goto(`${base}/lesson/frac-add-unlike?speed=2`);
    // mid-writing: the resumed step 5 writes "EKUK(2; 3) = ?" (poll often: the line is short at speed=2)
    const t1 = Date.now() + 90_000;
    for (;;) {
      const [mode, step] = await page.evaluate(() => [document.querySelector('[data-testid="tutor-mode"]')?.textContent ?? "", document.querySelector('[data-testid="stage-lesson"]')?.getAttribute("data-step")]);
      // a fresh page that has had no tap shows "Darsni boshlash" first
      if (await page.getByTestId("start").isVisible()) await page.getByTestId("start").click();
      if (mode === "doskaga yozmoqda") break;
      if (Date.now() > t1) {
        await page.screenshot({ path: `${out}/FAILED-${w}x${h}-${mode}.jpg`, type: "jpeg", quality: 82 });
        throw new Error(`no writing state (${mode} @${step})`);
      }
      await page.waitForTimeout(100);
    }
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${out}/${w}x${h}-${mode}-writing.jpg`, type: "jpeg", quality: 82 });
    // fps: frames the page gets in 3 s while the board is being written (the 3D tutor renders in software here);
    // busy: main-thread task time over the same 3 s (CDP Performance.TaskDuration), in %
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Performance.enable");
    const task = async () => (await cdp.send("Performance.getMetrics")).metrics.find((m) => m.name === "TaskDuration").value;
    const t0 = await task();
    const fps = await page.evaluate(
      () =>
        new Promise((res) => {
          let n = 0;
          const t0 = performance.now();
          const f = () => {
            n++;
            if (performance.now() - t0 < 3000) requestAnimationFrame(f);
            else res(Math.round((n * 10000) / (performance.now() - t0)) / 10);
          };
          requestAnimationFrame(f);
        }),
    );
    const busy = Math.round(((await task()) - t0) / 3 * 1000) / 10;
    const canvases = await page.locator("canvas").count();
    const stage3d = await page.evaluate(() => (window.__stage?.stats?.() ?? null));
    notes.push({ size: `${w}x${h}`, mode, fps, busyPct: busy, canvases, stage3d });
    await page.locator('[data-testid="stage-lesson"][data-panel="ask"]').waitFor({ timeout: 120_000 });
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${out}/${w}x${h}-${mode}-question.jpg`, type: "jpeg", quality: 82 });
    console.log(`${w}x${h} ${mode}: ok (fps ${fps}, main thread ${busy} % busy, canvases ${canvases})`);
    await ctx.close();
  }
}
await browser.close();
writeFileSync(`${out}/fps.json`, JSON.stringify(notes, null, 2));
