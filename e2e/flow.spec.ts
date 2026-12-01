// Lesson ↔ quiz flow on a phone (375×812): the learner can never get stuck.
// TTS is stubbed (204 = captions only), so lessons run at caption pace and cost no credits;
// quiz answers are read from the intercepted /api/practice responses.
import { expect, test, type Page } from "@playwright/test";

const SKILL = "frac-add-unlike";
type Ans = { kind: string; answer: string; choices?: string[]; q: string; key: string };

/** a fresh guest (grade 6, Blokbek) with captions-only audio; returns the queue of quiz answers */
async function setup(page: Page) {
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  const answers: Ans[] = [];
  page.on("response", async (res) => {
    if (res.url().includes("/api/practice") && res.ok()) {
      // the body can be gone when a navigation (goBack, reload) lands first: then it is not a question on screen
      const j = (await res.json().catch(() => null)) as { problem: { q: string; key: string; expect: { kind: string; answer: string; choices?: string[] } } } | null;
      if (!j) return;
      answers.push({ ...j.problem.expect, q: j.problem.q, key: j.problem.key });
    }
  });
  const r = await page.request.post("/api/user", { data: { nickname: "E2E", grade: 6, characterId: "blokbek" } });
  expect(r.ok()).toBeTruthy();
  return answers;
}

/** the v4 lesson (classroom stage): ready once the runner plays; "Darsni boshlash" only shows on a page with no gesture yet */
const lesson = (page: Page) => page.getByTestId("stage-lesson");
async function lessonReady(page: Page) {
  const start = page.getByTestId("start");
  await Promise.race([start.waitFor({ state: "visible", timeout: 60_000 }).then(() => start.click()), expect(lesson(page)).toHaveAttribute("data-ready", "1", { timeout: 60_000 })]).catch(() => {});
  await expect(lesson(page)).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
}
const lessonStep = async (page: Page) => Number(await lesson(page).getAttribute("data-step"));

/** answer the current quiz question right (true) or wrong (false) */
async function answer(page: Page, answers: Ans[], right: boolean) {
  await expect.poll(() => answers.length).toBeGreaterThan(0);
  // wait until the question on screen is the one we have the answer for (by its unique key: the
  // generator can repeat the same text twice in a row)
  const e = answers[answers.length - 1];
  if (process.env.E2E_DEBUG) console.log("answer", right, e.key, e.q, "→", e.answer, "| queue", answers.length);
  await expect(page.getByTestId("quiz-question")).toHaveAttribute("data-key", e.key);
  if (e.kind === "choice" && e.choices?.length) {
    const pick = right ? e.answer : (e.choices.find((c) => c !== e.answer) ?? "0");
    // options are ChoiceTiles (buttons) in the "Tanla" group: pick the one whose text is exactly the answer
    // decimals are shown with the Uzbek comma ("0,5"); the API answer keeps the dot
    const shown = pick.replace(/(\d)\.(?=\d)/g, "$1,");
    await page.getByRole("group", { name: "Tanla" }).getByRole("button").filter({ has: page.getByText(shown, { exact: true }) }).first().click();
    await page.getByRole("button", { name: "Tekshirish" }).click();
  } else {
    await page.getByLabel("Javobing").fill(right ? e.answer : "99999");
    await page.getByLabel("Javobing").press("Enter");
  }
}

/** design v4: a right answer shows the green sheet; its "Davom etish" moves on */
const rightSheet = (page: Page) => page.locator('.v4-feedback[data-kind="right"]');

async function passQuiz(page: Page, answers: Ans[]) {
  for (let i = 0; i < 5; i++) {
    // count only once this question has loaded (on a fresh page the first one may still be on its way)
    await expect.poll(() => answers.length).toBeGreaterThan(0);
    const n = answers.length;
    await answer(page, answers, true);
    await rightSheet(page).getByRole("button", { name: "Davom etish" }).click();
    if (i < 4) await expect.poll(() => answers.length).toBeGreaterThan(n);
  }
}

/** Done → (Kunlik maqsad) → (Seriya) → the next lesson / Dunyo */
async function finish(page: Page) {
  await expect(page.getByText("Dars tugadi!")).toBeVisible();
  await expect(page.getByText("Aniqlik")).toBeVisible();
  await page.getByTestId("done-next").click();
  for (const id of ["goal-next", "streak-next"]) {
    const b = page.getByTestId(id);
    if (await b.isVisible().catch(() => false)) await b.click();
  }
}

