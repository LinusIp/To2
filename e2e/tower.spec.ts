// Unit path (design v4 Path, /tower/<slug>): lesson blocks climbing a meadow bottom → top, states in colour + icon +
// words (aria-label), exactly one current lesson, a chest, the castle last, the tab bar, the voice bus, calm mode,
// no sideways scroll, axe (WCAG 2.1 AA). TTS stubbed (0 credits).
// SHOT_DIR=docs/screenshots/v4/ui → also writes phone screenshots.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const SHOTS = process.env.SHOT_DIR;
// the demo learner: fraction basics done, "Maxrajlari har xil kasrlarni qo'shish" weak (→ the current lesson)
const M = { "frac-intro": 0.9, "frac-equivalent": 0.88, "frac-add-unlike": 0.4, lcm: 0.9, gcd: 0.9, primes: 0.9, "nat-div": 0.9, "nat-mul": 0.9 };

async function guest(page: Page, opts: { calm?: boolean } = {}) {
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  if (opts.calm) await page.addInitScript(() => localStorage.setItem("to2-a11y", JSON.stringify({ calm: true })));
  const r = await page.request.post("/api/user", { data: { nickname: "Tower", grade: 6, characterId: "lola" } });
  expect(r.ok()).toBeTruthy();
  await page.route("**/api/user", async (route) => {
    const res = await route.fetch();
    const j = await res.json();
    await route.fulfill({ response: res, json: { ...j, mastery: { ...(j.mastery ?? {}), ...M } } });
  });
}

const stops = (page: Page) => page.locator('[data-testid^="stop-"]');
const nodeOf = (page: Page, sel: string) => page.locator(`${sel} > :is(a, button, span)`);

