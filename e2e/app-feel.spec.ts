// Wave 2 "app feel" sweep (docs/plan/wave2/report.md): the shared Sheet (one closing affordance, flag title, focus on
// the panel), one <h1> and no nested <main> per screen, text not selectable outside fields, distinct tab icons, and a
// finished badge that looks finished. Mock mode, TTS + STT stubbed: 0 credits.
import { expect, test, type Page } from "@playwright/test";

async function guest(page: Page, grade = 6) {
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  await page.route("**/api/stt**", (r) => r.fulfill({ status: 204 }));
  const r = await page.request.post("/api/user", { data: { nickname: "E2E", grade, characterId: "lola" } });
  expect(r.ok()).toBeTruthy();
}

/** the v4 lesson, playing, with the "Xabar" button enabled (a caption is on screen) */
async function lessonWithReport(page: Page) {
  await page.goto("/lesson/frac-add-unlike?speed=3");
  const lesson = page.getByTestId("stage-lesson");
  const start = page.getByTestId("start");
  await Promise.race([start.waitFor({ state: "visible", timeout: 60_000 }).then(() => start.click()), expect(lesson).toHaveAttribute("data-ready", "1", { timeout: 60_000 })]).catch(() => {});
  await expect(lesson).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
  const btn = page.getByRole("button", { name: /xabar berish/i });
  await expect(btn).toBeEnabled({ timeout: 60_000 });
  return btn;
}

/** what has focus: inside the dialog? a button? does anything match :focus-visible (the ring)? */
const focusInfo = (page: Page) =>
  page.evaluate(() => {
    const a = document.activeElement as HTMLElement | null;
    // the ring: a control matching :focus-visible (the panel itself may match it, but it draws no outline)
    const fv = document.querySelector<HTMLElement>(":focus-visible");
    const ring = !!fv && (fv.matches("button, a, input, [role=radio]") || getComputedStyle(fv).outlineStyle !== "none");
    return { inDialog: !!a?.closest('[role="dialog"]'), tag: a?.tagName ?? "", ring, text: (a?.textContent ?? "").trim().slice(0, 40) };
  });

test("Report sheet on a phone: flag title, no ✕ (handle + Esc close), focus on the panel, Tab reaches the tiles, re-renders keep focus", async ({ page }) => {
  await guest(page);
  const btn = await lessonWithReport(page);
  await btn.click();
  const sheet = page.getByRole("dialog", { name: "Nima noto‘g‘ri?" });
  await expect(sheet).toBeVisible();
  // the flag tile sits in the heading; the dialog is still named by the text alone
  await expect(sheet.getByRole("heading", { name: "Nima noto‘g‘ri?" }).locator("svg")).toHaveCount(1);
  // ONE closing affordance on a phone: no ✕ in the sheet
  // (the ✕ has a tooltip; the backdrop, also "Yopish", has none)
  await expect(sheet.getByTitle("Yopish", { exact: true })).toBeHidden();
  // focus is in the sheet, on the panel itself: no button is focused and nothing shows the focus ring
  const f = await focusInfo(page);
  expect(f.inDialog).toBe(true);
  expect(f.tag).not.toBe("BUTTON");
  expect(f.ring).toBe(false);
  // keyboard: Tab reaches the first reason tile
  await page.keyboard.press("Tab");
  await expect(sheet.getByRole("button", { name: "Noto‘g‘ri" })).toBeFocused();
  await page.keyboard.press("Tab");
  const unclear = sheet.getByRole("button", { name: "Tushunarsiz" });
  await expect(unclear).toBeFocused();
  // picking it re-renders the sheet's parent (new title node, new footer): focus must stay on the tile (QA-phaseA #2)
  await page.keyboard.press("Space");
  await expect(unclear).toHaveAttribute("aria-pressed", "true");
  await page.waitForTimeout(600);
  await expect(unclear).toBeFocused();
  // Esc closes and gives focus back to "Xabar"
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await expect(btn).toBeFocused();
});

test("Report sheet on a tablet/desktop (centred dialog, no handle): the ✕ is there and closes it", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await guest(page);
  const btn = await lessonWithReport(page);
  await btn.click();
  const sheet = page.getByRole("dialog", { name: "Nima noto‘g‘ri?" });
  await expect(sheet).toBeVisible();
  const close = sheet.getByTitle("Yopish", { exact: true });
  await expect(close).toBeVisible();
  await close.click();
  await expect(sheet).toHaveCount(0);
});

