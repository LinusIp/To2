// The lesson's two view switches (feat/lesson-fullscreen): "To‘liq ekran" and "Faqat doska", toggled DURING a lesson
// that then finishes. Mock mode, TTS stubbed (captions-only): 0 VoiceLab credits.
//   E2E_BASE=http://localhost:5181 pnpm e2e lesson-view
import { expect, test, type Page } from "@playwright/test";

const SKILL = "frac-add-unlike";
const SCRIPT = "demo-frac-add-unlike";

async function guest(page: Page, from: number) {
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  const r = await page.request.post("/api/user", { data: { nickname: "E2E", grade: 6, characterId: "ziyo" } });
  expect(r.ok()).toBeTruthy();
  // start near the end (a resume point: step 7 writes, then 2 questions, 2 more written steps and the goodbye);
  // the view switches start off
  await page.addInitScript(
    ({ script, from }) => {
      if (sessionStorage.getItem("e2e-init")) return; // only on the first load
      sessionStorage.setItem("e2e-init", "1");
      for (const k of Object.keys(localStorage)) if (k.startsWith("to2:stage-lesson") || k === "to2-lesson-view") localStorage.removeItem(k);
      localStorage.setItem(`to2:stage-lesson:${script}`, JSON.stringify({ scriptId: script, skillId: "frac-add-unlike", index: from, xp: 0, at: Date.now() }));
    },
    { script: SCRIPT, from },
  );
}

const lesson = (page: Page) => page.getByTestId("stage-lesson");
const mode = (page: Page) => page.getByTestId("tutor-mode");
async function start(page: Page) {
  const b = page.getByTestId("start");
  await expect(lesson(page)).toHaveAttribute("data-ready", "1", { timeout: 30_000 }).catch(() => {});
  if (await b.isVisible()) await b.click();
  await expect(lesson(page)).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
}
const view = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("to2-lesson-view") ?? "null") as { fullscreen: boolean; boardOnly: boolean } | null);

test.setTimeout(300_000);
test.use({ deviceScaleFactor: 1, viewport: { width: 1024, height: 768 }, isMobile: false, hasTouch: false });

