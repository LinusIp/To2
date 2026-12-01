// Prototype vs <ClassroomStage>, side by side at 390×844: the same lesson (3 groups of 5 → 5+5+5 → 3×5 → "4×5?")
// on docs/design/buddy-design-v4/prototype/index.html and on /dev/stage?proto=1 (the real v4 lesson screen + runner).
// Shots at four moments — rest, writing, pushed in, answer (+ the open question) — and one video of each run.
//   node scripts/proto-compare.mjs <prototypeUrl> <stageBase> <shotDir> <videoDir>
// The prototype needs a local harness (it loads base64 Meshopt GLBs from a CDN setup): serve a copy of prototype/ with
// three.js from node_modules, a DRACOLoader (the repo GLBs are Draco) and tutor-<id>.glb.txt = base64 of
// public/models/tripo/<id>.glb. 0 VoiceLab credits (the prototype has no audio; the stage's TTS is stubbed).
import { chromium } from "@playwright/test";
import fs from "node:fs";
const [proto = "http://127.0.0.1:5291/", base = "http://localhost:5212", shots = "docs/screenshots/v4/stage/compare", videos = "docs/recordings/stage"] = process.argv.slice(2);
fs.mkdirSync(shots, { recursive: true });
fs.mkdirSync(videos, { recursive: true });
const VIEW = { width: 390, height: 844 };
const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });

async function context(name) {
  const ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 2, isMobile: true, hasTouch: true, recordVideo: { dir: videos, size: VIEW } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log(`[${name} pageerror]`, e.message));
  page.on("console", (m) => m.type() === "error" && console.log(`[${name} console]`, m.text()));
  return { ctx, page };
}
async function finish(ctx, page, file) {
  const v = page.video();
  await ctx.close();
  fs.renameSync(await v.path(), `${videos}/${file}`);
}

// ── prototype ───────────────────────────────────────────────────────────────────────────────
if (!process.env.ONLY || process.env.ONLY === "proto") {
  const { ctx, page } = await context("proto");
  await page.goto(proto, { waitUntil: "load" });
  await page.waitForFunction(() => document.querySelector("#status")?.textContent !== "model yuklanmadi", null, { timeout: 30000 });
  await page.waitForTimeout(2500); // model + layout
  await page.click("#tapnote");
  await page.waitForTimeout(1600); // greeting, waving
  await page.screenshot({ path: `${shots}/proto-1-rest.png` });
  await page.waitForFunction(() => document.querySelectorAll("#board path").length >= 7, null, { timeout: 30000, polling: 30 });
  await page.screenshot({ path: `${shots}/proto-2-writing.png` });
  await page.waitForFunction(() => [...document.querySelectorAll("#board text")].some((t) => t.textContent?.startsWith("3 ×")), null, { timeout: 60000 });
  await page.waitForTimeout(2200); // "3 × 5 = 15" written, camera still pushed in
  await page.screenshot({ path: `${shots}/proto-3-pushed.png` });
  await page.waitForSelector("#answers.on", { timeout: 60000 });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${shots}/proto-4-ask.png` });
  await page.locator("#answers button", { hasText: "20" }).click();
  await page.waitForTimeout(2600);
  await page.screenshot({ path: `${shots}/proto-5-answer.png` });
  await page.waitForTimeout(1500);
  await finish(ctx, page, "compare-prototype.webm");
}

// ── ClassroomStage (/dev/stage?proto=1) ─────────────────────────────────────────────────────────
if (!process.env.ONLY || process.env.ONLY === "stage") {
  const { ctx, page } = await context("stage");
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  await page.request.post(`${base}/api/user`, { data: { nickname: "Compare", grade: 6, characterId: "ziyo" } });
  await page.addInitScript(() => Object.keys(localStorage).filter((k) => k.startsWith("to2:stage-lesson")).forEach((k) => localStorage.removeItem(k)));
  await page.goto(`${base}/dev/stage?proto=1`, { waitUntil: "load" });
  // "Darsni boshlash" only shows when the page has had no gesture (some automation counts as one)
  await Promise.race([page.waitForSelector('[data-testid="start"]', { timeout: 60000 }).then((b) => b.click()), page.waitForSelector('[data-ready="1"]', { timeout: 60000 })]);
  await page.waitForSelector('[data-ready="1"]', { timeout: 60000 });
  await page.waitForTimeout(1600);
  await page.screenshot({ path: `${shots}/stage-1-rest.png` });
  await page.waitForFunction(() => document.querySelector('[data-testid="tutor-mode"]')?.textContent === "doskaga yozmoqda", null, { timeout: 60000 });
  await page.waitForFunction(() => (window.__stage?.board.getState().els ?? []).filter((e) => e.key.startsWith("main:cube")).length >= 7, null, { timeout: 60000, polling: 30 });
  await page.screenshot({ path: `${shots}/stage-2-writing.png` });
  await page.waitForFunction(() => (window.__stage?.board.getState().els ?? []).some((e) => e.key === "main:prod"), null, { timeout: 90000 });
  await page.waitForFunction(() => !window.__stage?.board.snapshot?.().active, null, { timeout: 30000, polling: 50 }).catch(() => {});
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${shots}/stage-3-pushed.png` });
  await page.waitForSelector('[data-panel="ask"]', { timeout: 90000 });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${shots}/stage-4-ask.png` });
  await page.getByRole("group", { name: "Javob variantlari" }).getByRole("button", { name: "20", exact: true }).click();
  await page.waitForSelector('[data-panel="right"]', { timeout: 30000 });
  await page.waitForTimeout(2600);
  await page.screenshot({ path: `${shots}/stage-5-answer.png` });
  await page.waitForTimeout(1500);
  await finish(ctx, page, "compare-stage.webm");
}
await browser.close();
console.log("done");