test.describe("unit path", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("Kasrlar: blocks bottom → top, states, one current lesson, chest, castle, tab bar, axe", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await guest(page);
    await page.goto("/tower/kasrlar");
    await expect(page.getByRole("heading", { name: "Kasrlar" })).toBeVisible();
    await expect(page.locator('[data-state="now"]')).toHaveCount(1); // the learner's path has loaded
    const n = await stops(page).count();
    expect(n).toBeGreaterThan(3);

    // every lesson block: "<i>-dars, <state>: <title>", ≥ 44 px, the first lowest
    const labels = await stops(page).evaluateAll((els) => els.map((e) => e.firstElementChild!.getAttribute("aria-label")!));
    labels.forEach((l, i) => expect(l).toMatch(new RegExp(`^${i + 1}-dars, (bajarilgan|hozirgi dars|keyingi|yopiq): .+`)));
    const boxes = await stops(page).evaluateAll((els) => els.map((e) => e.firstElementChild!.getBoundingClientRect()).map((r) => ({ w: r.width, h: r.height, y: r.top })));
    for (const b of boxes) expect(Math.min(b.w, b.h)).toBeGreaterThanOrEqual(44);
    expect(boxes[0].y).toBeGreaterThan(boxes[n - 1].y);

    // exactly one current lesson (the weak skill), marked aria-current="step", a link into the lesson
    const now = page.locator('[data-state="now"]');
    await expect(now).toHaveCount(1);
    await expect(nodeOf(page, '[data-state="now"]')).toHaveAttribute("aria-current", "step");
    await expect(nodeOf(page, '[data-state="now"]')).toHaveAttribute("aria-label", /hozirgi dars: Maxrajlari har xil kasrlarni qo'shish/);
    await expect(nodeOf(page, '[data-state="done"]').first()).toHaveAttribute("aria-label", /bajarilgan/);
    // a reward chest between lessons, the castle (unit test) at the top
    await expect(page.getByRole("button", { name: /Sovg‘a sandig‘i/ }).first()).toBeAttached();
    await expect(page.getByRole("img", { name: /Bo‘lim oxiridagi qal’a/ }).or(page.getByRole("link", { name: /Bo‘lim oxiridagi qal’a/ }))).toBeAttached();
    // the unit bar: progress "done/total"; the tab bar stays (Darslar)
    await expect(page.getByRole("progressbar", { name: "Kasrlar: bajarilgan darslar" })).toBeVisible();
    await expect(page.getByTestId("tabbar").getByRole("link", { name: "Darslar", exact: true })).toHaveAttribute("aria-current", "page");
    // the page opened on the current lesson
    await expect(nodeOf(page, '[data-state="now"]')).toBeInViewport();

    if (SHOTS) await page.screenshot({ path: `${SHOTS}/Path-390.png` });

    const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    const bad = res.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    if (bad.length) console.log(JSON.stringify(bad.map((v) => ({ id: v.id, nodes: v.nodes.slice(0, 3).map((x) => x.target.join(" ")) }))));
    expect(bad).toEqual([]);

    // a locked block says what to finish first (no navigation)
    const locked = nodeOf(page, '[data-state="locked"]').first();
    if (await locked.count()) {
      await locked.click();
      await expect(page.getByText(/^Avval «.+» darsini tugating$|Hamma darslarni tugatsangiz/)).toBeVisible();
      await expect(page).toHaveURL(/\/tower\/kasrlar$/);
    }

    // inclusive voice bus: next / prev move along the path, open starts the lesson
    await nodeOf(page, '[data-state="now"]').focus();
    const curN = Number((await now.getAttribute("data-testid"))!.split("-")[1]);
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("a11y:command", { detail: { command: "next" }, cancelable: true })));
    await expect(nodeOf(page, `[data-testid="stop-${curN + 1}"]`)).toBeFocused();
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("a11y:command", { detail: { command: "prev" }, cancelable: true })));
    await expect(nodeOf(page, `[data-testid="stop-${curN}"]`)).toBeFocused();
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("a11y:command", { detail: { command: "open" }, cancelable: true })));
    await expect(page).toHaveURL(/\/lesson\/frac-add-unlike$/);
    expect(errors).toEqual([]);
  });

  test("calm mode: nothing floats or pops", async ({ page }) => {
    await guest(page, { calm: true });
    await page.goto("/tower/kasrlar");
    await expect(page.locator('[data-state="now"]')).toHaveCount(1);
    await expect(page.locator("html")).toHaveAttribute("data-calm", /.*/);
    const anims = await page.evaluate(() => [...document.querySelectorAll(".v4s-float, .pop-in")].map((e) => getComputedStyle(e).animationName));
    expect(anims.length).toBeGreaterThan(0);
    for (const a of anims) expect(a).toBe("none");
  });

  for (const width of [360, 390]) {
    test(`fits at ${width} px: no sideways scroll, the header stays at the top`, async ({ page }) => {
      await guest(page);
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/tower/kasrlar");
      await expect(page.locator('[data-state="now"]')).toHaveCount(1);
      const r = await page.evaluate(async () => {
        window.scrollBy(200, 0);
        await new Promise((res) => setTimeout(res, 50));
        return {
          scrollX: window.scrollX,
          bw: document.body.scrollWidth,
          cw: document.documentElement.clientWidth,
          pins: [...document.querySelectorAll('[data-testid^="stop-"]')].map((e) => e.getBoundingClientRect()).map((b) => [b.left, b.right]),
        };
      });
      expect(r.scrollX).toBe(0);
      expect(r.bw).toBeLessThanOrEqual(r.cw);
      for (const [l, rt] of r.pins) {
        expect(l).toBeGreaterThanOrEqual(0);
        expect(rt).toBeLessThanOrEqual(width);
      }
      await expect(page.getByRole("button", { name: "Orqaga" })).toBeInViewport();
      await expect(page.getByRole("heading", { name: "Kasrlar" })).toBeInViewport();
      await expect(nodeOf(page, '[data-state="now"]')).toBeInViewport();
      if (SHOTS && width === 360) await page.screenshot({ path: `${SHOTS}/Path-360.png` });
    });
  }

  test("desktop: the path sits in a centred column; other courses and unknown slugs", async ({ page }) => {
    await guest(page);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/tower/kasrlar");
    await expect(page.locator('[data-state="now"]')).toHaveCount(1);
    const box = await page.locator("ol").first().evaluate((e) => e.parentElement!.getBoundingClientRect().width);
    expect(box).toBeLessThanOrEqual(400);
    await page.goto("/tower/harakat?course=fizika");
    await expect(page.getByRole("heading", { name: "Harakat" })).toBeVisible();
    await page.goto("/tower/yoq-bunday");
    await expect(page.getByText("Bu mavzu topilmadi")).toBeVisible();
  });
});
