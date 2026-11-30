// Topic tower (Buddy UI v2, mockup docs/mockups/v2/4-mavzu-minorasi.png): stops on the painted road, states with
// colour + icon + word, one green button, voice bus, calm mode, axe (WCAG 2.1 AA). TTS stubbed (0 credits).
// SHOT_DIR=docs/screenshots/v2/tower → also writes the phone screenshots.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const SHOTS = process.env.SHOT_DIR;
// the demo learner: fraction basics done, "Maxrajlari har xil kasrlarni qo'shish" weak (→ Hozir)
const M = { "frac-intro": 0.9, "frac-equivalent": 0.88, "frac-add-unlike": 0.4, lcm: 0.9, gcd: 0.9, primes: 0.9, "nat-div": 0.9, "nat-mul": 0.9 };

async function guest(page: Page, opts: { calm?: boolean; character?: string } = {}) {
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  if (opts.calm) await page.addInitScript(() => localStorage.setItem("to2-a11y", JSON.stringify({ calm: true })));
  const r = await page.request.post("/api/user", { data: { nickname: "Tower", grade: 6, characterId: opts.character ?? "lola" } });
  expect(r.ok()).toBeTruthy();
  await page.route("**/api/user", async (route) => {
    const res = await route.fetch();
    const j = await res.json();
    await route.fulfill({ response: res, json: { ...j, mastery: { ...(j.mastery ?? {}), ...M } } });
  });
}

const stops = (page: Page) => page.locator('[data-testid^="stop-"]');

