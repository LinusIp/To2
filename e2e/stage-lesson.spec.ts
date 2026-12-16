// The v4 lesson on the classroom stage (To2-scene): LessonIntro → LessonWrite → LessonAsk → LessonHint →
// LessonRight → LessonType → LessonRight, and LessonExit (stay / leave keeps the step). Mock mode, TTS stubbed
// (captions-only): 0 VoiceLab credits.
//   E2E_BASE=http://localhost:5212 pnpm e2e stage-lesson
import { expect, test, type Page } from "@playwright/test";
import { DEV_ONLY, hasDevRoutes } from "./devRoutes";

const SKILL = "frac-add-unlike";
const URL = `/lesson/${SKILL}?speed=4`;

async function guest(page: Page) {
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  const r = await page.request.post("/api/user", { data: { nickname: "E2E", grade: 6, characterId: "ziyo" } });
  expect(r.ok()).toBeTruthy();
  // start from step 1 (no saved resume point)
  await page.addInitScript(() => {
    for (const k of Object.keys(localStorage)) if (k.startsWith("to2:stage-lesson")) localStorage.removeItem(k);
    // every caption shown (lines are short at speed=4, so polling the DOM can miss one)
    const w = window as unknown as { __caps: string[] };
    w.__caps = [];
    new MutationObserver(() => {
      const t = document.querySelector('[data-testid="caption"]')?.textContent ?? "";
      if (t && w.__caps[w.__caps.length - 1] !== t) w.__caps.push(t);
    }).observe(document, { subtree: true, childList: true, characterData: true });
  });
}

const lesson = (page: Page) => page.getByTestId("stage-lesson");
// the board waits for the tutor's hand before each stroke (the chalk never draws where the hand isn't): writing takes
// longer than the captions-only voice at speed=4, so the lesson-flow tests get more time
test.setTimeout(300_000);
// laptop heat: 1× DPR (the 3D tutor renders in software in headless Chromium); nothing here depends on the DPR
test.use({ deviceScaleFactor: 1 });
/** a fresh page has had no tap: the prototype's "Darsni boshlash" starts the lesson (and unlocks audio) */
async function start(page: Page) {
  const b = page.getByTestId("start");
  await b.waitFor({ state: "visible", timeout: 30_000 }).catch(() => {});
  if (await b.isVisible()) await b.click();
}

test("intro → write → ask → hint → retry → right → type → right", async ({ page }) => {
  await guest(page);
  await page.goto(URL);
  await start(page);
  // LessonIntro: the stage is up, the tutor greets, the caption is a karaoke line
  await expect(lesson(page)).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(page.getByRole("img", { name: /Sinfxona: Ziyo doskada/ })).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __caps: string[] }).__caps.join(" | "))).toContain("Salom!");
  await expect(page.getByRole("progressbar", { name: "Dars" })).toBeVisible();
  await expect(page.getByTestId("talk")).toBeEnabled();
  // LessonWrite: the tutor writes on the board
  await expect(page.getByTestId("tutor-mode")).toHaveText("doskaga yozmoqda", { timeout: 30_000 });

  // LessonAsk: choice tiles (EKUK(2; 3) = 5 / 6 / 12)
  const tiles = page.getByRole("group", { name: "Javob variantlari" });
  await expect(tiles).toBeVisible({ timeout: 180_000 });
  await expect(lesson(page)).toHaveAttribute("data-panel", "ask");
  // a wrong pick → LessonHint (amber sheet, never red), then "Qayta urinish"
  await tiles.getByRole("button", { name: "5", exact: true }).click();
  const hint = page.getByTestId("hint-sheet");
  await expect(hint).toBeVisible();
  await expect(hint).toContainText("Yana bir urinib ko‘r");
  await hint.getByRole("button", { name: "Qayta urinish" }).click();
  await expect(tiles).toBeVisible();
  // the right one → LessonRight (+XP), "Davom etish"
  await tiles.getByRole("button", { name: "6", exact: true }).click();
  const right = page.getByTestId("right-sheet");
  await expect(right).toBeVisible();
  await expect(right).toContainText("To‘g‘ri!");
  await right.getByRole("button", { name: "Davom etish" }).click();

  // LessonType: 1/3 = ?/6 on the keypad
  await expect(lesson(page)).toHaveAttribute("data-panel", "type", { timeout: 240_000 });
  await page.getByTestId("key-2").click();
  await expect(page.getByTestId("answer-input")).toHaveValue("2");
  await page.getByTestId("send").click();
  await expect(page.getByTestId("right-sheet")).toBeVisible();
  // two right in a row → the combo flame in the HUD
  await expect(page.getByRole("status").filter({ hasText: /ketma-ket|2/ }).first()).toBeVisible();
  await page.getByTestId("right-sheet").getByRole("button", { name: "Davom etish" }).click();
  await expect(page.getByTestId("right-sheet")).toHaveCount(0);
});

