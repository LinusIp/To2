// O'yinlar v4 (To2-games: hub + race): the meadow hub and Tezkor hisob as a real race against Blokbek.
// The race clock runs 6× faster with ?ts=6 (dev builds only), so a full 2-lap race takes a few seconds.
// No TTS, no VoiceLab (0 credits): the race never asks for audio; any /api/tts request fails the test.
// SHOTS=1 → 390×844 screenshots to docs/screenshots/games-v4/ (else test-results/games-v4/).
// FPS=1 → measures the race frame rate with Chrome's 4× CPU throttle and prints it.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const SHOTS = process.env.SHOTS === "1" ? "docs/screenshots/games-v4" : "test-results/games-v4";
const SKILL = "nat-mul";

interface Q {
  q: string;
  choices: string[];
  correct: number;
}

async function guest(page: Page, a11y: Record<string, unknown> = {}) {
  const tts: string[] = [];
  await page.route("**/api/tts**", (r) => {
    tts.push(r.request().url());
    return r.fulfill({ status: 204 });
  });
  await page.addInitScript((a) => localStorage.setItem("to2-a11y", JSON.stringify({ asked: true, presets: [], ...a })), a11y);
  const r = await page.request.post("/api/user", { data: { nickname: "Aziz", grade: 6, characterId: "blokbek" } });
  expect(r.ok()).toBeTruthy();
  let qs: Q[] = [];
  page.on("response", async (res) => {
    // the page prefetches the next race's questions: keep every batch
    if (!res.url().includes("/api/games?game=speed")) return;
    const j = (await res.json().catch(() => null)) as { questions: Q[] } | null; // gone if the page navigated away
    qs = [...qs, ...(j?.questions ?? [])];
  });
  return { tts, questions: () => qs };
}

/** the right (or a wrong) block for the question on screen; the blocks are the bank's choices minus one wrong one */
async function answer(page: Page, qs: Q[], right: boolean) {
  const text = (await page.getByTestId("game-question").textContent())?.trim();
  const q = [...qs].reverse().find((x) => x.q.trim() === text);
  expect(q, `question "${text}" from /api/games`).toBeTruthy();
  const blocks = page.getByTestId("game-choice");
  const labels = await blocks.allTextContents();
  const want = q!.choices[q!.correct];
  const k = right ? labels.indexOf(want) : labels.findIndex((l) => l !== want);
  expect(k).toBeGreaterThanOrEqual(0);
  await blocks.nth(k).click();
  return want;
}

/** axe (WCAG 2.1 A/AA): 0 serious / critical violations, everything else printed */
async function axe(page: Page, name: string) {
  const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const bad = res.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  if (bad.length) console.log(name, JSON.stringify(bad.map((v) => ({ id: v.id, nodes: v.nodes.slice(0, 4).map((n) => n.target.join(" ")) })), null, 1));
  const minor = res.violations.filter((v) => !bad.includes(v)).map((v) => `${v.id}(${v.impact})`);
  if (minor.length) console.log(name, "minor:", minor.join(", "));
  expect(bad, `${name}: serious/critical axe violations`).toEqual([]);
}

