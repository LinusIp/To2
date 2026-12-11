// v4 screens on the real progress data (src/lib/progress, To2-progress): Sozlamalar's goal + reminder save to the server,
// Review runs the server queue, the parent PIN + dashboard, Achievements + Profile, and the end of a practice run
// (GoalDone → Streak, then Main's "all done"). Mock mode, /api/tts stubbed: 0 credits.
import { expect, test, type Page } from "@playwright/test";

const SKILL = "frac-add-unlike";
const CHOICE = { skillId: SKILL, q: "2/7 + 3/7 = ?", expect: { kind: "choice", answer: "5/7", choices: ["2/7", "5/7", "5/14", "3/7"] }, hint: "Maxraj bir xil.", key: "e2e#c" };

async function guest(page: Page) {
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  const r = await page.request.post("/api/user", { data: { nickname: "Aziz", grade: 7, characterId: "ziyo" } });
  expect(r.ok()).toBeTruthy();
}
/** React has hydrated (TabShell notes the screen after mount): a tap before that is lost */
const hydrated = (page: Page) => page.waitForFunction(() => !!sessionStorage.getItem("to2:nav"));
const snapshot = async (page: Page) => ((await (await page.request.get("/api/progress")).json()) as { snapshot: { settings: { goalId: string; reminder: { on: boolean; permission: string } }; today: { goalShown: boolean; planDone: boolean; xp: number }; streak: { current: number } } }).snapshot;

test("Sozlamalar: the daily goal (no longer asked in onboarding) and the reminder are saved on the server", async ({ page }) => {
  await guest(page);
  await page.goto("/settings");
  await hydrated(page);
  // the default goal (the progress profile's own, nothing saved at onboarding)
  await expect(page.getByRole("button", { name: /Kunlik maqsad/ })).toContainText("O‘rtacha");
  await page.getByRole("button", { name: /Kunlik maqsad/ }).click();
  await page.getByRole("button", { name: /Jiddiy/ }).click();
  await expect(page.getByRole("button", { name: /Kunlik maqsad/ })).toContainText("Jiddiy");
  await expect.poll(async () => (await snapshot(page)).settings.goalId).toBe("serious");
  expect((await snapshot(page)).settings.reminder.on).toBe(false); // reminder off by default
  await page.getByRole("button", { name: /Kunlik eslatma/ }).click();
  await page.getByRole("radio", { name: "19:00" }).click();
  await expect.poll(async () => (await snapshot(page)).settings.reminder.on).toBe(true);
  // after a reload the saved goal is shown again
  await page.reload();
  await expect(page.getByRole("button", { name: /Kunlik maqsad/ })).toContainText("Jiddiy");
});

test("Review: the server queue is listed, answered in place, and leaves today's list", async ({ page }) => {
  await guest(page);
  await page.goto("/review");
  await expect(page.getByText("Hozircha takrorlaydigan xato yo‘q. Barakalla!")).toBeVisible(); // empty state
  // a missed practice answer (with its question) is queued
  await page.request.post("/api/answer", { data: { skillId: "nat-mul", expect: { kind: "number", answer: "15" }, given: "8", question: "3 × 5 = ?", source: "practice", firstTry: true, hintUsed: false, msTaken: 2000 } });
  await page.reload();
  await expect(page.getByText("Bu 1 ta savolda adashgansan. 2 daqiqada qayta ko‘rib chiqamiz!")).toBeVisible();
  await expect(page.getByText("8 deding · to‘g‘ri: 15")).toBeVisible();
  await page.getByTestId("review-start").click();
  await expect(page.getByTestId("review-q")).toHaveText("3 × 5 = ?");
  for (const k of ["1", "5"]) await page.locator(`[data-key="${k}"]`).click();
  await page.getByRole("button", { name: "Tekshirish" }).click();
  await expect(page.locator('.v4-feedback[data-kind="right"]')).toBeVisible();
  await page.locator('.v4-feedback[data-kind="right"]').getByRole("button", { name: "Davom etish" }).click();
  await expect(page.getByTestId("review-done")).toBeVisible();
  await expect(page.getByText("1 tadan 1 tasi to‘g‘ri. Xatolar keyinroq yana qaytadi.")).toBeVisible();
  const today = ((await (await page.request.get("/api/review")).json()) as { review: { today: unknown[] } }).review.today;
  expect(today).toHaveLength(0);
});