test("exit: ✕ pauses and asks; Davom etish carries on; Chiqish goes to the map and keeps the step", async ({ page }) => {
  await guest(page);
  await page.goto(URL);
  await start(page);
  await expect(lesson(page)).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(page.getByTestId("caption")).not.toBeEmpty();
  await page.getByRole("button", { name: "Darsni yopish" }).click();
  const dialog = page.getByRole("dialog", { name: "Darsni to‘xtatasanmi?" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("shu joyni eslab qoladi");
  // one way out of the sheet (mockup LessonExit): Davom etish (+ the handle / Esc / backdrop), no ✕ in the corner
  // (the dimmed backdrop is also a "Yopish" button; the ✕ would sit inside the white sheet)
  await expect(dialog.locator(".sheet").getByRole("button", { name: "Yopish", exact: true })).toHaveCount(0);
  // paused: the step does not move while the sheet is open
  const step = await lesson(page).getAttribute("data-step");
  await page.waitForTimeout(2500);
  await expect(lesson(page)).toHaveAttribute("data-step", step!);
  await dialog.getByTestId("exit-stay").click();
  await expect(dialog).toHaveCount(0);
  await expect.poll(async () => Number(await lesson(page).getAttribute("data-step")), { timeout: 60_000 }).toBeGreaterThan(Number(step));

  await page.getByRole("button", { name: "Darsni yopish" }).click();
  await page.getByTestId("exit-leave").click();
  await expect(page).toHaveURL(/\/roadmap/);
  const saved = await page.evaluate(() => Object.entries(localStorage).find(([k]) => k.startsWith("to2:stage-lesson"))?.[1]);
  expect((JSON.parse(saved ?? "{}") as { index?: number }).index).toBeGreaterThan(0);
});

/** the tutor row's pieces: their boxes, and the panel's content box */
async function tutorRow(page: Page) {
  return page.evaluate(() => {
    const box = (sel: string) => {
      const r = document.querySelector(sel)!.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) };
    };
    const panel = document.querySelector(".lesson-panel")!;
    const pad = parseFloat(getComputedStyle(panel).paddingRight);
    return { name: box('[data-testid="tutor-row"] > img'), report: box('[data-testid="report"]'), replay: box('[data-testid="replay"]'), mode: box('[data-testid="tutor-mode"]'), right: Math.round(panel.getBoundingClientRect().right - pad) };
  });
}