test.describe("O'yinlar v4", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("hub: meadow, daily game ×2 XP, name plates with stars, Blokbek waits on Tezkor hisob, locked volcano", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await guest(page);
    await page.goto("/games");
    const hub = page.getByTestId("games-hub");
    await expect(hub).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("O'yinlar");
    const daily = page.locator("[data-daily='1']");
    await expect(daily).toHaveCount(1);
    await expect(daily).toHaveAttribute("aria-label", /Kun o'yini: .+Ikki barobar XP/);
    // every game once: the daily one big, the others in the grid; the volcano is not a link
    for (const id of ["tower", "speed", "bus", "memory", "mission"]) await expect(page.getByTestId(`game-card-${id}`)).toHaveCount(1);
    await expect(page.getByTestId("game-card-volcano")).toHaveAttribute("data-locked", "");
    await expect(page.getByTestId("game-card-volcano")).toHaveAttribute("aria-label", /Yopiq/);
    await expect(page.getByTestId("game-card-volcano").locator("a")).toHaveCount(0);
    await expect(page.getByTestId("game-card-speed")).toHaveAttribute("aria-label", /Blokbek seni poygaga kutyapti/);
    await expect(page.locator("[data-stars]").first()).toBeVisible();
    await expect.poll(() => page.evaluate(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0))).toBe(true);
    await page.screenshot({ path: `${SHOTS}/hub-390.png` });
    await page.getByTestId("game-card-speed").click();
    await expect(page).toHaveURL(/\/games\/speed/);
    await expect(page.getByTestId("race-start")).toBeVisible();
    expect(errors).toEqual([]);
  });

  for (const [w, h, fits] of [[390, 844, true], [360, 740, true], [260, 563, false]] as const) {
    test(`hub fits one screen at ${w}×${h}${fits ? "" : " (150 % text: may scroll down, never sideways)"}`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await guest(page);
      await page.goto("/games");
      await expect(page.getByTestId("games-hub")).toBeVisible();
      await expect.poll(() => page.evaluate(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0))).toBe(true);
      await page.waitForTimeout(500);
      const m = await page.evaluate(() => ({ sh: document.documentElement.scrollHeight, sw: document.documentElement.scrollWidth, ih: innerHeight, iw: innerWidth }));
      expect(m.sw, "no sideways scroll").toBeLessThanOrEqual(m.iw);
      if (fits) expect(m.sh, "no vertical scroll").toBeLessThanOrEqual(m.ih);
      // every card is on screen above the tab bar
      const vol = await page.getByTestId("game-card-volcano").boundingBox();
      if (fits) expect(vol!.y + vol!.height).toBeLessThanOrEqual(h);
      await page.screenshot({ path: `${SHOTS}/hub-fit-${w}x${h}.png` });
    });
  }

  test("race: countdown, nitro, spin-out + amber answer + it comes back, 2 laps, podium, XP and record", async ({ page }) => {
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const io = await guest(page);
    const finishes: unknown[] = [];
    page.on("request", (r) => r.url().endsWith("/api/games/race") && r.method() === "POST" && finishes.push(r.postDataJSON()));
    const progress: string[] = []; // progress-v4: the "Tezkor" badge on a win, today's learning time
    page.on("request", (r) => {
      if (r.method() !== "POST") return;
      if (r.url().endsWith("/api/achievements")) progress.push(`badge:${(r.postDataJSON() as { event: string }).event}`);
      if (r.url().endsWith("/api/progress/time")) progress.push("time");
    });
    await page.goto(`/games/speed?skill=${SKILL}&ts=6`);
    await expect(page.getByTestId("race-start")).toBeVisible();
    await expect(page.getByTestId("race-mode-race")).toBeChecked();
    await expect(page.getByTestId("race-record")).toContainText("Rekord yo'q");
    await expect(page.getByTestId("race-bot-time")).toHaveText(/\d:\d\d/);
    await page.screenshot({ path: `${SHOTS}/start-390.png` });
    await expect(page.getByTestId("race-go")).toBeEnabled({ timeout: 30_000 });
    await expect.poll(() => io.questions().length, { timeout: 30_000 }).toBeGreaterThan(8);
    await page.getByTestId("race-go").click();

    const run = page.getByTestId("race-run");
    await expect(run).toHaveAttribute("data-phase", "countdown");
    await expect(page.getByTestId("race-countdown")).toBeVisible();
    await expect(run).toHaveAttribute("data-phase", "racing", { timeout: 10_000 });
    await expect(page.getByTestId("race-lap")).toHaveText("1/2 aylana");
    await expect(page.getByTestId("race-progress")).toHaveText("1/8");

    // the cars move all the time, even with the question open
    const pos = async (id: string) => Number(await page.getByTestId(id).getAttribute("data-pos"));
    const me0 = await pos("race-me");
    await page.waitForTimeout(400);
    expect(await pos("race-me")).toBeGreaterThan(me0);
    expect(await pos("race-bot")).toBeGreaterThan(0);
    await page.screenshot({ path: `${SHOTS}/race-390.png` });

    // the per-question answer-speed bar (mockup: "7 × 8" + a green bar)
    await expect(page.getByTestId("race-speed-bar")).toBeVisible();
    // a right answer = nitro (the meter fills); the card never goes blank in the hold (To2-qa #21)
    await answer(page, io.questions(), true);
    await expect(page.getByTestId("race-nitro")).toHaveAttribute("data-chain", "1");
    await expect(page.getByTestId("race-between").or(page.getByTestId("game-question"))).toBeVisible();

    // a wrong answer = spin-out, the right answer in amber, and the question comes back later
    await expect(page.getByTestId("game-question")).toBeVisible({ timeout: 15_000 });
    const missedQ = (await page.getByTestId("game-question").textContent())!.trim();
    const want = await answer(page, io.questions(), false);
    await expect(page.getByTestId("race-reveal")).toContainText(`To'g'risi: ${want}`);
    await expect(page.locator("[data-state='reveal']")).toHaveText(want);
    await expect(page.getByTestId("race-nitro")).toHaveAttribute("data-chain", "0");
    await page.screenshot({ path: `${SHOTS}/race-wrong-390.png` });

    // drive the rest of the race answering right
    const seen: string[] = [];
    while ((await run.getAttribute("data-phase")) === "racing" && (await page.getByTestId("race-result").count()) === 0) {
      const q = page.getByTestId("game-question");
      if (await q.isVisible().catch(() => false)) {
        const text = (await q.textContent())?.trim() ?? "";
        if (text && seen[seen.length - 1] !== text) {
          seen.push(text);
          await answer(page, io.questions(), true).catch(() => undefined);
        }
      }
      if (seen.length > 1) await expect(page.getByTestId("race-lap")).toHaveText(/[12]\/2 aylana/);
      await page.waitForTimeout(60);
    }
    expect(seen, "the missed question came back").toContain(missedQ);

    const result = page.getByTestId("race-result");
    await expect(result).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("race-title")).toHaveText(/Yangi rekord!|1-o'rin!|2-o'rin/);
    await expect(page.getByTestId("podium-you")).toBeVisible();
    await expect(page.getByTestId("podium-bot")).toBeVisible();
    await expect(page.getByTestId("race-stat-right")).toHaveText(/^\d+\/\d+$/);
    // first race = a record: XP = 10 + 2 × right + 5 win + 5 record (×2 if Tezkor hisob is today's game)
    const right = Number((await page.getByTestId("race-stat-right").textContent())!.split("/")[0]);
    const won = (await result.getAttribute("data-won")) === "1";
    await expect(result).toHaveAttribute("data-record", "1");
    const xp = Number((await page.getByTestId("race-stat-xp").textContent())!.replace(/\D/g, ""));
    const base = 10 + 2 * right + (won ? 5 : 0) + 5;
    expect([base, base * 2]).toContain(xp);
    await page.screenshot({ path: `${SHOTS}/result-390.png` });
    await page.getByTestId("race-review").click();
    await expect(page.getByTestId("race-mistakes")).toContainText(want);
    expect(finishes).toHaveLength(1);
    expect(finishes[0]).toMatchObject({ mode: "race", won, mistakes: 1 });
    expect((finishes[0] as { raceId?: string }).raceId).toBeTruthy();
    expect(progress).toContain("time");
    expect(progress.includes("badge:race-win")).toBe(won);

    // the record shows on the next start (YANA POYGA starts again straight away)
    await page.getByTestId("race-again").click();
    await expect(page.getByTestId("race-run")).toBeVisible();
    await expect(page.getByTestId("race-countdown")).toBeVisible();
    // let the next race's question prefetch land: the dev worker (miniflare) can stall on a request aborted mid-flight
    await page.waitForLoadState("networkidle");
    await page.goto(`/games/speed?skill=${SKILL}`);
    await expect(page.getByTestId("race-go")).toBeEnabled({ timeout: 30_000 }); // hydrated, questions in
    await expect(page.getByTestId("race-record")).toContainText(/Rekord \d:\d\d/, { timeout: 30_000 });
    await expect(page.getByTestId("race-start")).toContainText(/1-o'rin ×1|Birinchi poyga/);
    expect(io.tts, "no TTS (0 credits)").toEqual([]);
    expect(errors).toEqual([]);
  });

  test("calm mode: turn-based, no clock, no countdown, Blokbek moves only after an answer", async ({ page }) => {
    const io = await guest(page);
    await page.goto(`/games/speed?skill=${SKILL}`);
    await expect(page.getByTestId("race-go")).toBeEnabled({ timeout: 30_000 });
    await page.getByTestId("speed-untimed").check({ force: true });
    await expect.poll(() => io.questions().length, { timeout: 30_000 }).toBeGreaterThan(8);
    await page.getByTestId("race-go").click();
    const run = page.getByTestId("race-run");
    await expect(run).toHaveAttribute("data-mode", "calm");
    await expect(run).toHaveAttribute("data-phase", "racing");
    await expect(page.getByTestId("race-clock")).toHaveText("Sokin");
    await expect(page.getByTestId("race-countdown")).toHaveCount(0);
    const bot0 = await page.getByTestId("race-bot").getAttribute("data-pos");
    await page.waitForTimeout(1500);
    expect(await page.getByTestId("race-bot").getAttribute("data-pos")).toBe(bot0);
    expect(await page.getByTestId("race-me").getAttribute("data-pos")).toBe("0.000");
    await answer(page, io.questions(), true);
    await expect(page.getByTestId("race-me")).toHaveAttribute("data-pos", "0.125");
    await expect(page.getByTestId("race-bot")).toHaveAttribute("data-pos", "0.100");
    // wrong: no spin-out, the answer in amber, nobody but Blokbek moves
    await expect(page.getByTestId("game-question")).toBeVisible();
    const want = await answer(page, io.questions(), false);
    await expect(page.getByTestId("race-reveal")).toContainText(`To'g'risi: ${want}`);
    await expect(page.getByTestId("race-me")).toHaveAttribute("data-pos", "0.125");
    await expect(page.getByTestId("race-bot")).toHaveAttribute("data-pos", "0.200");
    await page.screenshot({ path: `${SHOTS}/race-calm-390.png` });
    expect(io.tts).toEqual([]);
  });

  test("motor profile: the race is locked to calm (untimed)", async ({ page }) => {
    await guest(page, { handsFree: true, bigTargets: true, untimed: true, presets: ["motor"] });
    await page.goto(`/games/speed?skill=${SKILL}`);
    await expect(page.getByTestId("speed-untimed")).toBeChecked();
    await expect(page.getByTestId("speed-untimed")).toBeDisabled();
    await expect(page.getByTestId("race-mode-race")).toBeDisabled();
  });

  test("axe: hub, start, race, result — 0 serious/critical", async ({ page }) => {
    test.setTimeout(120_000);
    const io = await guest(page);
    await page.goto("/games");
    await expect(page.getByTestId("games-hub")).toBeVisible();
    await axe(page, "hub");
    await page.goto(`/games/speed?skill=${SKILL}&ts=8`);
    await expect(page.getByTestId("race-go")).toBeEnabled({ timeout: 30_000 });
    await expect.poll(() => io.questions().length, { timeout: 30_000 }).toBeGreaterThan(8);
    await axe(page, "race-start");
    await page.getByTestId("race-go").click();
    await expect(page.getByTestId("game-question")).toBeVisible({ timeout: 15_000 });
    await axe(page, "race-run");
    const seen: string[] = [];
    while ((await page.getByTestId("race-result").count()) === 0) {
      const q = page.getByTestId("game-question");
      const text = (await q.textContent({ timeout: 100 }).catch(() => null))?.trim();
      if (text && seen[seen.length - 1] !== text) {
        seen.push(text);
        await answer(page, io.questions(), true).catch(() => undefined);
      }
      await page.waitForTimeout(60);
    }
    await expect(page.getByTestId("race-again")).toBeVisible();
    await page.waitForTimeout(600); // the title pop
    await axe(page, "race-result");
  });

  test("axe + v4 chrome: Blok minorasi, Qizil avtobus, Juftini top — 0 serious/critical", async ({ page }) => {
    test.setTimeout(120_000);
    await guest(page);
    for (const [path, ready] of [["/games/tower?skill=frac-add-like", "game-choice"], ["/games/bus", "game-question"], ["/games/memory", "mem-card"]] as const) {
      await page.goto(path);
      await expect(page.getByTestId(ready).first()).toBeVisible({ timeout: 30_000 });
      // v4 header: ✕ + the progress bar on the scene
      await expect(page.locator(".v4-lesson-head [role=progressbar]")).toHaveCount(1);
      await page.waitForTimeout(800);
      await axe(page, path);
    }
  });

  test("fps: the race at 4× CPU throttle", async ({ page }) => {
    test.skip(process.env.FPS !== "1", "FPS=1 to measure");
    const io = await guest(page);
    await page.goto(`/games/speed?skill=${SKILL}`);
    await expect(page.getByTestId("race-go")).toBeEnabled({ timeout: 30_000 });
    await expect.poll(() => io.questions().length, { timeout: 30_000 }).toBeGreaterThan(8);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await page.getByTestId("race-go").click();
    await expect(page.getByTestId("race-run")).toHaveAttribute("data-phase", "racing", { timeout: 15_000 });
    const fps = await page.evaluate(
      () =>
        new Promise<{ fps: number; worst: number }>((done) => {
          const ts: number[] = [];
          const f = (t: number) => {
            ts.push(t);
            if (ts.length < 181) requestAnimationFrame(f);
            else {
              const gaps = ts.slice(1).map((x, i) => x - ts[i]);
              done({ fps: Math.round((1000 * gaps.length) / (ts[ts.length - 1] - ts[0])), worst: Math.round(Math.max(...gaps)) });
            }
          };
          requestAnimationFrame(f);
        }),
    );
    console.log(`race fps at 4× CPU throttle: ${fps.fps} (worst frame ${fps.worst} ms)`);
    expect(fps.fps).toBeGreaterThan(30);
  });
});
