// Unit path (design v5 island, /tower/<slug>): lesson stops climbing the road of the modular island (top + tile × n +
// bottom) bottom → top, states in colour + icon + words (aria-label), exactly one current lesson with its callout, the
// next locked stop vs later ones, a two-line lock toast, a chest, the unit-test tile at the temple, the tab bar, the
// voice bus, calm / reduced motion, no sideways scroll, the tablet height (no void, sidebar on screen), axe (WCAG 2.1
// AA). TTS + STT stubbed (0 credits).
// SHOT_DIR=docs/screenshots/v4/ui → also writes phone screenshots.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const SHOTS = process.env.SHOT_DIR;
// the demo learner: fraction basics done, "Maxrajlari har xil kasrlarni qo'shish" weak (→ the current lesson)
const M = { "frac-intro": 0.9, "frac-equivalent": 0.88, "frac-add-unlike": 0.4, lcm: 0.9, gcd: 0.9, primes: 0.9, "nat-div": 0.9, "nat-mul": 0.9 };

async function guest(page: Page, opts: { calm?: boolean; mastery?: Record<string, number>; grade?: number } = {}) {
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  await page.route("**/api/stt**", (r) => r.fulfill({ status: 204 }));
  const m = opts.mastery ?? M;
  if (opts.calm) await page.addInitScript(() => localStorage.setItem("to2-a11y", JSON.stringify({ calm: true })));
  const r = await page.request.post("/api/user", { data: { nickname: "Tower", grade: opts.grade ?? 6, characterId: "lola" } });
  expect(r.ok()).toBeTruthy();
  await page.route("**/api/user", async (route) => {
    const res = await route.fetch();
    const j = await res.json();
    await route.fulfill({ response: res, json: { ...j, mastery: { ...(j.mastery ?? {}), ...m } } });
  });
}

const stops = (page: Page) => page.locator('[data-testid^="stop-"]');
const unitTest = (page: Page) => page.getByTestId("unit-test").locator(":is(a, button)");
const NAT3 = { "nat-place-value": 0.9, "nat-add-sub": 0.9, "nat-mul": 0.9 };
const nodeOf = (page: Page, sel: string) => page.locator(`${sel} > :is(a, button, span)`);