test("pass path: quiz → Dars tugadi → (goal, streak) → the next lesson (or Dunyo)", async ({ page }) => {
  const answers = await setup(page);
  await page.goto(`/practice/${SKILL}`);
  await passQuiz(page, answers);
  await finish(page);
  await expect(page).toHaveURL(/\/(lesson\/(?!frac-add-unlike)[\w-]+|home|all-done)/);
  await expect(page.locator("body")).not.toBeEmpty();
});

test("fail path: 2 misses → 'Darsni qayta ko'rish' → lesson explanation → back to the quiz → pass", async ({ page }) => {
  const answers = await setup(page);
  // came from the lesson: lesson page first, then the quiz (history: lesson → quiz)
  await page.goto(`/lesson/${SKILL}`);
  await lessonReady(page);
  await page.goto(`/practice/${SKILL}?from=lesson`);
  await answer(page, answers, false);
  await answer(page, answers, false);
  // 2nd miss: the answer sheet ("Tushundim") + "Darsni qayta ko'rish"
  await expect(page.getByRole("button", { name: "Darsni qayta ko'rish" })).toBeVisible();
  await expect(page.locator('.v4-feedback[data-kind="wrong"]').getByRole("button", { name: "Tushundim" })).toBeVisible();
  await page.getByRole("button", { name: "Darsni qayta ko'rish" }).click();
  // back on the lesson, started at the explanation step (the first step after the greeting that writes on the board)
  await expect(page).toHaveURL(new RegExp(`/lesson/${SKILL}`));
  await expect(lesson(page)).toHaveAttribute("data-start", "explain");
  await lessonReady(page);
  expect(await lessonStep(page)).toBeGreaterThanOrEqual(1);
  // retry the quiz and pass
  answers.length = 0;
  await page.goto(`/practice/${SKILL}?from=lesson`);
  await passQuiz(page, answers);
  await expect(page.getByText("Dars tugadi!")).toBeVisible();
});

test("fail by score (< 60 %): the tutor encourages, offers the lesson or a quick review", async ({ page }) => {
  const answers = await setup(page);
  await page.goto(`/practice/${SKILL}`);
  for (let i = 0; i < 5; i++) {
    await expect.poll(() => answers.length).toBeGreaterThan(0);
    const n = answers.length;
    await answer(page, answers, false);
    await answer(page, answers, false);
    // after 2 misses the sheet shows the right answer; "Tushundim" moves on
    await page.locator('.v4-feedback[data-kind="wrong"]').getByRole("button", { name: "Tushundim" }).click();
    if (i < 4) await expect.poll(() => answers.length).toBeGreaterThan(n);
  }
  await expect(page.getByTestId("quiz-fail")).toBeVisible();
  await expect(page.getByText("Keling, yana bir marta ko'rib chiqamiz")).toBeVisible();
  await page.getByRole("button", { name: "Tezkor takrorlash" }).click();
  await expect(page).toHaveURL(/mode=review/);
  await expect(page.getByTestId("quiz-progress")).toHaveText("1/3");
});

test("quit mid-quiz: × asks first, then goes back to the roadmap; browser back works", async ({ page }) => {
  const answers = await setup(page);
  await page.goto("/roadmap");
  // the app has hydrated and noted this screen (✕ → Chiqish goes back to it)
  await page.waitForFunction(() => (sessionStorage.getItem("to2:nav") ?? "").includes('"cur":"/roadmap"'));
  await page.goto(`/practice/${SKILL}`);
  await answer(page, answers, true);
  await page.getByRole("button", { name: "Yopish" }).click();
  const exit = page.getByRole("dialog", { name: "Hozir chiqib ketasanmi?" });
  await expect(exit).toBeVisible();
  await exit.getByRole("button", { name: "Davom etish" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Yopish" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Chiqish" }).click();
  await expect(page).toHaveURL(/\/roadmap/);
  // browser back from the roadmap: no loop back into a dead quiz, no blank page
  await page.goBack();
  await expect(page.locator("main")).toBeVisible();
});

test("refresh mid-lesson resumes at the same step", async ({ page }) => {
  await setup(page);
  await page.goto(`/lesson/${SKILL}?speed=3`);
  await lessonReady(page);
  // captions-only: each step takes a moment; wait until step 3 (0-based index ≥ 2)
  await expect.poll(() => lessonStep(page), { timeout: 90_000 }).toBeGreaterThanOrEqual(2);
  const step = await lessonStep(page);
  await page.reload();
  // the runner's checkpoint: the same step again (± 1: a step may finish during the reload)
  await lessonReady(page);
  const resumed = await lessonStep(page);
  expect(resumed).toBeGreaterThanOrEqual(1);
  expect(Math.abs(resumed - step)).toBeLessThanOrEqual(1);
});
