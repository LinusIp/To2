// Wave 1 · W3 "learn screens" (docs/plan/wave1/w3-learn.md): the fixes from the UI audit (B) and the mockup diff (C)
// stay fixed — Ustoz chips, Darslar (v5 topic grid), Review empty state, Roadmap a11y + sticky bars, practice
// counter. TTS + STT are stubbed: 0 credits.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function guest(page: Page) {
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  await page.route("**/api/stt**", (r) => r.fulfill({ status: 204 }));
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("to2-a11y", JSON.stringify({ asked: true, presets: [] })));
  const r = await page.request.post("/api/user", { data: { nickname: "E2E", grade: 6, characterId: "ziyo" } });
  expect(r.ok()).toBeTruthy();
}

test("Ustoz: 'Istalgan savolni ber' chips open the chat with the question", async ({ page }) => {
  await guest(page);
  await page.goto("/tutors");
  const chips = page.getByTestId("tutor-chip");
  await expect(chips).toHaveCount(4);
  // v5 (Buddy-05-Ustoz.html): the chips are 40 px pills whose ::before reaches 2 px above and below — a 44 px target,
  // like the shared FilterPill
  for (const c of await chips.all()) {
    const h = (await c.boundingBox())!.height;
    const reach = await c.evaluate((el) => {
      const b = getComputedStyle(el, "::before");
      return b.position === "absolute" ? -parseFloat(b.top) - parseFloat(b.bottom) : 0;
    });
    expect(h + reach).toBeGreaterThanOrEqual(44);
  }
  // the stage is ≤ 260 px, so the tutor cards end above the sticky CTA
  const stage = await page.getByRole("region", { name: /tanlangan ustoz/ }).boundingBox();
  expect(stage!.height).toBeLessThanOrEqual(260);
  const cards = await page.getByRole("radiogroup").boundingBox();
  const cta = await page.getByTestId("ask-tutor").boundingBox();
  expect(cards!.y + cards!.height).toBeLessThanOrEqual(cta!.y + 1);
  await chips.first().click();
  await expect(page).toHaveURL(/\/tutors\/ask\?q=/);
});

