// Practice (design v4 Q · QSel · QRight · QWrong · Exit): 2×2 ChoiceTiles when the problem has choices, the big number
// keypad for free answers. Feedback is a sheet that replaces the footer: right = green, 1st miss = an amber hint (never
// red), 2nd miss = the answer + why (and the question goes to Takrorlash).
// /api/practice is answered with fixed problems so every run sees the same screen; /api/answer is the real mathjs check.
// TTS is stubbed: 0 credits.
import { expect, test, type Page } from "@playwright/test";
import { DEV_ONLY, hasDevRoutes } from "./devRoutes";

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
  if (before) {
    await page.goto(before); // a real page behind the quiz in history (browser back lands there)
    await page.waitForFunction((p) => (sessionStorage.getItem("to2:nav") ?? "").includes(`"cur":"${p}"`), before); // hydrated + noted
  }
  await page.goto(`/practice/${SKILL}`);
  await expect(page.getByTestId("quiz-question")).not.toHaveAttribute("data-key", "");
}

const key = (page: Page, k: string) => page.locator(`[data-key="${k}"]`);
const display = (page: Page) => page.getByTestId("keypad-display");
const check = (page: Page) => page.getByRole("button", { name: "Tekshirish" });
const sheet = (page: Page, kind: "right" | "wrong" | "hint") => page.locator(`.v4-feedback[data-kind="${kind}"]`);
// the amber tokens (globals.css): wrong-line #f2c27c, wrong-soft #fff3e0 — never red
const AMBER_LINE = "rgb(242, 194, 124)";
const AMBER_SOFT = "rgb(255, 243, 224)";

test("free answer: the keypad builds the answer; Tekshirish is the one main button", async ({ page }) => {
  await open(page, [NUMBER]);
  await expect(page.getByTestId("keypad")).toBeVisible();
  await expect(page.getByRole("radio")).toHaveCount(0);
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

  // right answer: the green sheet replaces the footer, the box turns green, Davom etish → the next question
  await key(page, "5").click();
  await key(page, "6").click();
  await expect(check(page)).toBeEnabled();
  await check(page).click();
  await expect(sheet(page, "right")).toBeVisible();
  await expect(sheet(page, "right").getByText(/\+\d+ XP/)).toBeVisible();
  await expect(display(page)).toHaveAttribute("data-state", "right");
  await expect(check(page)).toHaveCount(0); // one main button: the sheet's
  await expect(page.getByTestId("quiz-progress")).toHaveText("1/5");
  await sheet(page, "right").getByRole("button", { name: "Davom etish" }).click();
  await expect(page.getByTestId("quiz-progress")).toHaveText("2/5");
  await expect(display(page)).toHaveValue("");
});

test("1st miss: an amber hint sheet (never red); 2nd miss: the answer + why, then Takrorlash @dev", async ({ page }) => {
  await open(page, [NUMBER]);
  await key(page, "4").click();
  await key(page, "2").click();
  await check(page).click();
  await expect(sheet(page, "hint")).toBeVisible();
  await expect(sheet(page, "hint").getByText(/Maslahat:/)).toBeVisible();
  await expect(display(page)).toHaveAttribute("data-state", "wrong");
  expect(await display(page).evaluate((el) => getComputedStyle(el).borderTopColor)).toBe(AMBER_LINE);
  expect(await sheet(page, "hint").evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(AMBER_SOFT);
  // the AI report flag sits on the sheet and opens the v4 report sheet: pick a reason, write a comment, send
  await sheet(page, "hint").getByRole("button", { name: "Xabar berish" }).click();
  const rep = page.getByRole("dialog", { name: "Nima noto‘g‘ri?" });
  await expect(rep).toBeVisible();
  await expect(rep.getByRole("button", { name: "Yuborish" })).toBeDisabled(); // a reason first
  await rep.getByRole("button", { name: "Tushunarsiz" }).click();
  await rep.getByRole("button", { name: "Ovozli izoh" }).click();
  const comment = `e2e-hint-${Math.random().toString(36).replace(/[^a-z]/g, "").slice(0, 8)}`;
  await rep.getByRole("textbox").fill(comment);
  await rep.getByRole("button", { name: "Yuborish" }).click();
  await expect(page.getByText("Rahmat! Tekshirib chiqamiz.")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  // the stored row is read back from /dev/reports, which only the dev server has: on a built app that one check is
  // skipped (annotated), the rest of the test still runs
  if (await hasDevRoutes(page.request)) {
    const stored = ((await (await page.request.get("/dev/reports")).json()) as { reports: { comment: string | null; kind: string; reason: string; answer: string }[] }).reports.find((x) => x.comment === comment);
    expect(stored).toMatchObject({ kind: "practice", reason: "unclear", answer: NUMBER.hint });
  } else test.info().annotations.push({ type: "skipped check", description: `/dev/reports lookup — ${DEV_ONLY}` });
  // "Yana urinish" closes the hint; editing clears the wrong state
  await sheet(page, "hint").getByRole("button", { name: "Yana urinish" }).click();
  await expect(sheet(page, "hint")).toHaveCount(0);
  await key(page, "back").click();
  await expect(display(page)).toHaveAttribute("data-state", "idle");
  await key(page, "3").click();
  await check(page).click();
  // 2nd miss: the answer is shown (green box) with why; "Darsni qayta ko'rish" above the sheet
  await expect(sheet(page, "wrong")).toBeVisible();
  await expect(sheet(page, "wrong").getByText("To‘g‘ri javob: 56")).toBeVisible();
  await expect(display(page)).toHaveValue("56");
  await expect(display(page)).toHaveAttribute("data-state", "right");
  await expect(page.getByRole("button", { name: "Darsni qayta ko'rish" })).toBeVisible();
  const btn = sheet(page, "wrong").getByRole("button", { name: "Tushundim" });
  // measure once the sheet has finished sliding in (cloud check m1: measured mid-animation, it flaked 1 in 5)
  await sheet(page, "wrong").evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)));
  await expect.poll(async () => (await btn.boundingBox())!.y).toBeLessThanOrEqual(812 - 52); // stays on screen
  // the miss is in the server's review queue (src/lib/progress)
  const queued = ((await (await page.request.get("/api/review")).json()) as { review: { today: { q: string }[] } }).review.today;
  expect(queued.map((x) => x.q)).toContain("7 · 8 = ?");
  await btn.click();
  await expect(page.getByTestId("quiz-progress")).toHaveText("2/5");
});