test("full screen + board only, switched on and off mid-lesson; the lesson finishes", async ({ page }) => {
  await guest(page, 7);
  await page.goto(`/lesson/${SKILL}?speed=4`);
  await start(page);
  const fsBtn = page.getByTestId("view-fullscreen");
  const boardBtn = page.getByTestId("view-board-only");
  // ≥ 44 px, named, with a tooltip
  for (const b of [fsBtn, boardBtn]) {
    const box = (await b.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(await b.getAttribute("title")).toBe(await b.getAttribute("aria-label"));
  }
  await expect(fsBtn).toHaveAccessibleName("To‘liq ekran");
  await expect(boardBtn).toHaveAccessibleName("Faqat doska");
  await expect(boardBtn).toHaveAttribute("aria-pressed", "false");
  // the 3D tutor is on the stage, the sidebar is there (1024 px)
  await expect(page.locator(".lesson-stage canvas")).toHaveCount(1);
  await expect(page.locator(".app-sidebar")).toBeVisible();

  // ── board only, while the tutor writes (keyboard: focus + Enter) ──
  await expect(mode(page)).toHaveText("doskaga yozmoqda", { timeout: 60_000 });
  await boardBtn.focus();
  await page.keyboard.press("Enter");
  await expect(boardBtn).toHaveAttribute("aria-pressed", "true");
  await expect(lesson(page)).toHaveAttribute("data-board-only", "1");
  await expect(page.locator(".lesson-stage canvas")).toHaveCount(0); // no WebGL canvas, no rAF loop
  await expect(page.getByTestId("board-only-face")).toBeVisible();
  // the speaking ring follows the voice
  await expect(page.getByTestId("board-only-face")).toHaveAttribute("data-speaking", "1", { timeout: 30_000 });
  const stats = await page.evaluate(() => (window as unknown as { __stage: { tutorBox(): unknown } }).__stage.tutorBox());
  expect(stats).toBeNull(); // no 3D tutor
  expect(await view(page)).toEqual({ fullscreen: false, boardOnly: true });

  // ── full screen too (both on) ──
  await fsBtn.click();
  await expect(lesson(page)).toHaveAttribute("data-fs", "1");
  await expect(fsBtn).toHaveAccessibleName("To‘liq ekrandan chiqish");
  await expect(page.locator("html")).toHaveAttribute("data-lesson-fs", "1");
  await expect(page.locator(".app-sidebar")).toBeHidden();
  const box = (await lesson(page).boundingBox())!;
  expect(box.x).toBe(0);
  expect(box.width).toBe(1024);
  expect(await view(page)).toEqual({ fullscreen: true, boardOnly: true });
  // captions, the mic and the progress stay
  await expect(page.getByRole("progressbar", { name: "Dars" })).toBeVisible();
  await expect(page.getByTestId("caption")).toBeVisible();

  // ── a question in board only: barge-in by typing → answer on the note layer → Davom et ──
  await expect(page.getByTestId("talk")).toBeEnabled({ timeout: 60_000 });
  await page.getByTestId("keyboard").click();
  const step = await lesson(page).getAttribute("data-step");
  await page.getByTestId("question-input").fill("Nega oltiga bo‘ldik?");
  await page.getByTestId("question-input").press("Enter");
  const check = page.getByTestId("check");
  await expect(check).toBeVisible({ timeout: 90_000 });
  await expect(lesson(page)).toHaveAttribute("data-step", step!);
  await check.getByRole("button", { name: "Davom et" }).click();

  // ── step 9: 1/3 = ?/6 on the keypad ──
  await expect(lesson(page)).toHaveAttribute("data-panel", "type", { timeout: 180_000 });
  await page.getByTestId("key-2").click();
  await page.getByTestId("send").click();
  await page.getByTestId("right-sheet").getByRole("button", { name: "Davom etish" }).click();

  // ── the tutor comes back (board only off) while the lesson goes on ──
  await boardBtn.click();
  await expect(boardBtn).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator(".lesson-stage canvas")).toHaveCount(1);
  await expect(page.getByTestId("board-only-face")).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => !!(window as unknown as { __stage: { tutorBox(): unknown } }).__stage.tutorBox()), { timeout: 30_000 }).toBe(true);

  // ── the browser leaves full screen by itself (Esc / back gesture): our mode ends with it ──
  await page.evaluate(async () => {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen().catch(() => {});
  });
  const browserFs = await page.evaluate(() => !!document.fullscreenElement);
  test.info().annotations.push({ type: "browser full screen", description: browserFs ? "entered (the Esc path was tested)" : "not available here (skipped)" });
  if (browserFs) {
    await page.evaluate(() => document.exitFullscreen());
    await expect(lesson(page)).not.toHaveAttribute("data-fs", "1");
    await expect(page.locator(".app-sidebar")).toBeVisible();
    expect((await view(page))?.fullscreen).toBe(false);
    // on again with the button, for the rest of the lesson
    await fsBtn.click();
  }
  await expect(lesson(page)).toHaveAttribute("data-fs", "1");

  // ── step 11: 3/6 + 2/6 = 5/6, then the last written step and the goodbye → done ──
  await expect(lesson(page)).toHaveAttribute("data-panel", "type", { timeout: 180_000 });
  for (const k of ["5", "slash", "6"]) await page.getByTestId(`key-${k}`).click();
  await page.getByTestId("send").click();
  await page.getByTestId("right-sheet").getByRole("button", { name: "Davom etish" }).click();
  await expect(lesson(page)).toHaveAttribute("data-status", "done", { timeout: 180_000 });
  await expect(page.getByText("Dars tugadi!")).toBeVisible();

  // leaving the lesson always leaves full screen (the choice itself stays remembered for the next lesson)
  await page.getByRole("button", { name: "Xaritaga" }).first().click();
  await expect(page).not.toHaveURL(/\/lesson\//);
  await expect(page.locator("html")).not.toHaveAttribute("data-lesson-fs", "1");
  await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(false);
  expect(await view(page)).toEqual({ fullscreen: true, boardOnly: false });
});

test("remembered per device: a lesson opened in board only never loads the 3D tutor", async ({ page }) => {
  await guest(page, 0);
  await page.addInitScript(() => localStorage.setItem("to2-lesson-view", JSON.stringify({ fullscreen: false, boardOnly: true })));
  const three: string[] = [];
  page.on("request", (r) => {
    if (/scene3d|\.glb(\?|$)/.test(r.url())) three.push(r.url());
  });
  await page.goto(`/lesson/${SKILL}?speed=4`);
  await start(page);
  await expect(lesson(page)).toHaveAttribute("data-board-only", "1");
  await expect(page.getByTestId("view-board-only")).toHaveAttribute("aria-pressed", "true");
  await expect(mode(page)).toHaveText("doskaga yozmoqda", { timeout: 60_000 });
  await expect(page.locator(".lesson-stage canvas")).toHaveCount(0);
  expect(three, "no three.js chunk or tutor model in board only").toEqual([]);
  // the board fills the stage: its painted frame spans most of the stage width
  const stage = (await page.locator(".lesson-stage").boundingBox())!;
  const ink = await page.evaluate(() => {
    const svg = document.querySelector(".lesson-stage svg");
    const r = svg?.getBoundingClientRect();
    return r ? { w: r.width } : null;
  });
  expect(ink!.w / stage.width).toBeGreaterThan(0.75);
});