test("Ustozdan so‘rash: greeting + suggestions, the answer comes in as plain text, Enter sends, new chat clears", async ({ page }) => {
  await guest(page);
  await page.goto("/tutors/ask");
  const chat = page.getByTestId("ask-tutor-chat");
  await expect(chat).toHaveAttribute("data-empty", "");
  await chat.getByRole("button", { name: "EKUK nima?" }).click();
  await expect(page.getByTestId("ask-answer").getByRole("button", { name: "Nusxa olish" })).toBeVisible({ timeout: 30_000 });
  // Shift+Enter is a new line, Enter sends and empties the field
  const field = page.getByTestId("ask-input");
  await field.fill("Foiz");
  await field.press("Shift+Enter");
  await expect(field).toHaveValue("Foiz\n");
  await field.press("Enter");
  await expect(field).toHaveValue("");
  await expect(page.getByTestId("ask-answer")).toHaveCount(2);
  await page.getByTestId("ask-new").click();
  // a fixed safety line reaches the learner (the server used to send `done` before it → "Javob kelmadi")
  await field.fill("Telefon raqamim 901234567");
  await field.press("Enter");
  await expect(page.getByTestId("ask-answer").getByRole("button", { name: "Nusxa olish" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("ask-answer")).not.toContainText("Javob kelmadi");
  await page.getByTestId("ask-new").click();
  await expect(chat).toHaveAttribute("data-empty", "");
});

test("Darslar (v5): sand progress card, filters, the topic grid in the mockup colours, no old tiles, subject sheet", async ({ page }) => {
  await guest(page);
  await page.goto("/fan/matematika");
  await expect(page.getByRole("heading", { level: 1, name: "Darslar" })).toBeVisible();
  await expect(page.getByTestId("current-unit")).toHaveCSS("background-color", "rgb(232, 213, 183)"); // sand
  // filters with counts; "Hammasi" is on
  const group = page.getByRole("group", { name: "Bo‘limlarni saralash" });
  await expect(group.getByRole("button")).toHaveCount(3);
  await expect(group.getByRole("button", { name: /^Hammasi · \d+$/ })).toHaveAttribute("aria-pressed", "true");
  // the topic grid: one link per unit, 2 columns, ≥ 44 px, no two neighbours alike, no v4 tile / glyph / hero left
  const cards = page.getByTestId("topic-grid").locator("a");
  const n = await cards.count();
  expect(n).toBeGreaterThanOrEqual(8);
  const info = await cards.evaluateAll((els) => els.map((e) => ({ bg: getComputedStyle(e).backgroundColor, locked: e.hasAttribute("data-locked"), r: e.getBoundingClientRect().toJSON() })));
  for (const c of info) expect(Math.min(c.r.width, c.r.height)).toBeGreaterThanOrEqual(44);
  expect(info[1].r.y).toBeCloseTo(info[0].r.y, 0);
  expect(info[2].r.y).toBeGreaterThan(info[0].r.y);
  for (let i = 0; i < n; i++) {
    if (info[i].locked) continue;
    if (i % 2 && !info[i - 1].locked) expect(info[i].bg).not.toBe(info[i - 1].bg);
    if (i >= 2 && !info[i - 2].locked) expect(info[i].bg).not.toBe(info[i - 2].bg);
  }
  await expect(page.locator("[data-glyph], [data-testid=unit-hero], [data-testid=subject-header]")).toHaveCount(0);
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
  await expect(page.getByRole("button", { name: /orqaga/i })).toHaveCount(0);
  // "Tugagan" filters the grid
  // (retried: on a cold dev server the first tap can land before hydration)
  await expect(async () => {
    await group.getByRole("button", { name: /^Tugagan/ }).click();
    await expect(group.getByRole("button", { name: /^Tugagan/ })).toHaveAttribute("aria-pressed", "true", { timeout: 1000 });
  }).toPass();
  // the subject pill opens the sheet; Fizika switches the subject
  await page.getByTestId("subject-pill").click();
  await page.getByRole("dialog").getByRole("link", { name: "Fizika" }).click();
  await expect(page).toHaveURL(/\/fan\/fizika$/);
  await expect(page.getByTestId("subject-pill")).toContainText("Fizika");
  // a topic card opens its topic page
  await page.getByTestId("topic-grid").locator("a").first().click();
  await expect(page).toHaveURL(/\/tower\/.+\?course=fizika$/);
});

test("Review: the empty state has one primary action to the lessons", async ({ page }) => {
  await guest(page);
  await page.goto("/review");
  const go = page.getByTestId("review-to-lessons");
  await expect(go).toBeVisible();
  await go.click();
  await expect(page).toHaveURL(/\/fan\/matematika/);
});

test("Roadmap: 0 serious axe issues, 44 px targets, sticky header + Davom etish", async ({ page }) => {
  await guest(page);
  await page.goto("/roadmap");
  await expect(page.getByTestId("roadmap-continue")).toBeVisible();
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
  for (const el of await page.locator("[role=tab], a.island-node").all()) {
    const b = (await el.boundingBox())!;
    expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(44);
  }
  await page.evaluate(() => window.scrollTo(0, 2000));
  await expect(page.getByTestId("roadmap-header")).toBeInViewport();
  await expect(page.getByTestId("roadmap-continue")).toBeInViewport();
});

test("Practice: a visible 1/N counter", async ({ page }) => {
  await guest(page);
  await page.goto("/practice/frac-add-like");
  await expect(page.getByTestId("quiz-progress")).toBeVisible();
  await expect(page.getByTestId("quiz-progress")).toHaveText(/^1\/\d+$/);
});
