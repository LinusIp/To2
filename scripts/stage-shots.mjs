// /dev/stage screenshots (rest, writing, pushed, calm at 390x844 and 1280x800) + a phone demo video.
// Needs the mock dev server on :5202 (pnpm dev --port 5202). usage: node scripts/stage-shots.mjs <shotDir> <videoDir>
import { chromium } from "@playwright/test";
import fs from "node:fs";
const [shots, videos] = process.argv.slice(2);
fs.mkdirSync(shots, { recursive: true });
fs.mkdirSync(videos, { recursive: true });
const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const URL = "http://localhost:5202/dev/stage";

async function run(tag, viewport, dsf, video) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: dsf, ...(video ? { recordVideo: { dir: videos, size: viewport } } : {}) });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("[pageerror]", e.message));
  page.on("console", (m) => m.type() === "error" && console.log("[console]", m.text()));
  await page.goto(URL, { waitUntil: "load" });
  await page.waitForSelector('main[data-phase="rest"]', { timeout: 60000 });
  await page.getByRole("button", { name: "Ovoz" }).click(); // no speech in headless
  await page.waitForTimeout(1200);
  if (!video) await page.screenshot({ path: `${shots}/${tag}-rest.png` });
  await page.getByRole("button", { name: "Demo" }).click();
  await page.waitForSelector('main[data-phase="writing"]', { timeout: 30000 });
  // mid-stroke: the element being written is past half
  await page.waitForFunction(() => { const a = window.__stage.board.snapshot().active; return a && a.key === "main:sum" && a.p > 0.6; }, null, { timeout: 30000, polling: 16 });
  if (!video) await page.screenshot({ path: `${shots}/${tag}-writing.png` });
  await page.waitForSelector('main[data-phase="pushed"]', { timeout: 30000 });
  await page.waitForTimeout(400);
  if (!video) await page.screenshot({ path: `${shots}/${tag}-pushed.png` });
  await page.waitForSelector('main[data-phase="done"]', { timeout: 30000 });
  await page.waitForTimeout(1200);
  if (video) {
    // calm mode run in the same recording
    await page.getByRole("button", { name: "Sokin rejim" }).click();
    await page.getByRole("button", { name: "Demo" }).click();
    await page.waitForSelector('main[data-phase="done"]', { timeout: 30000 });
    await page.waitForTimeout(1000);
  } else {
    await page.getByRole("button", { name: "Sokin rejim" }).click();
    await page.getByRole("button", { name: "Demo" }).click();
    await page.waitForFunction(() => { const a = window.__stage.board.snapshot().active; return a && a.key === "main:sum" && a.p > 0.6; }, null, { timeout: 30000, polling: 16 });
    await page.screenshot({ path: `${shots}/${tag}-calm.png` });
  }
  const v = page.video();
  await ctx.close();
  if (v) {
    const p = await v.path();
    fs.renameSync(p, `${videos}/${tag}-demo.webm`);
  }
}
await run("phone", { width: 390, height: 844 }, 2, false);
await run("desktop", { width: 1280, height: 800 }, 1, false);
await run("phone", { width: 390, height: 844 }, 1, true);
await browser.close();
console.log("ok");
