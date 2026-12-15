// Dunyo's first-visit tour (src/components/home/HomeTour.tsx): three stops, can be skipped at any of them, shown once.
// Automated browsers don't get it on their own, so ?tour=1 asks for it. TTS stubbed (0 credits).
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  expect((await page.request.post("/api/user", { data: { nickname: "Tur", grade: 5, characterId: "blokbek" } })).ok()).toBeTruthy();
});

test("three stops, every card on screen, then it closes", async ({ page }) => {
  await page.goto("/home?tour=1");
  const tour = page.getByTestId("home-tour");
  for (const title of ["Bugungi darsing", "Fanlar", "Pastdagi tugmalar"]) {
    await expect(tour.getByRole("heading")).toHaveText(title);
    await expect(page.getByTestId("tour-next")).toBeInViewport({ ratio: 1 });
    await page.getByTestId("tour-next").click();
  }
  await expect(tour).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("to2-pref:home-tour"))).toBe("1");
});

test("«O‘tkazib yuborish» and Esc end it", async ({ page }) => {
  await page.goto("/home?tour=1");
  await page.getByTestId("tour-skip").click();
  await expect(page.getByTestId("home-tour")).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("home-tour")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("home-tour")).toHaveCount(0);
});
