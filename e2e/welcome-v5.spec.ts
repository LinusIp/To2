// v5 Welcome + tutor picker (docs/design/buddy-v5/Buddy-01/02): the swipe bar starts onboarding (drag or tap), the
// tutor cards are one radio group (tap / arrow keys; the picked card gets the tick), the choice is saved to the guest,
// and «Menda hisob bor» shows only while accounts are on. TTS is stubbed (0 credits).
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function fresh(page: Page, accounts: "on" | "off" = "off") {
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  if (accounts === "off") await page.route("**/api/auth/config", (r) => r.fulfill({ json: { google: "off", email: "off" } }));
}

test("welcome: dragging the knob past halfway opens the tutor picker", async ({ page }) => {
  await fresh(page);
  await page.goto("/");
  await expect(page.getByTestId("welcome")).toBeVisible();
  await expect(page.getByTestId("splash-login")).toHaveCount(0);
  const bar = page.getByTestId("splash-cta");
  const knob = bar.locator(".w5-knob");
  const b = (await bar.boundingBox())!;
  const k = (await knob.boundingBox())!;
  await page.mouse.move(k.x + k.width / 2, k.y + k.height / 2);
  await page.mouse.down();
  await page.mouse.move(k.x + 60, k.y + k.height / 2, { steps: 4 });
  await page.mouse.move(b.x + b.width - 20, k.y + k.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect(page).toHaveURL(/\/onboarding/);
  await expect(page.getByTestId("onb-tutor")).toBeVisible();
});

test("welcome: a short drag slides back and stays; a tap starts", async ({ page }) => {
  await fresh(page);
  await page.goto("/");
  const bar = page.getByTestId("splash-cta");
  const k = (await bar.locator(".w5-knob").boundingBox())!;
  await page.mouse.move(k.x + 24, k.y + 24);
  await page.mouse.down();
  await page.mouse.move(k.x + 70, k.y + 24, { steps: 4 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  await expect(page).toHaveURL(/\/$/);
  await bar.click();
  await expect(page.getByTestId("onb-tutor")).toBeVisible();
});

test("welcome: «Menda hisob bor» shows while accounts are on", async ({ page }) => {
  await fresh(page, "on");
  await page.route("**/api/auth/config", (r) => r.fulfill({ json: { google: "mock", email: "mock" } }));
  await page.goto("/");
  await expect(page.getByTestId("splash-login")).toHaveAttribute("href", /\/kirish/);
});

test("tutor picker: one choice, arrow keys, saved to the guest", async ({ page }) => {
  await fresh(page);
  await page.goto("/onboarding");
  await expect(page.getByTestId("onb-tutor")).toHaveAttribute("data-ready", "1");
  const radios = page.getByRole("radio");
  await expect(radios).toHaveCount(3);
  // a new visitor starts on Blokbek (as in the mockup)
  await expect(page.getByTestId("pick-blokbek")).toHaveAttribute("data-on", "");
  await expect(page.locator(".w5p-tick")).toHaveCount(1);
  await page.getByTestId("pick-lola").getByRole("radio").click();
  await expect(page.getByTestId("pick-lola").getByRole("radio")).toHaveAttribute("aria-checked", "true");
  await expect(page.getByTestId("pick-lola").locator(".w5p-tick")).toBeVisible();
  await expect(page.locator(".w5p-tick")).toHaveCount(1);
  await page.keyboard.press("ArrowDown");
  await expect(page.getByTestId("pick-blokbek").getByRole("radio")).toHaveAttribute("aria-checked", "true");
  await expect(page.getByTestId("pick-blokbek").getByRole("radio")).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await expect(page.getByTestId("pick-ziyo").getByRole("radio")).toHaveAttribute("aria-checked", "true");
  // the voice button does not change the choice
  await page.getByTestId("pick-lola").getByRole("button", { name: /ovozini eshitish/ }).click();
  await expect(page.getByTestId("pick-ziyo").getByRole("radio")).toHaveAttribute("aria-checked", "true");
  await page.getByTestId("onb-next").click();
  await expect(page.getByTestId("onb-grade")).toBeVisible();
  await page.getByTestId("onb-next").click(); // the grade step creates the guest with the chosen tutor
  await expect(page.getByTestId("onb-goal")).toBeVisible();
  const me = await (await page.request.get("/api/user")).json();
  expect(me.user.characterId).toBe("ziyo");
});

for (const [route, id] of [["/", "welcome"], ["/onboarding", "onb-tutor"]] as const)
  test(`axe: no serious / critical violations on ${route}`, async ({ page }) => {
    await fresh(page, "on");
    await page.route("**/api/auth/config", (r) => r.fulfill({ json: { google: "mock", email: "mock" } }));
    await page.goto(route);
    await page.getByTestId(id).waitFor();
    const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(res.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
  });
