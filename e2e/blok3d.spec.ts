// Blok minorasi 3D (docs/HANDOFF.md §1 P2): the three.js building site keeps the gameplay — DOM question + 4 numbered
// answer buttons (≥ 64 px), keys 1–4, one progress place ("n / 10"), the topic on the chalk heading, right → the block
// lands, wrong → it falls and the hint shows (voice only if /api/tts?check=1 says it is cached), goal → end card.
// TTS is stubbed (0 VoiceLab credits): check=1 answers "not cached", any real TTS request fails the test.
// SHOTS=1 → writes the 390×844 shots to docs/screenshots/blok-3d/ (else test-results/blok-3d/).
// FPS=1 → also measures the frame rate with Chrome's 4× CPU throttle and prints it.
import { chromium, devices, expect, test, type Page } from "@playwright/test";

const SKILL = "frac-add-unlike";
const SHOTS = process.env.SHOTS === "1" ? "docs/screenshots/blok-3d" : "test-results/blok-3d";

interface Q {
  q: string;
  hint: string;
  choices: string[];
  correct: number;
}

async function setup(page: Page, opts: { calm?: boolean; cached?: boolean; character?: string } = {}) {
  const spent: string[] = [];
  const checks: string[] = [];
  await page.route("**/api/tts**", (r) => {
    const u = new URL(r.request().url());
    if (u.searchParams.get("check") === "1") {
      checks.push(u.searchParams.get("text") ?? "");
      return r.fulfill({ json: { cached: !!opts.cached, clips: 1, missingClips: opts.cached ? 0 : 1, chars: 0, credits: 0 } });
    }
    spent.push(u.searchParams.get("text") ?? "");
    return r.fulfill({ status: 204 });
  });
  if (opts.calm) await page.addInitScript(() => localStorage.setItem("to2-a11y", JSON.stringify({ asked: true, presets: [], calm: true })));
  else await page.addInitScript(() => localStorage.setItem("to2-a11y", JSON.stringify({ asked: true, presets: [] })));
  const r = await page.request.post("/api/user", { data: { nickname: "Blok", grade: 6, characterId: opts.character ?? "lola" } });
  expect(r.ok()).toBeTruthy();
  let qs: Q[] = [];
  page.on("response", async (res) => {
    if (res.url().includes("/api/games?game=tower")) qs = ((await res.json()) as { questions: Q[] }).questions ?? [];
  });
  return { spent, checks, questions: () => qs };
}