test("tutor row: one line at 390 px / 100 % text (Xabar + Qayta beside the name); it wraps, never overflows, at 360 px / 150 %", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await guest(page);
  await page.goto(URL);
  await start(page);
  await expect(lesson(page)).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(page.getByTestId("tutor-mode")).toHaveText("doskaga yozmoqda", { timeout: 30_000 });
  const a = await tutorRow(page);
  // Xabar and Qayta share row 1 with the face (their boxes overlap the face's vertical span)
  for (const b of [a.report, a.replay]) {
    expect(b.top).toBeLessThan(a.name.bottom);
    expect(b.bottom).toBeGreaterThan(a.name.top);
    expect(b.right).toBeLessThanOrEqual(a.right + 1);
  }
  expect(a.mode.bottom - a.mode.top).toBeLessThanOrEqual(34); // at most 2 lines of 13 px text

  // bigger text (QA M1): 360 px at 150 % may wrap the buttons onto their own line, but nothing leaves the panel
  await page.setViewportSize({ width: 360, height: 800 });
  await page.evaluate(() => localStorage.setItem("to2-a11y", JSON.stringify({ asked: true, presets: [], textScale: 1.5 })));
  await page.reload();
  await start(page);
  await expect(lesson(page)).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(page.locator("html")).toHaveAttribute("data-text", "150");
  const c = await tutorRow(page);
  for (const b of [c.report, c.replay, c.mode]) expect(b.right).toBeLessThanOrEqual(c.right + 1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test("the stage's handle: write / tutor — and the camera never moves (zoom is a no-op) @dev", async ({ page }) => {
  test.skip(!(await hasDevRoutes(page.request)), DEV_ONLY);
  await guest(page);
  await page.goto("/dev/stage");
  await page.waitForFunction(() => !!(window as unknown as { __stage?: unknown }).__stage, null, { timeout: 30_000 });
  const r = await page.evaluate(async () => {
    const s = (window as unknown as { __stage: { write: (c: unknown, o?: unknown) => Promise<void>; zoom: (m: string, ms?: number) => Promise<void>; toFront: () => Promise<void>; tutor: { root: unknown }; board: { getState: () => { els: { key: string }[] } } } }).__stage;
    const world = () => (document.querySelector('[role="img"] > div') as HTMLElement | null)?.style.transform ?? "";
    const before = world();
    await s.write({ op: "write", id: "e2e", x: 60, y: 80, text: "2+3=5", size: "l" });
    const drawn = s.board.getState().els.some((e) => e.key === "main:e2e");
    const afterWrite = world();
    await s.zoom("tutor", 200);
    await s.zoom("board", 200);
    await s.toFront();
    return { drawn, tutor: !!s.tutor.root, before, afterWrite, after: world() };
  });
  expect(r.drawn && r.tutor).toBe(true);
  expect(r.before).not.toBe("");
  expect(r.afterWrite).toBe(r.before);
  expect(r.after).toBe(r.before);
});

test("the camera stays fixed through the lesson: rest, writing, question, answer", async ({ page }) => {
  await guest(page);
  await page.goto(URL);
  await start(page);
  await expect(lesson(page)).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  const frame = () => page.evaluate(() => `${(document.querySelector(".lesson-stage > div") as HTMLElement | null)?.style.transform} ${Math.round(document.querySelector(".lesson-stage-box")!.getBoundingClientRect().height)}`);
  const rest = await frame();
  await expect(page.getByTestId("tutor-mode")).toHaveText("doskaga yozmoqda", { timeout: 30_000 });
  expect(await frame()).toBe(rest);
  const tiles = page.getByRole("group", { name: "Javob variantlari" });
  await expect(tiles).toBeVisible({ timeout: 180_000 });
  expect(await frame()).toBe(rest);
  await tiles.getByRole("button", { name: "6", exact: true }).click();
  await expect(page.getByTestId("right-sheet")).toBeVisible();
  expect(await frame()).toBe(rest);
  await page.getByTestId("right-sheet").getByRole("button", { name: "Davom etish" }).click();
  await expect(lesson(page)).toHaveAttribute("data-panel", "type", { timeout: 240_000 });
  expect(await frame()).toBe(rest); // the keypad panel overlays the stage; the scene keeps its size
});

test("barge-in: a typed question mid-explanation is answered, then Davom et resumes the same step", async ({ page }) => {
  await guest(page);
  await page.goto(URL);
  await start(page);
  await expect(lesson(page)).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(page.getByTestId("caption")).not.toBeEmpty();
  await page.getByTestId("keyboard").click();
  // frozen from here (bargeIn): the step must not move until "Davom et"
  await expect(page.getByTestId("question-input")).toBeVisible();
  const step = await lesson(page).getAttribute("data-step");
  await page.getByTestId("question-input").fill("Nega maxrajlarni oltiga keltirdik?");
  await page.getByTestId("question-input").press("Enter");
  const check = page.getByTestId("check");
  await expect(check).toBeVisible({ timeout: 90_000 });
  await expect(page.getByTestId("caption")).toContainText(/Tushunarli bo.ldimi/);
  await expect(lesson(page)).toHaveAttribute("data-step", step!);
  await check.getByRole("button", { name: "Davom et" }).click();
  await expect(check).toHaveCount(0);
  await expect.poll(async () => Number(await lesson(page).getAttribute("data-step")), { timeout: 60_000 }).toBeGreaterThan(Number(step));
});

test("barge-in freeze: with the question box open the karaoke and the chalk stop; the line then resumes mid-line (QA N2)", async ({ page }) => {
  await guest(page);
  await page.goto(`/lesson/${SKILL}`); // normal speed: lines last long enough to catch one mid-way
  await start(page);
  await expect(lesson(page)).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  const said = () =>
    page.evaluate(() => {
      const spans = [...document.querySelectorAll('[data-testid="caption"] span[data-w]')];
      return { n: spans.filter((s) => s.classList.contains("said")).length, total: spans.length, text: document.querySelector('[data-testid="caption"]')?.textContent ?? "" };
    });
  // a line that is partly said
  await expect.poll(async () => { const s = await said(); return s.n > 0 && s.n < s.total - 1; }, { timeout: 60_000, intervals: [50] }).toBe(true);
  // counted BEFORE the tap: that tap is the page's first pointerdown (in-app navigation, no "Darsni boshlash"), which
  // used to restart the spoken line from its first word (QA M1)
  const before = await said();
  await page.getByTestId("keyboard").click();
  await expect(page.getByTestId("question-input")).toBeVisible();
  const opened = await said();
  expect(opened.text).toBe(before.text);
  expect(opened.n, "the tap didn't send the line back to its first word").toBeGreaterThanOrEqual(before.n);
  const els = () => page.evaluate(() => (window as unknown as { __stage: { board: { getState(): { els: unknown[] } } } }).__stage.board.getState().els.length);
  const elsBefore = await els();
  await page.waitForTimeout(2000);
  const during = await said();
  expect(during.n, "karaoke frozen while the question box is open").toBe(opened.n);
  expect(await els(), "no new chalk while held").toBe(elsBefore);
  // close the box without asking: the same line carries on from where it stopped, not from its first word
  await page.getByRole("button", { name: "Bekor qilish" }).click();
  await page.waitForTimeout(300);
  const after = await said();
  expect(after.text).toBe(before.text);
  expect(after.n).toBeGreaterThanOrEqual(opened.n);
});

// QA B1: the tutor names HIMSELF — the learner's tutor, never the script's own tutorId — in the caption AND in the voice
for (const [id, name, skill] of [
  ["ziyo", "Ziyo", "nat-place-value"], // a maths script written for Lola (the bug: Ziyo said "men Lola")
  ["lola", "Lola", "fiz-kuch"], // a physics script with no tutor of its own (the bug: everyone said "men Blokbek")
] as const) {
  test(`{tutor}: a ${name} guest hears "men ${name}" in the greeting caption and its TTS request (${skill})`, async ({ page }) => {
    const ttsTexts: string[] = [];
    await page.route("**/api/tts**", (r) => {
      ttsTexts.push(new globalThis.URL(r.request().url()).searchParams.get("text") ?? ""); // URL above is the lesson path
      return r.fulfill({ status: 204 });
    });
    const res = await page.request.post("/api/user", { data: { nickname: "E2E", grade: 6, characterId: id } });
    expect(res.ok()).toBeTruthy();
    await page.addInitScript(() => {
      for (const k of Object.keys(localStorage)) if (k.startsWith("to2:stage-lesson")) localStorage.removeItem(k);
      // every caption shown (the greeting is short at speed=4)
      const w = window as unknown as { __caps: string[] };
      w.__caps = [];
      new MutationObserver(() => {
        const t = document.querySelector('[data-testid="caption"]')?.textContent ?? "";
        if (t && w.__caps[w.__caps.length - 1] !== t) w.__caps.push(t);
      }).observe(document, { subtree: true, childList: true, characterData: true });
    });
    await page.goto(`/lesson/${skill}?speed=4`);
    await start(page);
    const caps = () => page.evaluate(() => (window as unknown as { __caps: string[] }).__caps);
    await expect.poll(async () => (await caps()).find((c) => c.includes("Salom, men")) ?? "", { timeout: 60_000 }).toContain("men ");
    const greeting = (await caps()).find((c) => c.includes("Salom, men")) ?? "";
    expect(greeting).toContain(`men ${name}`);
    await expect.poll(() => ttsTexts.find((t) => t.includes("Salom, men")) ?? "", { timeout: 15_000 }).toContain(`men ${name}`);
    const others = ["Lola", "Ziyo", "Blokbek"].filter((n) => n !== name);
    for (const n of others) {
      expect(greeting).not.toContain(n);
      for (const t of ttsTexts) expect(t).not.toContain(`men ${n}`);
    }
    expect(greeting).not.toContain("{tutor}");
  });
}

// Nothing told the server a v4 lesson had ended (15 Dec 2026): no «Birinchi dars» badge, no finish bonus, no counts.
// The checkpoint starts each lesson at its last line.
for (const [skill, last] of [
  ["en-alphabet", 27],
  ["nat-place-value", 12],
] as const) {
  test(`finishing ${skill} is recorded: lessons finished, +20 XP once, the daily activity`, async ({ page }) => {
    await guest(page);
    await page.addInitScript(
      ([s, index]) => {
        const id = `path-${s}`;
        if (!sessionStorage.getItem("e2e-seeded")) localStorage.setItem(`to2:stage-lesson:${id}`, JSON.stringify({ scriptId: id, index, at: Date.now() }));
        sessionStorage.setItem("e2e-seeded", "1");
      },
      [skill, last] as const,
    );
    const me = async () => (await (await page.request.get("/api/user")).json()) as { user: { xp: number }; lessonsFinished: number };
    expect((await me()).lessonsFinished).toBe(0);
    await page.goto(`/lesson/${skill}?speed=4`);
    await start(page);
    await expect(lesson(page)).toHaveAttribute("data-panel", "done", { timeout: 90_000 });
    await expect.poll(async () => (await me()).lessonsFinished, { timeout: 15_000 }).toBe(1);
    expect((await me()).user.xp).toBe(20);
    await expect(page.getByText("Barakalla! +20 XP")).toBeVisible();
    // a second "finished" for the same visit gives nothing
    expect(await (await page.request.post("/api/lesson", { data: { skillId: skill, finished: true } })).json()).toMatchObject({ xp: 0 });
    expect((await me()).user.xp).toBe(20);
    // the badge on Progress is earned
    const p = (await (await page.request.get("/api/progress")).json()) as { snapshot: { today: { lessons: number } } };
    expect(p.snapshot.today.lessons).toBe(1);
  });
}

// A shared lesson link (16 Dec 2026): a new visitor played it without a profile, so nothing was saved or counted.
test("a new visitor on a lesson link: a guest once the lesson starts, on its subject; the finish is saved", async ({ page }) => {
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("e2e-seeded")) localStorage.setItem("to2:stage-lesson:path-en-alphabet", JSON.stringify({ scriptId: "path-en-alphabet", index: 27, at: Date.now() }));
    sessionStorage.setItem("e2e-seeded", "1");
    // Playwright's own calls count as a tap; a visitor who just opened the link hasn't tapped yet
    Object.defineProperty(navigator, "userActivation", { value: { hasBeenActive: false, isActive: false } });
  });
  let created = 0;
  page.on("request", (r) => void (r.method() === "POST" && r.url().endsWith("/api/user") && created++));
  const me = async () => (await (await page.request.get("/api/user")).json()) as { user: { xp: number; grade: number } | null; lessonsFinished?: number };
  await page.goto("/lesson/en-alphabet?speed=4");
  await page.getByTestId("start").waitFor({ timeout: 30_000 });
  expect((await me()).user).toBeNull(); // only looking makes no profile
  await start(page);
  await expect.poll(async () => (await me()).user?.grade, { timeout: 30_000 }).toBe(5);
  await expect(lesson(page)).toHaveAttribute("data-panel", "done", { timeout: 90_000 });
  await expect.poll(async () => (await me()).lessonsFinished, { timeout: 15_000 }).toBe(1);
  expect((await me()).user?.xp).toBe(20);
  expect(created).toBe(1);
  expect(await page.evaluate(() => Object.values(localStorage).some((v) => v === "ingliz" || v === '"ingliz"'))).toBe(true);
});

test("a known learner whose profile didn't load keeps their name, grade and tutor on a lesson link", async ({ page }) => {
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  await page.request.post("/api/user", { data: { nickname: "Kamola", grade: 7, characterId: "lola" } });
  let failed = 0;
  await page.route("**/api/user", (r) => (failed++ === 0 ? r.abort() : r.continue()));
  await page.goto("/lesson/nat-place-value?speed=4");
  await start(page);
  await expect(lesson(page)).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
  await expect.poll(() => failed, { timeout: 15_000 }).toBeGreaterThan(1);
  await page.waitForTimeout(1500);
  expect((await (await page.request.get("/api/user")).json()).user).toMatchObject({ nickname: "Kamola", grade: 7, characterId: "lola" });
});
