// Wave 1 · W3 "learn screens" (docs/plan/wave1/w3-learn.md): the fixes from the UI audit (B) and the mockup diff (C)
// stay fixed — Ustoz chips, Subject hero/tiles/Locked sheet, Review empty state, Roadmap a11y + sticky bars, practice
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

test("Subject: blue hero, title clear of the art, one glyph per unit, no back on the tab root, one-line Locked CTA", async ({ page }) => {
  await guest(page);
  await page.goto("/fan/matematika");
  const hero = page.getByTestId("unit-hero");
  await expect(hero).toHaveCSS("background-color", "rgb(37, 99, 235)");
  const title = await page.getByTestId("unit-hero-title").boundingBox();
  const art = await hero.locator("img").boundingBox();
  expect(title!.x + title!.width).toBeLessThanOrEqual(art!.x + 1);
  const kinds = await page.locator("[data-testid=topic-grid] [data-glyph]").evaluateAll((els) => els.map((e) => e.getAttribute("data-glyph")));
  expect(new Set(kinds).size).toBe(kinds.length);
  await expect(page.getByTestId("subject-header").getByRole("button", { name: /orqaga/i })).toHaveCount(0);
  await expect(page.getByTestId("subject-header")).toHaveCSS("position", "sticky");

  await page.goto("/fan/matematika?locked=1");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const start = page.getByTestId("locked-start");
  await expect(start).toHaveText(/boshlash/i);
  expect((await start.boundingBox())!.height).toBeLessThan(64); // one line
  await expect(dialog.locator(".sheet").getByRole("button", { name: "Yopish" })).toHaveCount(0); // no ✕ in the panel (handle + backdrop + Esc)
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
