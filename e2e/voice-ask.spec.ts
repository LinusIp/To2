// Voice asking in the lesson, end to end in Chromium with a FAKE MICROPHONE playing a short Uzbek clip
// (e2e/fixtures/ask-uz.wav, cut from public/audio/greetings/ziyo.wav). Mock mode; /api/tts and /api/stt are stubbed
// (0 VoiceLab credits), /api/tutor interrupts come from the mock server or a stubbed failure.
//   pnpm e2e voice-ask
import path from "node:path";
import { expect, test, type Page, type Route } from "@playwright/test";

const SKILL = "frac-add-unlike";
const URL = `/lesson/${SKILL}?speed=4`;
const WAV = path.resolve("e2e/fixtures/ask-uz.wav"); // (run from the repo root, like every spec)
const QUESTION = "Nega maxrajlarni oltiga keltirdik?";

test.use({
  deviceScaleFactor: 1,
  permissions: ["microphone"],
  launchOptions: { executablePath: process.env.PW_CHROMIUM || undefined, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${WAV}`] },
});
test.setTimeout(240_000);

type SttMode = { kind: "ok"; text?: string } | { kind: "status"; status: number } | { kind: "hang" };

/** a guest at step 1, TTS captions-only, /api/stt answered as `stt` says; the uploads are kept for checks */
async function guest(page: Page, stt: SttMode) {
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  const uploads: { bytes: number; name: string; type: string }[] = [];
  await page.route("**/api/stt", async (r: Route) => {
    const body = r.request().postDataBuffer() ?? Buffer.alloc(0);
    const head = body.subarray(0, 600).toString("latin1");
    uploads.push({ bytes: body.length, name: /filename="([^"]+)"/.exec(head)?.[1] ?? "", type: /Content-Type: (\S+)/i.exec(head)?.[1] ?? "" });
    if (stt.kind === "hang") return; // never answered: the client's 15 s limit must end it
    if (stt.kind === "status") return r.fulfill({ status: stt.status, contentType: "application/json", body: JSON.stringify({ text: "", error: "stt_failed" }) });
    return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ text: stt.text ?? QUESTION }) });
  });
  const res = await page.request.post("/api/user", { data: { nickname: "E2E", grade: 6, characterId: "ziyo" } });
  expect(res.ok()).toBeTruthy();
  await page.addInitScript(() => {
    for (const k of Object.keys(localStorage)) if (k.startsWith("to2:stage-lesson")) localStorage.removeItem(k);
  });
  return uploads;
}

const lesson = (page: Page) => page.getByTestId("stage-lesson");
async function open(page: Page) {
  await page.goto(URL);
  const b = page.getByTestId("start");
  await b.waitFor({ state: "visible", timeout: 30_000 }).catch(() => {});
  if (await b.isVisible()) await b.click();
  await expect(lesson(page)).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
  await expect(page.getByTestId("caption")).not.toBeEmpty({ timeout: 30_000 });
}

/** tap the mic (tap mode), wait for "Gapiring" (the recorder really runs), speak ~1.5 s, tap stop */
async function askByVoice(page: Page) {
  await page.getByTestId("talk").click();
  const listen = page.getByTestId("listen");
  await expect(listen).toHaveAttribute("data-phase", "recording", { timeout: 15_000 });
  await expect(page.getByTestId("heard")).toHaveText("Gapiring…");
  await page.waitForTimeout(1500);
  await page.getByTestId("stop-talk").click();
}

/** the error screen with its three actions; «Darsga qaytish» → the lesson goes on past `step` */
async function backToLesson(page: Page, reason: string, step: number) {
  const err = page.getByTestId("lesson-ai-error");
  await expect(err).toBeVisible({ timeout: 30_000 });
  await expect(err).toHaveAttribute("data-reason", reason);
  await expect(err.getByRole("button", { name: "Qayta so‘rash" })).toBeVisible();
  await expect(err.getByRole("button", { name: "Yozib so‘rash" })).toBeVisible();
  await err.getByTestId("ai-error-back").click();
  await expect(err).toHaveCount(0);
  await expect(lesson(page)).not.toHaveAttribute("data-status", "listening");
  await expect.poll(async () => Number(await lesson(page).getAttribute("data-step")), { timeout: 90_000 }).toBeGreaterThan(step);
}

test("mic → /api/stt → /api/tutor interrupt → spoken + drawn answer → «Davom et» resumes at the paused step", async ({ page }) => {
  const uploads = await guest(page, { kind: "ok" });
  const interrupts: string[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/api/tutor") && r.method() === "POST" && (r.postData() ?? "").includes('"interrupt"')) interrupts.push(r.postData() ?? "");
  });
  await open(page);
  const step = Number(await lesson(page).getAttribute("data-step"));
  await askByVoice(page);
  const check = page.getByTestId("check");
  await expect(check).toBeVisible({ timeout: 90_000 });
  await expect(page.getByTestId("caption")).toContainText(/Tushunarli bo.ldimi/);
  // the fake mic's audio really went up: a real container, named by it, more than a header
  expect(uploads).toHaveLength(1);
  expect(uploads[0].bytes).toBeGreaterThan(8000);
  expect(uploads[0].name).toMatch(/^talk\.(webm|ogg|m4a)$/);
  expect(interrupts.some((b) => b.includes(QUESTION))).toBe(true);
  // the answer was drawn on the note layer
  const notes = await page.evaluate(() => (window as unknown as { __stage: { board: { getState(): { els: { layer?: string }[] } } } }).__stage.board.getState().els.filter((e) => e.layer === "note").length);
  expect(notes).toBeGreaterThan(0);
  expect(Number(await lesson(page).getAttribute("data-step"))).toBe(step);
  await check.getByRole("button", { name: "Davom et" }).click();
  await expect(check).toHaveCount(0);
  await expect.poll(async () => Number(await lesson(page).getAttribute("data-step")), { timeout: 90_000 }).toBeGreaterThan(step);
});

test("STT failure (502) → the error screen → «Darsga qaytish» resumes the lesson", async ({ page }) => {
  await guest(page, { kind: "status", status: 502 });
  await open(page);
  const step = Number(await lesson(page).getAttribute("data-step"));
  await askByVoice(page);
  await backToLesson(page, "stt-failed", step);
});

test("STT failure → «Qayta so‘rash» opens the mic again (no dead button)", async ({ page }) => {
  await guest(page, { kind: "status", status: 502 });
  await open(page);
  await askByVoice(page);
  const err = page.getByTestId("lesson-ai-error");
  await expect(err).toBeVisible({ timeout: 30_000 });
  await err.getByRole("button", { name: "Qayta so‘rash" }).click();
  await expect(page.getByTestId("listen")).toHaveAttribute("data-phase", "recording", { timeout: 15_000 });
});

test("STT that never answers → after the 15 s client limit the error screen (no endless «Tushunyapman…»)", async ({ page }) => {
  await guest(page, { kind: "hang" });
  await open(page);
  const step = Number(await lesson(page).getAttribute("data-step"));
  await askByVoice(page);
  await expect(page.getByTestId("heard")).toHaveText("Tushunyapman…");
  const t0 = Date.now();
  await expect(page.getByTestId("lesson-ai-error")).toBeVisible({ timeout: 25_000 });
  expect(Date.now() - t0).toBeLessThan(20_000);
  await backToLesson(page, "stt-timeout", step);
});

test("LLM failure on the question → the error screen (not a frozen «listening» lesson) → «Darsga qaytish» resumes", async ({ page }) => {
  await guest(page, { kind: "ok" });
  await page.route("**/api/tutor", (r) => {
    if ((r.request().postData() ?? "").includes('"interrupt"')) return r.fulfill({ status: 500, contentType: "application/json", body: '{"error":"x"}' });
    return r.fallback();
  });
  await open(page);
  const step = Number(await lesson(page).getAttribute("data-step"));
  await askByVoice(page);
  await backToLesson(page, "llm-failed", step);
});

test("LLM failure → «Yozib so‘rash» keeps the lesson frozen for a typed question, which is answered", async ({ page }) => {
  await guest(page, { kind: "ok" });
  let fail = true;
  await page.route("**/api/tutor", (r) => {
    if (fail && (r.request().postData() ?? "").includes('"interrupt"')) return r.fulfill({ status: 500, contentType: "application/json", body: '{"error":"x"}' });
    return r.fallback();
  });
  await open(page);
  await askByVoice(page);
  const err = page.getByTestId("lesson-ai-error");
  await expect(err).toBeVisible({ timeout: 30_000 });
  fail = false;
  await err.getByRole("button", { name: "Yozib so‘rash" }).click();
  await expect(page.getByTestId("question-input")).toBeVisible();
  await page.getByTestId("question-input").fill(QUESTION);
  await page.getByTestId("question-input").press("Enter");
  await expect(page.getByTestId("check")).toBeVisible({ timeout: 90_000 });
});

test("a blocked mic → typing opens at once with a hint how to allow the mic", async ({ page }) => {
  await guest(page, { kind: "ok" });
  await page.addInitScript(() => {
    const deny = () => Promise.reject(new DOMException("Permission denied", "NotAllowedError"));
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", { value: deny, configurable: true });
  });
  await open(page);
  await page.getByTestId("talk").click();
  await expect(page.getByTestId("mic-hint")).toContainText("Mikrofonga ruxsat yo‘q");
  await expect(page.getByTestId("question-input")).toBeVisible();
  await expect(page.getByTestId("listen")).toHaveCount(0);
});

test("the talk button says why while the tutor is thinking (never a silent dead press)", async ({ page }) => {
  await guest(page, { kind: "ok" });
  let release!: () => void;
  const held = new Promise<void>((r) => (release = r));
  await page.route("**/api/tutor", async (r) => {
    if ((r.request().postData() ?? "").includes('"interrupt"')) {
      await held;
      return r.fallback();
    }
    return r.fallback();
  });
  await open(page);
  await askByVoice(page);
  await expect(lesson(page)).toHaveAttribute("data-status", "thinking", { timeout: 30_000 });
  await expect(page.getByTestId("talk")).toBeDisabled();
  await expect(page.getByTestId("talk-tip")).toHaveText("Ustoz javob tayyorlayapti — biroz kut");
  release();
  await expect(page.getByTestId("check")).toBeVisible({ timeout: 90_000 });
});

/** an iPhone's mic opens on every press and takes a moment (elsewhere the lesson opens an allowed mic in advance) */
async function micOpensIn(page: Page, openMs: number) {
  await page.addInitScript((ms) => {
    if (ms) Object.defineProperty(navigator, "userAgent", { value: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" });
    const md = navigator.mediaDevices;
    const real = md.getUserMedia.bind(md);
    md.getUserMedia = async (c) => (await new Promise((r) => setTimeout(r, ms)), real(c));
  }, openMs);
}

// 16 Dec 2026, real learners: the first voice press ended in "seni eshitmadi", the second worked.
for (const openMs of [0, 900]) {
  test(`a press a bit longer than a tap (mic opens in ${openMs} ms) keeps listening instead of "eshitmadi"`, async ({ page }) => {
    const uploads = await guest(page, { kind: "ok" });
    await micOpensIn(page, openMs);
    await open(page);
    const box = (await page.getByTestId("talk").boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(550);
    await page.mouse.up();
    await expect(page.getByTestId("listen")).toHaveAttribute("data-phase", "recording", { timeout: 15_000 });
    // words said while the mic was opening are lost: the card asks to speak now
    await expect(page.getByTestId("heard")).toHaveText(openMs ? "Mikrofon yoqildi. Gapir, so‘ng tugmani bos" : "Gapiring…");
    await page.waitForTimeout(1500);
    await expect(page.getByTestId("listen")).toHaveAttribute("data-phase", "recording");
    await expect(page.getByTestId("lesson-ai-error")).toHaveCount(0);
    await page.getByTestId("stop-talk").click();
    await expect.poll(() => uploads.length).toBe(1);
    await expect(page.getByTestId("lesson-ai-error")).toHaveCount(0);
  });
}

// 16 Dec 2026, found while filming the lesson: a FINGER tap ends in a click on whatever is under it by then, and that was
// the stop button of the listening card, which had just replaced the talk button. While the mic was still opening (always a
// moment on an iPhone, and on a busy phone) that stop closed it, with no word.
// (a mouse click does not do this: only a touch shows it, so these tests touch.)
test.describe("a finger on the talk button", () => {
  test.use({ viewport: { width: 390, height: 720 }, isMobile: true, hasTouch: true });

  async function touch(page: Page, at: number, ms: number) {
    const box = (await page.getByTestId("talk").boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: box.x + box.width * at, y: box.y + box.height / 2 }] });
    await page.waitForTimeout(ms);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  }

  // [where on the button, how long the mic takes to open]; 50 % and 65 % are over the stop button
  for (const [at, openMs] of [[0.15, 900], [0.5, 900], [0.65, 900], [0.5, 0]] as const) {
    test(`a tap at ${at * 100}% of the button (mic opens in ${openMs} ms) keeps listening; the next tap on stop sends`, async ({ page }) => {
      const uploads = await guest(page, { kind: "ok" });
      await micOpensIn(page, openMs);
      await open(page);
      await touch(page, at, 80);
      const listen = page.getByTestId("listen");
      await expect(listen).toHaveAttribute("data-phase", "recording", { timeout: 15_000 });
      await page.waitForTimeout(1500);
      await expect(listen).toHaveAttribute("data-phase", "recording");
      await page.getByTestId("stop-talk").tap();
      await expect.poll(() => uploads.length).toBe(1);
      await expect(page.getByTestId("lesson-ai-error")).toHaveCount(0);
    });
  }

  test("hold, speak, let go: sent once, and the lesson goes on to the answer", async ({ page }) => {
    const uploads = await guest(page, { kind: "ok" });
    await open(page);
    await touch(page, 0.5, 2000);
    await expect(page.getByTestId("check")).toBeVisible({ timeout: 90_000 });
    expect(uploads).toHaveLength(1);
  });
});
