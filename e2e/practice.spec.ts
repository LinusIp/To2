// Practice screen v2 (docs/mockups/v2/6-mashq.png + the user's decision of 30 Nov): 2×2 ChoiceTiles when the problem has
// choices, the big number keypad for free answers; a soft hint on a miss (never red), "Ko‘rsatib ber" after 2 misses.
// /api/practice is answered with fixed problems so every run sees the same screen; /api/answer is the real mathjs check.
// TTS is stubbed: 0 credits.
import { expect, test, type Page } from "@playwright/test";

const SKILL = "frac-add-unlike";
const NUMBER = { skillId: SKILL, q: "7 · 8 = ?", expect: { kind: "number", answer: "56" }, hint: "7 ni 8 marta qo'shing.", key: "e2e#num" };
const CHOICE = {
  skillId: SKILL,
  q: "2/7 + 3/7 = ?",
  expect: { kind: "choice", answer: "5/7", choices: ["2/7", "5/7", "5/14", "3/7"] },
  hint: "Maxraj bir xil — faqat suratlarni qo'shamiz.",
  key: "e2e#choice",
};

async function open(page: Page, problems: object[], before?: string) {
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  let n = 0;
  await page.route("**/api/practice**", (r) => {
    const p = problems[Math.min(n, problems.length - 1)] as { key: string };
    n++;
    return r.fulfill({ json: { problem: { ...p, key: `${p.key}-${n}` } } });
  });
  const r = await page.request.post("/api/user", { data: { nickname: "E2E", grade: 6, characterId: "blokbek" } });
  expect(r.ok()).toBeTruthy();
  if (before) await page.goto(before); // a real page behind the quiz in history (browser back lands there)
  await page.goto(`/practice/${SKILL}`);
  await expect(page.getByTestId("quiz-question")).not.toHaveAttribute("data-key", "");
}

const key = (page: Page, k: string) => page.locator(`[data-key="${k}"]`);
const display = (page: Page) => page.getByTestId("keypad-display");
const check = (page: Page) => page.getByRole("button", { name: "Tekshir" });

test("free answer: the keypad builds the answer; Tekshir is the one main button", async ({ page }) => {
  await open(page, [NUMBER]);
  await expect(page.getByTestId("keypad")).toBeVisible();
  await expect(page.getByRole("radio")).toHaveCount(0); // no free-text radios, no choice tiles
  await expect(check(page)).toBeDisabled();

  // every key is a real ≥ 44 px target with a name
  for (const k of ["0", "1", "5", "9", "/", "−", ",", "back"]) {
    const box = (await key(page, k).boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.width).toBeGreaterThanOrEqual(44);
  }
  await expect(page.getByRole("button", { name: "o‘chirish" })).toBeVisible();

  // fraction, sign toggle, backspace, comma
  for (const k of ["3", "/", "4", "−"]) await key(page, k).click();
  await expect(display(page)).toHaveValue("−3/4");
  await key(page, "back").click();
  await expect(display(page)).toHaveValue("−3/");
  await expect(check(page)).toBeDisabled(); // ends in "/": not a whole answer yet
  for (let i = 0; i < 3; i++) await key(page, "back").click();
  await key(page, ",").click();
  await expect(display(page)).toHaveValue("0,");

  // a physical keyboard types through the same rules
  await display(page).fill("5.5");
  await expect(display(page)).toHaveValue("5,5");
  await display(page).fill("");

  // right answer: green box, "Barakalla", Davom etish → next question
  await key(page, "5").click();
  await key(page, "6").click();
  await expect(check(page)).toBeEnabled();
  await check(page).click();
  await expect(page.getByText("Barakalla! To'g'ri!")).toBeVisible();
  await expect(display(page)).toHaveAttribute("data-state", "right");
  await expect(page.getByTestId("quiz-progress")).toHaveText("1/5");
  await page.getByRole("button", { name: "Davom etish" }).click();
  await expect(page.getByTestId("quiz-progress")).toHaveText("2/5");
  await expect(display(page)).toHaveValue("");
});