test("ParentPin: the first PIN sets it and opens the dashboard; the panel locks; a wrong PIN says tries left", async ({ page }) => {
  await guest(page);
  await page.goto("/parent");
  await expect(page.getByText("Yangi 4 xonali PIN o‘ylab toping")).toBeVisible();
  await hydrated(page);
  for (const d of "2468") await page.getByRole("button", { name: d, exact: true }).click();
  await expect(page.getByTestId("parent-dash")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Azizning haftasi" })).toBeVisible();
  await expect(page.getByText("Har kuni, daqiqa")).toBeVisible();
  // the parent session (HttpOnly cookie) keeps the panel open on a reload
  await page.reload();
  await expect(page.getByTestId("parent-dash")).toBeVisible();
  // lock it, come back: the keypad asks for the PIN; a wrong one says how many tries are left
  await page.getByRole("button", { name: "Panelni yopish" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/parent")); // the panel locks, then goes back
  await page.goto("/parent");
  await expect(page.getByText("4 xonali PIN kodni kiriting")).toBeVisible();
  for (const d of "1111") await page.getByRole("button", { name: d, exact: true }).click();
  await expect(page.getByText(/PIN noto‘g‘ri\. Yana \d ta urinish qoldi\./)).toBeVisible();
  for (const d of "2468") await page.getByRole("button", { name: d, exact: true }).click();
  await expect(page.getByTestId("parent-dash")).toBeVisible();
});

test("Achievements + Profile read the server badges", async ({ page }) => {
  await guest(page);
  await page.goto("/rewards");
  await expect(page.getByTestId("achievements").getByRole("listitem")).toHaveCount(4); // builder + fast retired with the games
  await expect(page.getByRole("listitem", { name: "Olovli: 0 / 7" })).toBeVisible();
  await page.goto("/profile");
  await expect(page.getByTestId("profile-achievements").getByRole("listitem")).toHaveCount(3);
});

test("a practice run that reaches the goal: Done → GoalDone (once) → Streak → next; Main then offers review", async ({ page }) => {
  await guest(page);
  let n = 0;
  await page.route("**/api/practice**", (r) => r.fulfill({ json: { problem: { ...CHOICE, key: `e2e#c-${++n}` } } }));
  await page.goto(`/practice/${SKILL}`);
  for (let i = 0; i < 5; i++) {
    await expect(page.getByTestId("quiz-question")).toHaveAttribute("data-key", `e2e#c-${i + 1}`);
    await page.getByRole("group", { name: "Tanla" }).getByRole("button").filter({ hasText: "5/7" }).click();
    await page.getByRole("button", { name: "Tekshirish" }).click();
    await page.locator('.v4-feedback[data-kind="right"]').getByRole("button", { name: "Davom etish" }).click();
  }
  await expect(page.getByTestId("quiz-done")).toBeVisible();
  await page.getByTestId("done-next").click();
  const s0 = await snapshot(page);
  if (s0.today.xp >= 20) {
    await expect(page.getByTestId("goal-done")).toBeVisible();
    await expect(page.getByText("Kunlik maqsad bajarildi!")).toBeVisible();
    await expect.poll(async () => (await snapshot(page)).today.goalShown).toBe(true);
    await page.getByTestId("goal-next").click();
  }
  // the first activity of the day started the streak
  await expect(page.getByTestId("streak")).toBeVisible();
  await expect(page.getByText("kunlik seriya!")).toBeVisible();
  await page.getByTestId("streak-next").click();
  await expect(page).toHaveURL(/\/(lesson\/[\w-]+|home|all-done)/);
  if ((await snapshot(page)).today.planDone) {
    await page.goto("/home");
    await expect(page.getByTestId("home-today").getByRole("link", { name: "Xatolarni takrorlash" })).toBeVisible();
    await page.goto("/all-done");
    await expect(page.getByText("Bugungi reja bajarildi!")).toBeVisible();
  }
});