test.describe("topic tower", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("Kasrlar tower: stops on the road, states, one green button, axe", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await guest(page);
    await page.goto("/tower/kasrlar");
    await expect(page.getByRole("heading", { name: "Kasrlar minorasi" })).toBeVisible();
    await expect(page.getByText(/\d+ \/ \d+ bosqich · Matematika/)).toBeVisible();
    const n = await stops(page).count();
    expect(n).toBeGreaterThan(3);

    // bottom → top in DOM order; the last stop is the castle; every stop is a ≥ 44 px button with "n. title — state"
    const labels = await stops(page).evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")!));
    labels.forEach((l, i) => expect(l).toMatch(new RegExp(`^${i + 1}\\. .+ — (O'zlashtirildi|Hozir|Keyingi|Yopiq)$`)));
    expect(labels[n - 1]).toMatch(/Qal'a — sinov — Yopiq/);
    const boxes = await stops(page).evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => ({ w: r.width, h: r.height, y: r.top })));
    for (const b of boxes) expect(Math.min(b.w, b.h)).toBeGreaterThanOrEqual(44);
    expect(boxes[0].y).toBeGreaterThan(boxes[n - 1].y); // first stop lowest, castle highest

    // exactly one Hozir, it pulses, the tutor chip sits beside it
    const current = page.locator('[data-state="current"]');
    await expect(current).toHaveCount(1);
    await expect(current).toHaveAttribute("aria-label", /Maxrajlari har xil kasrlarni qo'shish — Hozir/);
    const anim = await current.locator(".pulse-current").evaluate((e) => getComputedStyle(e).animationName);
    expect(anim).not.toBe("none");
    await expect(page.locator('[data-state="mastered"]').first()).toHaveAttribute("aria-label", /O'zlashtirildi/);

    // the trophy chip shows the same finished-stops share as "x / n bosqich"
    const sub = (await page.getByText(/\d+ \/ \d+ bosqich/).textContent())!.match(/(\d+) \/ (\d+)/)!;
    await expect(page.getByRole("img", { name: `Mavzu ${Math.round((+sub[1] / +sub[2]) * 100)}% o'zlashtirildi` })).toBeVisible();

    // bottom card: the current lesson (mockup copy: no "Hozir · " prefix) + ONE green button
    await expect(page.getByText(/^Lola bilan · 6 daqiqa · \+40 XP$/)).toBeVisible();
    await expect(page.locator(".v2-main")).toHaveCount(1);

    // mockup labelling: the next two stops after "Hozir" carry a label; stops further up are quiet circles (no label)
    const looks = await stops(page).evaluateAll((els) => els.map((e) => e.getAttribute("data-look")));
    const ci = looks.indexOf("current");
    expect(looks.slice(ci + 1, ci + 3).every((l) => l === "next" || l === "lock")).toBe(true);
    expect(looks.slice(ci + 3, -1).every((l) => l === "quiet" || l === "lock" || l === "mastered")).toBe(true);
    expect(looks.at(-1)).toBe("lock"); // the castle (locked) is labelled "Qal'a — sinov · Yopiq"
    await expect(page.locator('[data-look="quiet"] [aria-hidden].pointer-events-none')).toHaveCount(0);

    if (SHOTS) await page.screenshot({ path: `${SHOTS}/tower-390.png` });

    const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    const bad = res.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    if (bad.length) console.log(JSON.stringify(bad.map((v) => ({ id: v.id, nodes: v.nodes.slice(0, 3).map((x) => x.target.join(" ")) }))));
    expect(bad).toEqual([]);

    // a locked stop: no green button, the card names what to finish first
    // (force: the art floats, so Playwright never sees the stop as "stable")
    await page.locator('[data-state="locked"]').first().click({ force: true });
    await expect(page.locator(".v2-main")).toHaveCount(0);
    await expect(page.getByText(/^Avval «.+» darsini tugating$|Hamma darslarni tugatsangiz/)).toBeVisible();

    // inclusive voice bus: next / prev move along the road, open starts the lesson
    await page.locator('[data-state="current"]').focus();
    const curN = Number((await page.locator('[data-state="current"]').getAttribute("data-testid"))!.split("-")[1]);
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("a11y:command", { detail: { command: "next" }, cancelable: true })));
    await expect(page.getByTestId(`stop-${curN + 1}`)).toBeFocused();
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("a11y:command", { detail: { command: "prev" }, cancelable: true })));
    await expect(page.getByTestId(`stop-${curN}`)).toBeFocused();
    await page.getByTestId("tower-start").click();
    await expect(page).toHaveURL(/\/lesson\/frac-add-unlike$/);
    expect(errors).toEqual([]);
  });

  test("calm mode: nothing floats or pulses", async ({ page }) => {
    await guest(page, { calm: true });
    await page.goto("/tower/kasrlar");
    await expect(page.locator('[data-state="current"]')).toHaveCount(1);
    await expect(page.locator("html")).toHaveAttribute("data-calm", /.*/);
    const anims = await page.evaluate(() => [...document.querySelectorAll(".float-img, .pulse-current")].map((e) => getComputedStyle(e).animationName));
    expect(anims.length).toBeGreaterThan(1);
    for (const a of anims) expect(a).toBe("none");
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/tower-390-calm.png` });
  });

  for (const width of [360, 430]) {
    test(`fits at ${width} px: every stop inside the art, no horizontal scroll`, async ({ page }) => {
      await guest(page);
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/tower/kasrlar");
      await expect(page.locator('[data-state="current"]')).toHaveCount(1);
      // what a learner would notice: the page can't scroll sideways and the content is not wider than the screen
      // (documentElement.scrollWidth is NOT used: AppShell's fixed toast layer inflates it by a few px on any page)
      const r = await page.evaluate(async () => {
        window.scrollBy(200, 0); // sideways only (scrollTo would also reset the vertical scroll)
        await new Promise((res) => setTimeout(res, 50));
        return {
          scrollX: window.scrollX,
          bw: document.body.scrollWidth,
          cw: document.documentElement.clientWidth,
          pins: [...document.querySelectorAll('[data-testid^="stop-"]')].map((e) => e.getBoundingClientRect()).map((b) => [b.left, b.right]),
        };
      });
      expect(r.scrollX).toBe(0);
      // the current stop is on screen and above the sticky bottom card
      const cur = await page.locator('[data-state="current"]').boundingBox();
      const card = await page.locator("[data-tower-card]").boundingBox();
      expect(cur!.y).toBeGreaterThanOrEqual(0);
      expect(cur!.y + cur!.height).toBeLessThanOrEqual(card!.y + 8);
      // baseline 4: after the auto-scroll the header (back · title · trophy) is still on screen, at the very top
      const head = await page.locator("[data-tower-header]").boundingBox();
      expect(Math.abs(head!.y)).toBeLessThanOrEqual(1);
      await expect(page.getByRole("button", { name: "Mavzularga qaytish" })).toBeInViewport();
      await expect(page.getByRole("heading", { name: "Kasrlar minorasi" })).toBeInViewport();
      expect(r.bw).toBeLessThanOrEqual(r.cw);
      for (const [l, rt] of r.pins) {
        expect(l).toBeGreaterThanOrEqual(0);
        expect(rt).toBeLessThanOrEqual(width);
      }
      if (SHOTS && width === 360) await page.screenshot({ path: `${SHOTS}/tower-360.png` });
    });
  }

  test("desktop: the tower sits in a centred column; other courses and unknown slugs", async ({ page }) => {
    await guest(page);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/tower/kasrlar");
    await expect(page.locator('[data-state="current"]')).toHaveCount(1);
    const box = await page.locator("section").first().boundingBox();
    expect(box!.width).toBeLessThanOrEqual(480);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/tower-desktop.png` });
    await page.goto("/tower/harakat?course=fizika");
    await expect(page.getByRole("heading", { name: "Harakat minorasi" })).toBeVisible();
    await expect(page.getByText(/bosqich · Fizika/)).toBeVisible();
    await page.goto("/tower/yoq-bunday");
    await expect(page.getByText("Bu mavzu topilmadi")).toBeVisible();
  });
});
