// v4 lesson screens on the classroom stage: one screenshot per mockup state (LessonIntro, LessonWrite, LessonAsk,
// LessonHint, LessonRight, LessonType, LessonListen, LessonExit) at 390×844, a desktop shot, and a phone video.
// Needs the mock dev server (pnpm dev --port 5212). 0 VoiceLab credits (TTS stubbed → captions only).
//   node scripts/lesson-v4-shots.mjs http://localhost:5212 docs/screenshots/v4/lesson docs/recordings/stage
import { chromium } from "@playwright/test";
import fs from "node:fs";
const [base = "http://localhost:5212", shots = "docs/screenshots/v4/lesson", videos = "docs/recordings/stage"] = process.argv.slice(2);
fs.mkdirSync(shots, { recursive: true });
fs.mkdirSync(videos, { recursive: true });
const browser = await chromium.launch({
  args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
});
const URL = `${base}/lesson/frac-add-unlike?speed=2`;

async function open(viewport, video) {
  const ctx = await browser.newContext({
    viewport,
    deviceScaleFactor: 2,
    isMobile: viewport.width < 600,
    hasTouch: viewport.width < 600,
    permissions: ["microphone"],
    ...(video ? { recordVideo: { dir: videos, size: viewport } } : {}),
  });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("[pageerror]", e.message));
  page.on("console", (m) => m.type() === "error" && console.log("[console]", m.text()));
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  await page.request.post(`${base}/api/user`, { data: { nickname: "Shots", grade: 6, characterId: "ziyo" } });
  await page.addInitScript(() => {
    for (const k of Object.keys(localStorage)) if (k.startsWith("to2:stage-lesson")) localStorage.removeItem(k);
  });
  await page.goto(URL, { waitUntil: "load" });
  // "Darsni boshlash" only shows when the page has had no gesture yet
  await Promise.race([page.waitForSelector('[data-testid="start"]', { timeout: 60000 }).then((b) => b.click()), page.waitForSelector('[data-ready="1"]', { timeout: 60000 })]);
  await page.waitForSelector('[data-ready="1"]', { timeout: 60000 });
  return { ctx, page };
}
const panel = (page, p) => page.waitForSelector(`[data-testid="stage-lesson"][data-panel="${p}"]`, { timeout: 120000 });
const shot = (page, name) => page.screenshot({ path: `${shots}/${name}.png` });

// ── phone: every state ────────────────────────────────────────────────────────────────────
{
  const { ctx, page } = await open({ width: 390, height: 844 }, false);
  await page.waitForFunction(() => document.querySelector('[data-testid="caption"] .said'), null, { timeout: 20000 });
  await page.waitForTimeout(700);
  await shot(page, "phone-1-intro");
  await page.waitForFunction(() => document.querySelector('[data-testid="tutor-mode"]')?.textContent === "doskaga yozmoqda", null, { timeout: 60000 });
  await page.waitForTimeout(1800);
  await shot(page, "phone-2-write");
  // LessonExit (paused over the writing)
  await page.getByRole("button", { name: "Darsni yopish" }).click();
  await page.waitForTimeout(500);
  await shot(page, "phone-8-exit");
  await page.getByTestId("exit-stay").click();
  await panel(page, "ask");
  await page.waitForTimeout(1500);
  await shot(page, "phone-3-ask");
  // LessonListen: hold the mic
  const talk = page.getByTestId("talk");
  const box = await talk.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(900);
  await shot(page, "phone-7-listen");
  await page.mouse.up(); // → mock STT: a transcript (→ a wrong answer → hint) or nothing heard (→ AIError)
  const after = await Promise.race([
    page.waitForSelector('[data-testid="stage-lesson"][data-panel="hint"]', { timeout: 30000 }).then(() => "hint"),
    page.waitForSelector('[data-testid="lesson-ai-error"]', { timeout: 30000 }).then(() => "ai-error"),
  ]);
  if (after === "ai-error") {
    await page.waitForTimeout(500);
    await shot(page, "phone-9-aierror");
    await page.getByRole("button", { name: "Yozib javob berish" }).click(); // the keypad
    await page.getByTestId("key-5").click();
    await page.getByTestId("send").click();
  }
  await panel(page, "hint");
  await page.waitForTimeout(800);
  await shot(page, "phone-4-hint");
  await page.getByRole("button", { name: "Qayta urinish" }).click();
  await panel(page, "ask");
  await page.getByRole("group", { name: "Javob variantlari" }).getByRole("button", { name: "6", exact: true }).click();
  await panel(page, "right");
  await page.waitForTimeout(800);
  await shot(page, "phone-5-right");
  await page.getByTestId("right-sheet").getByRole("button", { name: "Davom etish" }).click();
  await panel(page, "type");
  await page.getByTestId("key-2").click();
  await page.waitForTimeout(500);
  await shot(page, "phone-6-type");
  await ctx.close();
}

// ── desktop ─────────────────────────────────────────────────────────────────────────────────
{
  const { ctx, page } = await open({ width: 1280, height: 800 }, false);
  await page.waitForFunction(() => document.querySelector('[data-testid="tutor-mode"]')?.textContent === "doskaga yozmoqda", null, { timeout: 60000 });
  await page.waitForTimeout(1800);
  await shot(page, "desktop-write");
  await panel(page, "ask");
  await page.waitForTimeout(1200);
  await shot(page, "desktop-ask");
  await ctx.close();
}

// ── phone video: intro → write → ask → hint → right → type → right ──────────────────────────────
{
  const { ctx, page } = await open({ width: 390, height: 844 }, true);
  await panel(page, "ask");
  await page.waitForTimeout(1200);
  await page.getByRole("group", { name: "Javob variantlari" }).getByRole("button", { name: "5", exact: true }).click();
  await panel(page, "hint");
  await page.waitForTimeout(2200);
  await page.getByRole("button", { name: "Qayta urinish" }).click();
  await panel(page, "ask");
  await page.waitForTimeout(700);
  await page.getByRole("group", { name: "Javob variantlari" }).getByRole("button", { name: "6", exact: true }).click();
  await panel(page, "right");
  await page.waitForTimeout(2200);
  await page.getByTestId("right-sheet").getByRole("button", { name: "Davom etish" }).click();
  await panel(page, "type");
  await page.waitForTimeout(1200);
  await page.getByTestId("key-2").click();
  await page.waitForTimeout(500);
  await page.getByTestId("send").click();
  await panel(page, "right");
  await page.waitForTimeout(2500);
  const v = page.video();
  await ctx.close();
  const p = await v.path();
  fs.renameSync(p, `${videos}/lesson-v4-phone.webm`);
}
await browser.close();
console.log("done");