test("choices: 2×2 tiles, keys 1–4 select, Enter checks, wrong is amber, right is green", async ({ page }) => {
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
  await expect(sheet(page, "hint")).toBeVisible();
  await expect(tiles.nth(0)).toHaveAttribute("data-state", "wrong");
  expect(await tiles.nth(0).evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(AMBER_SOFT);

  await group.getByRole("button").filter({ hasText: "5/7" }).click(); // picking again closes the hint
  await expect(sheet(page, "hint")).toHaveCount(0);
  await check(page).click();
  await expect(sheet(page, "right")).toBeVisible();
  await expect(group.getByRole("button").filter({ hasText: "5/7" })).toHaveAttribute("data-state", "right");
  await sheet(page, "right").getByRole("button", { name: "Davom etish" }).click();
  await expect(page.getByTestId("quiz-progress")).toHaveText("2/5");
});

test("regression (To2-qa): after a right answer the ✕ sheet fetches nothing behind it; staying keeps the answer", async ({ page }) => {
  await open(page, [CHOICE]);
  let fetches = 0;
  page.on("request", (r) => {
    if (r.url().includes("/api/practice")) fetches++;
  });
  await page.getByRole("group", { name: "Tanla" }).getByRole("button").filter({ hasText: "5/7" }).click();
  await check(page).click();
  await expect(sheet(page, "right")).toBeVisible();
  await page.getByRole("button", { name: "Yopish" }).click();
  const exit = page.getByRole("dialog", { name: "Hozir chiqib ketasanmi?" });
  await expect(exit).toBeVisible();
  await page.waitForTimeout(2500);
  expect(fetches).toBe(0); // nothing fetched behind the sheet
  await exit.getByRole("button", { name: "Davom etish" }).click();
  await expect(exit).toHaveCount(0);
  await expect(sheet(page, "right")).toBeVisible();
  await expect(page.getByTestId("quiz-progress")).toHaveText("1/5");
  await sheet(page, "right").getByRole("button", { name: "Davom etish" }).click();
  await expect(page.getByTestId("quiz-progress")).toHaveText("2/5");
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
  await sheet(page, "right").getByRole("button", { name: "Davom etish" }).click(); // starts the slow fetch
  await page.getByRole("button", { name: "Yopish" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Chiqish" }).click();
  await expect(page).toHaveURL(/\/roadmap/);
  await page.waitForTimeout(1200); // the held answer arrives after the page changed
  await page.goBack();
  await expect(page.locator("main")).toBeVisible();
  expect(errors).toEqual([]);
});

test("✕ opens the Exit sheet (the tutor asks); Escape keeps the question", async ({ page }) => {
  await open(page, [CHOICE]);
  await page.getByRole("button", { name: "Yopish" }).click();
  const exit = page.getByRole("dialog", { name: "Hozir chiqib ketasanmi?" });
  await expect(exit).toBeVisible();
  await expect(exit.getByText("Javoblaring saqlanadi. Keyin shu joydan davom ettirasan.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(exit).toHaveCount(0);
  await expect(page.getByRole("group", { name: "Tanla" })).toBeVisible();
});