test("a miss gives a soft hint (never red); after 2 misses 'Ko‘rsatib ber' shows the answer", async ({ page }) => {
  await open(page, [NUMBER]);
  await key(page, "4").click();
  await key(page, "2").click();
  await check(page).click();
  const hint = page.getByText(/Maslahat:/);
  await expect(hint).toBeVisible();
  await expect(display(page)).toHaveAttribute("data-state", "wrong");
  // warm tan, not red: the box border is the soft-wrong token
  const border = await display(page).evaluate((el) => getComputedStyle(el).borderTopColor);
  expect(border).toBe("rgb(231, 180, 114)");
  // the AI report button stays mounted next to the hint
  await expect(page.getByRole("button", { name: /xabar berish/i })).toBeVisible();
  // the main button stays on screen (the picture makes room)
  expect((await check(page).boundingBox())!.y + 60).toBeLessThanOrEqual(812);
  // editing clears the wrong state
  await key(page, "back").click();
  await expect(display(page)).toHaveAttribute("data-state", "idle");
  await key(page, "3").click();
  await check(page).click();
  await expect(page.getByRole("button", { name: /Ko.rsatib ber/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Darsni qayta ko'rish" })).toBeVisible();
  await page.getByRole("button", { name: /Ko.rsatib ber/ }).click();
  await expect(display(page)).toHaveValue("56");
  await expect(display(page)).toHaveAttribute("data-state", "right");
  await expect(page.getByText("To‘g‘ri javob: 56")).toBeVisible();
  await page.getByRole("button", { name: "Keyingi savol" }).click();
  await expect(page.getByTestId("quiz-progress")).toHaveText("2/5");
});

test("choices: 2×2 tiles, keys 1–4 select, Enter checks, wrong is tan, right is green", async ({ page }) => {
  await open(page, [CHOICE]);
  const group = page.getByRole("group", { name: "Tanla" });
  const tiles = group.getByRole("button");
  await expect(tiles).toHaveCount(4);
  await expect(page.getByTestId("keypad")).toHaveCount(0);
  // 2×2: two tiles share a row
  const [a, b, c] = await Promise.all([0, 1, 2].map(async (i) => (await tiles.nth(i).boundingBox())!));
  expect(Math.abs(a.y - b.y)).toBeLessThan(2);
  expect(c.y).toBeGreaterThan(a.y + a.height - 1);
  expect(a.height).toBeGreaterThanOrEqual(64);

  await expect(check(page)).toBeDisabled();
  await page.keyboard.press("1"); // "2/7"
  await expect(tiles.nth(0)).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Enter");
  await expect(page.getByText(/Maslahat:/)).toBeVisible();
  await expect(tiles.nth(0)).toHaveAttribute("data-state", "wrong");
  const bg = await tiles.nth(0).evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg).toBe("rgb(251, 241, 226)"); // soft-wrong-bg, not a red error

  await group.getByRole("button").filter({ hasText: "5/7" }).click();
  await check(page).click();
  await expect(page.getByText("Barakalla! To'g'ri!")).toBeVisible();
  await expect(group.getByRole("button").filter({ hasText: "5/7" })).toHaveAttribute("data-state", "right");
  await page.getByRole("button", { name: "Davom etish" }).click();
  await expect(page.getByTestId("quiz-progress")).toHaveText("2/5");
});

test("regression (To2-qa): after a right answer the ✕ sheet holds the next question; staying resumes it", async ({ page }) => {
  await open(page, [CHOICE]);
  let fetches = 0;
  page.on("request", (r) => {
    if (r.url().includes("/api/practice")) fetches++;
  });
  await page.getByRole("group", { name: "Tanla" }).getByRole("button").filter({ hasText: "5/7" }).click();
  await check(page).click();
  await expect(page.getByText("Barakalla! To'g'ri!")).toBeVisible();
  await page.getByRole("button", { name: "Yopish" }).click();
  await expect(page.getByRole("dialog", { name: "Testdan chiqasanmi?" })).toBeVisible();
  await page.waitForTimeout(2500); // well past the 1.2 s auto-advance
  expect(fetches).toBe(0); // nothing fetched behind the sheet
  await page.getByRole("button", { name: "Testni davom ettirish" }).click();
  await expect(page.getByTestId("quiz-progress")).toHaveText("2/5"); // the countdown continued
  expect(fetches).toBe(1);
});

test("regression (To2-qa): a question still loading when the learner leaves does not break the next page", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await open(page, [CHOICE], "/roadmap");
  // hold the next /api/practice answer, like a slow phone network
  await page.unroute("**/api/practice**");
  await page.route("**/api/practice**", async (r) => {
    await new Promise((res) => setTimeout(res, 800));
    await r.fulfill({ json: { problem: { ...CHOICE, key: "e2e#slow" } } }).catch(() => {});
  });
  await page.getByRole("group", { name: "Tanla" }).getByRole("button").filter({ hasText: "5/7" }).click();
  await check(page).click();
  await page.getByRole("button", { name: "Davom etish" }).click(); // starts the slow fetch
  await page.getByRole("button", { name: "Yopish" }).click();
  await page.getByRole("button", { name: "Xaritaga qaytish" }).click();
  await expect(page).toHaveURL(/\/roadmap/);
  await page.waitForTimeout(1200); // the held answer arrives after the page changed
  await page.goBack();
  await expect(page.locator("main")).toBeVisible();
  expect(errors).toEqual([]);
});

test("× opens the shared bottom sheet; staying keeps the question", async ({ page }) => {
  await open(page, [CHOICE]);
  await page.getByRole("button", { name: "Yopish" }).click();
  const sheet = page.getByRole("dialog", { name: "Testdan chiqasanmi?" });
  await expect(sheet).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await expect(page.getByRole("group", { name: "Tanla" })).toBeVisible();
});