test("a sheet opened without a tap (Darslar subject sheet deep link) shows no focus ring on its first control", async ({ page }) => {
  await guest(page, 5);
  await page.goto("/fan/matematika?subjects=1");
  const sheet = page.getByRole("dialog");
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole("link", { name: "Fizika" })).toBeVisible();
  const f = await focusInfo(page);
  expect(f.inDialog).toBe(true);
  expect(f.tag).not.toBe("BUTTON");
  expect(f.ring).toBe(false);
  await page.keyboard.press("Tab");
  expect((await focusInfo(page)).tag).toMatch(/BUTTON|A/);
});

test("every screen: exactly one <h1>, and no <main> inside a <main>", async ({ page }) => {
  test.setTimeout(240_000);
  await guest(page);
  const routes = ["/home", "/fan/matematika", "/tutors", "/tutors/ask", "/profile", "/settings", "/rewards", "/review", "/parent", "/roadmap", "/tower/kasrlar?course=matematika", "/practice/frac-add-unlike", "/lesson/frac-add-unlike", "/qulaylik", "/maxfiylik"];
  for (const r of routes) {
    await page.goto(r);
    // client screens render after their data: wait until the page has settled on its h1
    await expect.poll(async () => page.locator("h1").count(), { message: `${r}: one h1`, timeout: 60_000 }).toBe(1);
    expect(await page.locator("main main").count(), `${r}: nested main`).toBe(0);
    expect(await page.locator("main").count(), `${r}: one main`).toBe(1);
  }
});

test("app feel: text isn't selectable, fields are; the page transition never scrolls sideways", async ({ page }) => {
  await guest(page);
  await page.goto("/settings");
  expect(await page.evaluate(() => getComputedStyle(document.body).userSelect)).toBe("none");
  await page.goto("/tutors/ask");
  const field = page.locator("input, textarea").first();
  await expect(field).toBeVisible();
  expect(await field.evaluate((el) => getComputedStyle(el).userSelect)).not.toBe("none");
  // tab to tab: during the 16 px slide-in nothing is wider than the screen
  await page.goto("/home");
  for (const tab of ["Darslar", "Ustoz", "Profil", "Dunyo"]) {
    await page.getByTestId("tabbar").getByRole("link", { name: tab, exact: true }).click();
    const widest = await page.evaluate(
      () =>
        new Promise<number>((done) => {
          let max = 0;
          const t0 = performance.now();
          const tick = () => {
            max = Math.max(max, document.documentElement.scrollWidth, document.scrollingElement?.scrollLeft ?? 0);
            if (performance.now() - t0 < 400) requestAnimationFrame(tick);
            else done(max);
          };
          tick();
        }),
    );
    expect(widest, tab).toBeLessThanOrEqual(page.viewportSize()!.width);
  }
});

test("Ustoz and Profil have different tab icons; the sidebar logo is a 44 px target", async ({ page }) => {
  await guest(page);
  await page.goto("/home");
  const bar = page.getByTestId("tabbar");
  const svg = (name: string) => bar.getByRole("link", { name, exact: true }).locator("svg").innerHTML();
  expect(await svg("Ustoz")).not.toBe(await svg("Profil"));
  await page.setViewportSize({ width: 1280, height: 800 });
  const logo = page.locator("aside").getByRole("link").first();
  expect((await logo.boundingBox())!.height).toBeGreaterThanOrEqual(44);
});

test("a finished badge looks finished (✓, 'Olingan', green bar); one in progress shows n/goal", async ({ page }) => {
  await guest(page);
  // 20 right answers in a row → Aniq nishon
  for (let i = 0; i < 20; i++) {
    const r = await page.request.post("/api/answer", { data: { skillId: "frac-add-unlike", expect: { kind: "number", answer: "2" }, given: "2", source: "practice", attemptId: `e2e-sharp-${Date.now()}-${i}` } });
    expect(r.ok()).toBeTruthy();
  }
  await page.goto("/profile");
  const sharp = page.getByRole("listitem", { name: /Aniq nishon/ });
  await expect(sharp).toHaveAttribute("data-done", "1", { timeout: 30_000 });
  await expect(sharp.getByText("Olingan")).toBeVisible();
  const scholar = page.getByRole("listitem", { name: /Bilimdon/ });
  await expect(scholar).not.toHaveAttribute("data-done", "1");
  await expect(scholar.getByText(/^\d+\/10$/)).toBeVisible();
});
