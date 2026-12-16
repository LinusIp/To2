// v5 Welcome + tutor picker (docs/design/buddy-v5/Buddy-01/02): the swipe bar starts onboarding (drag or tap), the
// tutor cards are one radio group (tap / arrow keys; the picked card gets the tick), the choice is saved to the guest,
// and «Menda hisob bor» shows only while accounts are on (Google-only: it starts Google; with email: → /kirish). TTS is
// stubbed (0 credits).
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function fresh(page: Page, accounts: "on" | "off" = "off") {
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  if (accounts === "off") await page.route("**/api/auth/config", (r) => r.fulfill({ json: { google: "off", email: "off" } }));
}

test("welcome: dragging the knob past halfway opens the onboarding", async ({ page }) => {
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
  await expect(page.getByTestId("onb-subject")).toBeVisible();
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
  await expect(page.getByTestId("onb-subject")).toBeVisible();
});

test("welcome: «Menda hisob bor» with Google-only accounts starts Google straight away", async ({ page }) => {
  await fresh(page, "on");
  await page.route("**/api/auth/config", (r) => r.fulfill({ json: { google: "mock", email: "off" } }));
  await page.goto("/");
  await page.getByTestId("splash-login").click();
  await expect(page.getByTestId("google-mock")).toBeVisible();
});

test("welcome: «Menda hisob bor» shows while accounts are on", async ({ page }) => {
  await fresh(page, "on");
  await page.route("**/api/auth/config", (r) => r.fulfill({ json: { google: "mock", email: "mock" } }));
  await page.goto("/");
  await expect(page.getByTestId("splash-login")).toHaveAttribute("href", /\/kirish/);
});

test("tutor picker: one choice, arrow keys, saved to the guest", async ({ page }) => {
  await fresh(page);
  await page.goto("/onboarding?s=tutor");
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
  await page.getByTestId("onb-next").click(); // creates the guest with the chosen tutor (grade 5), then the lesson (Google off here)
  await expect(page).toHaveURL(/\/lesson\/|\/home/);
  const me = await (await page.request.get("/api/user")).json();
  expect(me.user.characterId).toBe("ziyo");
  expect(me.user.grade).toBe(5);
});

for (const [route, id] of [["/", "welcome"], ["/onboarding", "onb-subject"], ["/onboarding?s=tutor", "onb-tutor"]] as const)
  test(`axe: no serious / critical violations on ${route}`, async ({ page }) => {
    await fresh(page, "on");
    await page.route("**/api/auth/config", (r) => r.fulfill({ json: { google: "mock", email: "mock" } }));
    await page.goto(route);
    await page.getByTestId(id).waitFor();
    const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(res.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
  });

// phone feedback (docs/plan/ui-v5/phone-feedback-report.md): the picked tutor is alive and drawn from the full-body render
test("tutor picker: the chosen tutor wiggles when picked, then breathes; the others stand still", async ({ page }) => {
  await fresh(page);
  await page.goto("/onboarding?s=tutor");
  await expect(page.getByTestId("onb-tutor")).toHaveAttribute("data-ready", "1");
  const anim = (id: string) => page.getByTestId(`pick-${id}`).locator(".w5p-fig").evaluate((e) => getComputedStyle(e).animationName);
  await expect.poll(() => anim("blokbek")).toContain("w5p-idle");
  expect(await anim("lola")).toBe("none");
  // a render (not the old 212 px face), at least 2.5 image pixels per CSS pixel in the well
  const fig = await page.getByTestId("pick-lola").locator(".w5p-fig").evaluate((e: HTMLImageElement) => ({ src: e.currentSrc, density: e.naturalHeight / e.getBoundingClientRect().height }));
  expect(fig.src).toMatch(/\/v5\/tutors?\/lola(-stand)?\.webp$/);
  expect(fig.density).toBeGreaterThanOrEqual(2.5);
  await page.getByTestId("pick-lola").locator(".w5p-radio").click();
  await expect.poll(() => anim("lola")).toContain("w5p-wiggle");
  expect(await anim("blokbek")).toBe("none");
});

test("tutor picker: reduced motion = no idle or wiggle", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await fresh(page);
  await page.goto("/onboarding?s=tutor");
  await expect(page.getByTestId("onb-tutor")).toHaveAttribute("data-ready", "1");
  expect(await page.getByTestId("pick-blokbek").locator(".w5p-fig").evaluate((e) => getComputedStyle(e).animationName)).toBe("none");
});

test("splash: the wordmark is white, still the page's h1 «buddy»", async ({ page }) => {
  await fresh(page);
  await page.goto("/?splash=hold");
  const h1 = page.getByTestId("splash").getByRole("heading", { level: 1, name: "buddy" });
  await expect(h1).toBeVisible();
  await expect(h1).toHaveCSS("color", "rgb(255, 255, 255)");
  expect(await h1.evaluate((e) => getComputedStyle(e, "::before").content)).toBe('"buddy"');
});

// "/ingliz": the English ad's link — one tap from Welcome to the first English lesson
const meOf = async (page: Page) => (await (await page.request.get("/api/user")).json()) as { user: { grade: number; characterId: string } | null };

test("/ingliz: one tap on «Boshlash» makes a guest and opens the first English lesson", async ({ page }) => {
  await fresh(page, "on");
  await page.route("**/api/auth/config", (r) => r.fulfill({ json: { google: "mock", email: "off" } }));
  let created = 0;
  page.on("request", (r) => void (r.method() === "POST" && new URL(r.url()).pathname === "/api/user" && created++));
  await page.goto("/ingliz");
  await expect(page.getByTestId("welcome")).toBeVisible();
  expect((await meOf(page)).user).toBeNull();
  await page.getByTestId("splash-cta").dblclick(); // an impatient double tap still makes one guest
  await expect(page).toHaveURL(/\/lesson\/en-alphabet/);
  await expect(page.getByTestId("stage-lesson")).toBeVisible();
  expect(created).toBe(1);
  expect((await meOf(page)).user).toMatchObject({ grade: 5, characterId: "blokbek" });
});

test("/ingliz: dragging the knob starts too; opened again, the link goes to Home on English", async ({ page }) => {
  await fresh(page);
  await page.goto("/ingliz");
  const bar = page.getByTestId("splash-cta");
  const b = (await bar.boundingBox())!;
  const k = (await bar.locator(".w5-knob").boundingBox())!;
  await page.mouse.move(k.x + 24, k.y + 24);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width - 20, k.y + 24, { steps: 8 });
  await page.mouse.up();
  await expect(page).toHaveURL(/\/lesson\/en-alphabet/);
  await page.evaluate(() => localStorage.clear());
  await page.goto("/ingliz");
  await expect(page).toHaveURL(/\/home/);
  await expect(page.locator('a[href*="/lesson/en-alphabet"], a[href*="en-alphabet"]').first()).toBeVisible();
});

test("/ingliz: when the profile can't be saved it says so, and a second tap works", async ({ page }) => {
  await fresh(page);
  await page.route("**/api/user", (r) => (r.request().method() === "POST" ? r.fulfill({ status: 500 }) : r.continue()));
  await page.goto("/ingliz");
  const bar = page.getByTestId("splash-cta");
  await bar.click();
  await expect(page.getByRole("status").or(page.getByRole("alert")).filter({ hasText: /\S/ }).first()).toBeVisible();
  await expect(page).toHaveURL(/\/ingliz$/);
  await page.unroute("**/api/user");
  await bar.click();
  await expect(page).toHaveURL(/\/lesson\/en-alphabet/);
});