test.describe("unit path", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("Kasrlar: stops bottom → top, states, one current lesson, chest, unit test, tab bar, axe", async ({ page }) => {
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
    // locked stops say what to finish first; only the first locked one is the orange "next locked" stop
    for (const l of labels.filter((x) => /yopiq/.test(x))) expect(l).toMatch(/\. Avval /);
    expect(await page.locator('[data-testid^="stop-"][data-state="locked"]').count()).toBeLessThanOrEqual(1);
    const boxes = await stops(page).evaluateAll((els) => els.map((e) => e.firstElementChild!.getBoundingClientRect()).map((r) => ({ w: r.width, h: r.height, y: r.top })));
    for (const b of boxes) expect(Math.min(b.w, b.h)).toBeGreaterThanOrEqual(44);
    expect(boxes[0].y).toBeGreaterThan(boxes[n - 1].y);

    // exactly one current lesson (the weak skill), marked aria-current="step", a link into the lesson
    const now = page.locator('[data-state="now"]');
    await expect(now).toHaveCount(1);
    await expect(nodeOf(page, '[data-state="now"]')).toHaveAttribute("aria-current", "step");
    await expect(nodeOf(page, '[data-state="now"]')).toHaveAttribute("aria-label", /hozirgi dars: Maxrajlari har xil kasrlarni qo'shish/);
    await expect(nodeOf(page, '[data-state="done"]').first()).toHaveAttribute("aria-label", /bajarilgan/);
    // a reward chest between lessons, the unit-test tile (locked) at the temple, above every stop
    await expect(page.getByRole("button", { name: /Sovg‘a sandig‘i/ }).first()).toBeAttached();
    await expect(unitTest(page)).toHaveAttribute("aria-label", /Bo‘lim oxiridagi qal’a.*yopiq/);
    expect((await unitTest(page).boundingBox())!.y).toBeLessThan(boxes[n - 1].y);
    // the callout beside the current stop: eyebrow, XP, the full title, covering no stop
    const callout = page.getByTestId("callout");
    await expect(callout).toContainText("Hozirgi dars");
    await expect(callout).toContainText("+40 XP");
    await expect(callout).toContainText("Maxrajlari har xil kasrlarni qo'shish");
    const cb = (await callout.boundingBox())!;
    const all = await page.locator('[data-testid^="stop-"] > *, [data-testid="unit-test"] > *').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
    for (const r of all) expect(r.right <= cb.x || r.x >= cb.x + cb.width || r.bottom <= cb.y || r.y >= cb.y + cb.height).toBe(true);
    // the streak chip in the header
    await expect(page.locator("header").getByRole("link", { name: /^Seriya: \d+ kun$/ })).toBeVisible();
    // the modular island: top + tile × n + bottom (n = ceil(lessons/2) − 2), tile i = variant (unit index + i) % 4
    // (Kasrlar is the 3rd maths unit → tile-2, tile-3, tile, …)
    const pieces = await page.locator('img[src^="/ui/island/"]').evaluateAll((els) => els.map((e) => e.getAttribute("src")));
    const variants = ["tile.webp", "tile-1.webp", "tile-2.webp", "tile-3.webp"].map((f) => `/ui/island/${f}`);
    expect(pieces).toEqual(["/ui/island/top.webp", ...Array.from({ length: Math.max(0, Math.ceil(n / 2) - 2) }, (_, i) => variants[(2 + i) % 4]), "/ui/island/bottom.webp"]);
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
      await expect(page.getByRole("status").filter({ hasText: /^Avval (\d+-darsni|«.+» darsini) tugating/ })).toBeVisible();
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
    const anims = await page.evaluate(() => [...document.querySelectorAll(".v4s-float, .pop-in, .v4-island-ring")].map((e) => getComputedStyle(e).animationName));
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

  test("Natural sonlar, 3 done: the island stops, next locked vs later, two-line lock toast, unit test locked", async ({ page }) => {
    await guest(page, { mastery: NAT3, grade: 5 }); // grade 5: Natural sonlar is this year's unit (not open review)
    await page.goto("/tower/natural-sonlar");
    await expect(page.locator('[data-state="now"]')).toHaveCount(1);
    await expect(stops(page)).toHaveCount(6);
    await expect(page.locator('[data-state="done"]')).toHaveCount(3);
    await expect(page.getByTestId("stop-4")).toHaveAttribute("data-state", "now");
    // exactly one "next locked" stop (orange 🔒); it names the lesson to finish first by its number on this path
    const locked = page.locator('[data-testid^="stop-"][data-state="locked"]');
    await expect(locked).toHaveCount(1);
    const label = (await locked.locator(":is(a, button)").getAttribute("aria-label"))!;
    const [, k, title, b] = label.match(/^(\d)-dars, yopiq: (.+)\. Avval (\d)-darsni tugating$/)!;
    expect(Number(b)).toBeLessThan(Number(k));
    expect(title.length).toBeGreaterThan(3);
    const blocker = (await nodeOf(page, `[data-testid="stop-${b}"]`).getAttribute("aria-label"))!.split(": ")[1];
    await expect(page.getByRole("progressbar", { name: "Natural sonlar: bajarilgan darslar" })).toHaveAttribute("aria-valuenow", "3");
    // the modular island: top + 1 tile + bottom for 6 lessons; the page opens on the current stop
    await expect(page.locator('img[src^="/ui/island/tile"]')).toHaveCount(1);
    await expect(page.locator('img[src$="/ui/island.webp"], img[src$="/ui/meadow-island.webp"]')).toHaveCount(0);
    await expect(nodeOf(page, '[data-state="now"]')).toBeInViewport();
    // a tap on the locked stop: "Avval N-darsni tugating" with the blocking lesson under it, no navigation
    await locked.locator(":is(a, button)").click();
    const t = page.getByRole("status").filter({ hasText: `Avval ${b}-darsni tugating` });
    await expect(t).toBeVisible();
    await expect(t).toContainText(`${b}. ${blocker}`);
    await expect(page).toHaveURL(/\/tower\/natural-sonlar$/);
    // the locked unit test explains itself too
    await unitTest(page).click();
    await expect(page.getByRole("status").filter({ hasText: "Hamma darslarni tugatsangiz, qal'a ochiladi" })).toBeVisible();
  });

  test("Natural sonlar, all done: the unit test is open with its callout", async ({ page }) => {
    const all = { ...NAT3, "nat-div": 0.9, "nat-order-ops": 0.9, "nat-powers": 0.9 };
    await guest(page, { mastery: all });
    await page.goto("/tower/natural-sonlar");
    await expect(page.locator('[data-state="done"]')).toHaveCount(6);
    await expect(page.getByTestId("unit-test")).toHaveAttribute("data-state", "open");
    await expect(unitTest(page)).toHaveAttribute("href", /\/practice\/.+final=1/);
    await expect(page.getByTestId("callout")).toContainText("Yakuniy sinov · butun mavzu");
    await expect(page.getByTestId("callout")).toHaveAttribute("data-side", "above");
    await expect(unitTest(page)).toBeInViewport();
  });

  test("reduced motion: the current stop's ring does not pulse", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await guest(page);
    await page.goto("/tower/kasrlar");
    await expect(page.locator('[data-state="now"]')).toHaveCount(1);
    expect(await page.locator(".v4-island-ring").first().evaluate((e) => getComputedStyle(e).animationName)).toBe("none");
  });

  test("tablet 820×1180: the declared height holds the whole path (no white void), the sidebar stays on screen", async ({ page }) => {
    await guest(page);
    await page.setViewportSize({ width: 820, height: 1180 });
    for (const slug of ["kasrlar", "natural-sonlar"]) {
      await page.goto(`/tower/${slug}`);
      await expect(page.locator('[data-state="now"]')).toHaveCount(1);
      const r = await page.evaluate(() => ({
        doc: document.documentElement.scrollHeight,
        wrap: document.querySelector('[data-testid="unit-path"]')!.getBoundingClientRect().height,
        nav: document.querySelector("aside nav")!.getBoundingClientRect().toJSON(),
      }));
      expect(r.doc).toBeLessThanOrEqual(Math.ceil(r.wrap) + 1);
      expect(r.nav.top).toBeGreaterThanOrEqual(0);
      expect(r.nav.bottom).toBeLessThanOrEqual(1180);
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      const n = await page.evaluate(() => document.querySelector("aside nav")!.getBoundingClientRect().toJSON());
      expect(n.top).toBeGreaterThanOrEqual(0);
    }
  });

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