async function open(page: Page) {
  await page.goto(`/games/tower?skill=${SKILL}`);
  await expect(page.getByTestId("game-choice").first()).toBeEnabled({ timeout: 30_000 });
  await expect(page.getByTestId("tower-3d")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
}

const current = async (page: Page, qs: Q[]) => {
  const text = (await page.getByTestId("game-question").textContent())?.trim();
  const q = qs.find((x) => x.q.trim() === text);
  expect(q, `question "${text}" from /api/games`).toBeTruthy();
  return q!;
};

test.describe("Blok minorasi 3D", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("right, wrong, goal: one progress place, numbered 64 px buttons, topic heading, 0 credits", async ({ page }) => {
    test.setTimeout(180_000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    const io = await setup(page);
    await open(page);
    const qs = io.questions();
    expect(qs.length).toBeGreaterThanOrEqual(10);

    // the topic is on the chalk heading; progress is shown once ("0 / 10"), no separate "n blok"
    await expect(page.getByTestId("tower-topic")).toHaveText("Maxrajlari har xil kasrlarni qo'shish");
    await expect(page.getByTestId("tower-height-n")).toHaveText(/^\s*0 \/ 10\s*$/);
    await expect(page.getByTestId("tower-site").getByText(/\d+ blok\b/)).toHaveCount(0);

    // 4 big numbered buttons, real DOM text
    const choices = page.getByTestId("game-choice");
    await expect(choices).toHaveCount(4);
    for (let i = 0; i < 4; i++) {
      const b = choices.nth(i);
      expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(64);
      await expect(b).toHaveAttribute("aria-label", new RegExp(`^${i + 1}: `));
      await expect(b.locator(".choice-key")).toHaveText(String(i + 1));
    }
    // info pills: no aria-label on a span (ARIA); the visible short text is aria-hidden, a sentence is for screen readers
    for (const id of ["tower-height", "tower-streak"]) {
      await expect(page.getByTestId(id)).not.toHaveAttribute("aria-label", /.*/);
      await expect(page.getByTestId(id).locator(".sr-only")).not.toBeEmpty();
    }
    await expect(page.getByTestId("tower-height").locator(".sr-only")).toHaveText("Minora: 10 qavatdan 0 tasi qurildi.");
    // the question is at most 2 lines (a type token step, scaled down for long questions)
    const qbox = await page.getByTestId("game-question").evaluate((e) => ({ lines: Math.round(e.scrollHeight / parseFloat(getComputedStyle(e).lineHeight)), fit: e.getAttribute("data-fit") }));
    expect(qbox.lines).toBeLessThanOrEqual(2);
    expect(qbox.fit).toMatch(/^t-(display|h1|h2|h3)$/);
    // ONE canvas: the learner's tutor is mounted into the tower's own three.js scene
    await expect(page.getByTestId("tower-3d")).toHaveAttribute("data-tutor", "scene", { timeout: 20_000 });
    await expect(page.getByTestId("tower-site").locator("canvas")).toHaveCount(1);
    await page.waitForTimeout(800); // the block swings on the hook
    // the tutor's bubble is next to the tutor (above its head, left part of the scene), not in the far corner
    const spot = await page.getByTestId("tower-bubble-spot").boundingBox();
    const site = await page.getByTestId("tower-site").boundingBox();
    expect(spot!.x).toBeLessThan(site!.x + site!.width * 0.45);
    expect(spot!.y + spot!.height).toBeLessThan(site!.y + site!.height * 0.8);
    await page.screenshot({ path: `${SHOTS}/blok3d-1-start.png` });

    // right (key 1–4): the block lands, the tutor cheers, "1 / 10"
    let q = await current(page, qs);
    await page.keyboard.press(String(q.correct + 1));
    await expect(page.getByTestId("tower-height-n")).toHaveText(/^\s*1 \/ 10\s*$/, { timeout: 5000 });
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${SHOTS}/blok3d-2-right.png` });
    // +XP flies UNDER the chalk heading (lower z-index) and ends on the "n / 10" pill
    await expect(page.getByTestId("xp-fly")).toHaveCount(1, { timeout: 5000 });
    const flight = await page.evaluate(() => {
      const f = document.querySelector<HTMLElement>('[data-testid="xp-fly"]')!;
      const h = document.querySelector<HTMLElement>('[data-testid="tower-topic"]')!;
      const p = document.querySelector<HTMLElement>('[data-testid="tower-height"]')!.getBoundingClientRect();
      const x1 = parseFloat(f.style.left) + parseFloat(f.style.getPropertyValue("--dx"));
      const y1 = parseFloat(f.style.top) + parseFloat(f.style.getPropertyValue("--dy"));
      return { zf: Number(getComputedStyle(f).zIndex), zh: Number(getComputedStyle(h).zIndex), dx: x1 - (p.left + p.width / 2), dy: y1 - (p.top + p.height / 2) };
    });
    expect(flight.zf).toBeLessThan(flight.zh);
    expect(Math.abs(flight.dx)).toBeLessThan(3);
    expect(Math.abs(flight.dy)).toBeLessThan(3);

    // wrong: the block tips off and falls, the hint shows (text bubble: the line is not cached → no voice)
    await expect(page.getByTestId("game-choice").first()).toBeEnabled({ timeout: 5000 });
    q = await current(page, qs);
    const wrong = [0, 1, 2, 3].find((i) => i !== q.correct)!;
    await page.keyboard.press(String(wrong + 1));
    await expect(page.getByTestId("tower-bubble")).toHaveText(q.hint);
    await page.waitForTimeout(150); // the block tips off the top (the capture itself takes a while)
    await page.screenshot({ path: `${SHOTS}/blok3d-3-wrong.png` });
    await expect(page.getByTestId("tower-height-n")).toHaveText(/^\s*1 \/ 10\s*$/);
    await expect.poll(() => io.checks.includes(q.hint)).toBe(true); // asked check=1 for the hint, never generated it
    // the same question stays: answer it right
    await expect(choices.nth(q.correct)).toBeEnabled({ timeout: 5000 });
    await page.keyboard.press(String(q.correct + 1));
    await expect(page.getByTestId("tower-height-n")).toHaveText(/^\s*2 \/ 10\s*$/, { timeout: 5000 });

    // the rest right, through the goal line, to the end card
    let goalShot = false;
    for (let k = 0; k < 20; k++) {
      if (await page.getByTestId("game-end").isVisible()) break;
      // the next question's buttons, or the end card (whichever comes first)
      await expect(page.getByTestId("game-end").or(page.locator('[data-testid="game-choice"]:enabled').first())).toBeVisible({ timeout: 8000 });
      if (await page.getByTestId("game-end").isVisible()) break;
      q = await current(page, qs);
      await page.keyboard.press(String(q.correct + 1));
      await page.waitForTimeout(400);
    }
    await expect(page.getByTestId("game-end")).toBeVisible({ timeout: 10_000 });
    // confetti in the air, the camera pulls back (no wait: a WebGL capture itself takes ~1 s)
    await page.screenshot({ path: `${SHOTS}/blok3d-4-goal.png` });
    goalShot = true;
    expect(goalShot).toBe(true);
    // past the goal the counter stops at "10 / 10" (never "22 / 10"); the full height is on the end card
    await expect(page.getByTestId("tower-height-n")).toHaveText(/^\s*10 \/ 10\s*$/);
    const floors = Number(await page.getByTestId("tower-height").getAttribute("data-floors"));
    expect(floors).toBeGreaterThanOrEqual(10);
    await expect(page.getByTestId("tower-height").locator(".sr-only")).toHaveText(new RegExp(`Maqsadga yetdingiz! Minora ${floors} qavat`));
    await expect(page.getByTestId("game-end")).toContainText(`${floors} blok`);
    await expect(page.getByTestId("game-end")).toContainText(/XP/);

    expect(io.spent, "no TTS audio requested (0 credits)").toEqual([]);
    expect(errors).toEqual([]);

    // leaving the game disposes the scene (no errors, no stray canvas)
    await page.goto("/games");
    await expect(page.locator("canvas")).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("a cached hint line plays in the tutor's voice (check=1 → cached)", async ({ page }) => {
    const io = await setup(page, { cached: true });
    await open(page);
    const q = await current(page, io.questions());
    const wrong = [0, 1, 2, 3].find((i) => i !== q.correct)!;
    await page.keyboard.press(String(wrong + 1));
    await expect(page.getByTestId("tower-bubble")).toHaveText(q.hint);
    await expect.poll(() => io.spent.includes(q.hint)).toBe(true); // the cached audio is fetched (free)
  });

  test("a long question scales down to fit 2 lines (the tiles stay put)", async ({ page }) => {
    await setup(page);
    const long = "2 ta daftar 16000 so'm turadi. Shunday 4 ta daftar necha so'm bo'ladi?";
    await page.route("**/api/games?game=tower**", async (r) => {
      const res = await r.fetch();
      const j = (await res.json()) as { questions: Q[] };
      j.questions[0].q = long;
      await r.fulfill({ response: res, json: j });
    });
    await open(page);
    const q = page.getByTestId("game-question");
    await expect(q).toHaveText(long);
    await expect(q).not.toHaveAttribute("data-fit", "t-display");
    const lines = await q.evaluate((e) => Math.round(e.scrollHeight / parseFloat(getComputedStyle(e).lineHeight)));
    expect(lines).toBeLessThanOrEqual(2);
    await page.screenshot({ path: `${SHOTS}/blok3d-long-question.png` });
  });

  test("crane.glb loads; if it fails, a yellow box crane stands in", async ({ page }) => {
    await setup(page);
    await open(page);
    await expect(page.getByTestId("tower-3d")).toHaveAttribute("data-crane", "glb", { timeout: 20_000 });
    await page.route("**/art/crane.glb", (r) => r.abort());
    await page.reload();
    await expect(page.getByTestId("tower-3d")).toHaveAttribute("data-crane", "fallback", { timeout: 20_000 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${SHOTS}/blok3d-fallback-crane.png` });
  });

  test("calm mode: no swing or fall — blocks just appear", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    const io = await setup(page, { calm: true });
    await open(page);
    const qs = io.questions();
    let q = await current(page, qs);
    await page.keyboard.press(String(q.correct + 1));
    // no lowering animation: the block is on the tower at once (the 3D one takes ~0.9 s)
    await expect(page.getByTestId("tower-height-n")).toHaveText(/^\s*1 \/ 10\s*$/, { timeout: 400 });
    await expect(page.getByTestId("game-choice").first()).toBeEnabled({ timeout: 3000 });
    q = await current(page, qs);
    await page.keyboard.press(String(((q.correct + 1) % 4) + 1));
    await expect(page.getByTestId("tower-bubble")).toHaveText(q.hint);
    await expect(page.getByTestId("game-choice").nth(q.correct)).toBeEnabled({ timeout: 1000 });
    await page.screenshot({ path: `${SHOTS}/blok3d-calm.png` });
    expect(errors).toEqual([]);
  });

  test("fps with a 4× CPU throttle (FPS=1)", async ({ baseURL }) => {
    test.skip(process.env.FPS !== "1", "set FPS=1 to measure");
    test.setTimeout(120_000);
    // headless Chromium renders WebGL in software (SwiftShader): measure on the machine's real GPU instead
    const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
    const ctx = await browser.newContext({ ...devices["Pixel 7"], viewport: { width: 390, height: 844 }, baseURL });
    const page = await ctx.newPage();
    await setup(page);
    await open(page);
    await page.waitForTimeout(2000);
    const cdp = await ctx.newCDPSession(page);
    const measure = () =>
      page.evaluate(
        () =>
          new Promise<{ fps: number; p95: number; gl: string; dpr: number }>((res) => {
            const ts: number[] = [];
            const t0 = performance.now();
            const tick = (t: number) => {
              ts.push(t);
              if (t - t0 < 6000) requestAnimationFrame(tick);
              else {
                const d = ts.slice(1).map((x, i) => x - ts[i]).sort((a, b) => a - b);
                const c = document.createElement("canvas").getContext("webgl");
                const ext = c?.getExtension("WEBGL_debug_renderer_info");
                const s = (window as unknown as { __tower3d?: { dpr: { ratio: number } } }).__tower3d;
                res({ fps: Math.round((ts.length - 1) / ((ts.at(-1)! - ts[0]) / 1000)), p95: Math.round(d[Math.floor(d.length * 0.95)]), gl: ext ? String(c!.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : "?", dpr: s?.dpr.ratio ?? 0 });
              }
            };
            requestAnimationFrame(tick);
          }),
      );
    const free = await measure();
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    const slow = await measure();
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    console.log(`[fps] no throttle: ${free.fps} fps (p95 ${free.p95} ms, dpr ${free.dpr}) · 4× CPU throttle: ${slow.fps} fps (p95 ${slow.p95} ms, dpr ${slow.dpr}) · GL: ${slow.gl}`);
    await browser.close();
  });
});
