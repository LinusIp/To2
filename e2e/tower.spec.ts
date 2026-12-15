// Topic page (/tower/<slug>, Buddy v5): what a Darslar topic card opens since the topic grid replaced the island path
// (owner, 9 Dec). One row per lesson, state in colour + icon + words (aria-label), exactly one current lesson
// (aria-current="step") and the one black pill to it, lock reasons in a two-line toast, a locked topic names the topic
// to finish first, the unit test, review, the tab bar, the voice bus, no sideways scroll, tablet / desktop, axe
// (WCAG 2.1 AA). TTS + STT stubbed (0 credits).
// SHOT_DIR=… → also writes phone screenshots.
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
const nodeOf = (page: Page, sel: string) => page.locator(`${sel} > :is(a, button)`);
const rgb = (hex: string) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;

test.describe("topic page", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("Kasrlar: lesson rows top → bottom, states, one current lesson + the black pill, unit test, review, tab bar, axe", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await guest(page);
    await page.goto("/tower/kasrlar");
    await expect(page.getByRole("heading", { level: 1, name: "Kasrlar" })).toBeVisible();
    await expect(page.locator('[data-state="now"]')).toHaveCount(1); // the learner's path has loaded
    const n = await stops(page).count();
    expect(n).toBeGreaterThan(3);

    // every lesson row: "<i>-dars, <state>: <title>", ≥ 44 px, in order top → bottom
    const labels = await stops(page).evaluateAll((els) => els.map((e) => e.firstElementChild!.getAttribute("aria-label")!));
    labels.forEach((l, i) => expect(l).toMatch(new RegExp(`^${i + 1}-dars, (bajarilgan|hozirgi dars|ochiq|yopiq): .+`)));
    for (const l of labels.filter((x) => /yopiq/.test(x))) expect(l).toMatch(/\. Avval /);
    const boxes = await stops(page).evaluateAll((els) => els.map((e) => e.firstElementChild!.getBoundingClientRect()).map((r) => ({ w: r.width, h: r.height, y: r.top })));
    for (const b of boxes) expect(Math.min(b.w, b.h)).toBeGreaterThanOrEqual(44);
    for (let i = 1; i < n; i++) expect(boxes[i].y).toBeGreaterThan(boxes[i - 1].y);

    // exactly one current lesson (the weak skill), aria-current="step", a link into the lesson, cyan
    const now = nodeOf(page, '[data-state="now"]');
    await expect(now).toHaveAttribute("aria-current", "step");
    await expect(now).toHaveAttribute("aria-label", /hozirgi dars: Maxrajlari har xil kasrlarni qo‘shish/);
    await expect(now).toHaveAttribute("href", "/lesson/frac-add-unlike");
    await expect(now).toHaveCSS("background-color", rgb("#4DD0E1"));
    await expect(nodeOf(page, '[data-state="done"]').first()).toHaveAttribute("aria-label", /bajarilgan/);
    await expect(nodeOf(page, '[data-state="done"]').first()).toHaveCSS("background-color", rgb("#E1F5EC"));
    // the one black pill continues the current lesson; nothing else on the page is a black pill
    const pill = page.locator(".h5-cta .v5-btn");
    await expect(pill).toHaveAttribute("href", "/lesson/frac-add-unlike");
    await expect(page.locator(".v5-btn")).toHaveCount(1);
    // the sand progress card: done/total, and the unit test (locked) + review below the lessons
    await expect(page.getByRole("progressbar", { name: "Kasrlar: bajarilgan darslar" })).toBeVisible();
    await expect(unitTest(page)).toHaveAttribute("aria-label", /Bo‘lim testi, yopiq/);
    await expect(page.getByTestId("topic-review")).toHaveAttribute("href", "/review");
    // the tab bar stays (Darslar)
    await expect(page.getByTestId("tabbar").getByRole("link", { name: "Darslar", exact: true })).toHaveAttribute("aria-current", "page");
    // no island path left
    await expect(page.locator('img[src^="/ui/island/"], [data-testid="unit-path"], [data-testid="callout"]')).toHaveCount(0);

    if (SHOTS) await page.screenshot({ path: `${SHOTS}/Topic-390.png` });

    const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    const bad = res.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    if (bad.length) console.log(JSON.stringify(bad.map((v) => ({ id: v.id, nodes: v.nodes.slice(0, 3).map((x) => x.target.join(" ")) }))));
    expect(bad).toEqual([]);

    // a locked lesson says what to finish first (no navigation)
    const locked = nodeOf(page, '[data-state="locked"]').first();
    if (await locked.count()) {
      await locked.click();
      await expect(page.getByRole("status").filter({ hasText: /^Avval (\d+-darsni|«.+» darsini) tugating/ })).toBeVisible();
      await expect(page).toHaveURL(/\/tower\/kasrlar$/);
    }

    // inclusive voice bus: next / prev move along the lessons, open starts the lesson
    await now.focus();
    const curN = Number((await page.locator('[data-state="now"]').getAttribute("data-testid"))!.split("-")[1]);
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("a11y:command", { detail: { command: "next" }, cancelable: true })));
    await expect(nodeOf(page, `[data-testid="stop-${curN + 1}"]`)).toBeFocused();
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("a11y:command", { detail: { command: "prev" }, cancelable: true })));
    await expect(nodeOf(page, `[data-testid="stop-${curN}"]`)).toBeFocused();
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("a11y:command", { detail: { command: "open" }, cancelable: true })));
    await expect(page).toHaveURL(/\/lesson\/frac-add-unlike$/);
    expect(errors).toEqual([]);
  });

  test("calm mode: the progress track does not animate", async ({ page }) => {
    await guest(page, { calm: true });
    await page.goto("/tower/kasrlar");
    await expect(page.locator('[data-state="now"]')).toHaveCount(1);
    await expect(page.locator("html")).toHaveAttribute("data-calm", /.*/);
    // calm mode turns transitions off (globals.css sets them to ~0)
    expect(parseFloat(await page.locator(".h5-track i").evaluate((e) => getComputedStyle(e).transitionDuration))).toBeLessThan(0.01);
  });

  for (const width of [360, 390]) {
    test(`fits at ${width} px: no sideways scroll, back + title on screen, the last row clears the tab bar`, async ({ page }) => {
      await guest(page);
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/tower/kasrlar");
      await expect(page.locator('[data-state="now"]')).toHaveCount(1);
      const r = await page.evaluate(async () => {
        window.scrollBy(200, 0);
        await new Promise((res) => setTimeout(res, 50));
        return { scrollX: window.scrollX, bw: document.body.scrollWidth, cw: document.documentElement.clientWidth };
      });
      expect(r.scrollX).toBe(0);
      expect(r.bw).toBeLessThanOrEqual(r.cw);
      await expect(page.getByRole("button", { name: "Orqaga" })).toBeInViewport();
      await expect(page.getByRole("heading", { level: 1, name: "Kasrlar" })).toBeInViewport();
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      const last = (await page.getByTestId("topic-review").boundingBox())!;
      const dock = (await page.getByTestId("tabbar").boundingBox())!;
      expect(last.y + last.height).toBeLessThanOrEqual(dock.y);
      if (SHOTS && width === 360) await page.screenshot({ path: `${SHOTS}/Topic-360.png` });
    });
  }

  test("Natural sonlar, 3 done: done / now / locked rows, two-line lock toast, unit test locked", async ({ page }) => {
    await guest(page, { mastery: NAT3, grade: 5 }); // grade 5: Natural sonlar is this year's unit (not open review)
    await page.goto("/tower/natural-sonlar");
    await expect(page.locator('[data-state="now"]')).toHaveCount(1);
    await expect(stops(page)).toHaveCount(6);
    await expect(page.locator('[data-state="done"]')).toHaveCount(3);
    await expect(page.getByTestId("stop-4")).toHaveAttribute("data-state", "now");
    // a locked row names the lesson to finish first by its number on this page
    const locked = page.locator('[data-testid^="stop-"][data-state="locked"]').first();
    const label = (await locked.locator(":is(a, button)").getAttribute("aria-label"))!;
    const [, k, title, b] = label.match(/^(\d)-dars, yopiq: (.+)\. Avval (\d)-darsni tugating$/)!;
    expect(Number(b)).toBeLessThan(Number(k));
    expect(title.length).toBeGreaterThan(3);
    const blocker = (await nodeOf(page, `[data-testid="stop-${b}"]`).getAttribute("aria-label"))!.split(": ")[1];
    await expect(page.getByRole("progressbar", { name: "Natural sonlar: bajarilgan darslar" })).toHaveAttribute("aria-valuenow", "3");
    await locked.locator(":is(a, button)").click();
    const t = page.getByRole("status").filter({ hasText: `Avval ${b}-darsni tugating` });
    await expect(t).toBeVisible();
    await expect(t).toContainText(`${b}. ${blocker}`);
    await expect(page).toHaveURL(/\/tower\/natural-sonlar$/);
    await unitTest(page).click();
    await expect(page.getByRole("status").filter({ hasText: "Hamma darslar tugagach ochiladi" })).toBeVisible();
  });

  test("Natural sonlar, all done: the unit test is open and is the black pill", async ({ page }) => {
    const all = { ...NAT3, "nat-div": 0.9, "nat-order-ops": 0.9, "nat-powers": 0.9 };
    await guest(page, { mastery: all });
    await page.goto("/tower/natural-sonlar");
    await expect(page.locator('[data-state="done"]')).toHaveCount(6);
    await expect(page.getByTestId("unit-test")).toHaveAttribute("data-state", "open");
    await expect(unitTest(page)).toHaveAttribute("href", /\/practice\/.+final=1/);
    await expect(page.locator(".h5-cta .v5-btn")).toHaveAttribute("href", /\/practice\/.+final=1/);
  });

  test("a locked topic: 'Avval «…» bo‘limini tugat', a Sinov pill, the black pill opens the topic to finish first", async ({ page }) => {
    await guest(page, { mastery: {} });
    await page.goto("/tower/koordinatalar-va-grafiklar?course=matematika");
    await expect(page.locator('[data-testid^="stop-"]').first()).toBeVisible();
    await expect(page.locator('[data-state="now"]')).toHaveCount(0);
    const note = page.getByTestId("topic-locked");
    await expect(note).toContainText(/^Avval «.+» bo‘limini tugat/);
    await expect(note.getByRole("link", { name: "Sinov" })).toHaveAttribute("href", /^\/practice\//);
    await expect(page.locator(".h5-cta .v5-btn")).toHaveAttribute("href", /^\/tower\/.+\?course=matematika$/);
  });

  test("tablet + desktop: the board uses the content area, the sidebar stays; other courses and unknown slugs", async ({ page }) => {
    await guest(page);
    await page.setViewportSize({ width: 820, height: 1180 });
    await page.goto("/tower/kasrlar");
    await expect(page.locator('[data-state="now"]')).toHaveCount(1);
    const nav = await page.evaluate(() => document.querySelector("aside nav")!.getBoundingClientRect().toJSON());
    expect(nav.top).toBeGreaterThanOrEqual(0);
    await page.setViewportSize({ width: 1280, height: 900 });
    const w = await page.getByTestId("topic").evaluate((e) => e.getBoundingClientRect().width);
    expect(w).toBeGreaterThan(900); // 1280 − the 232 px rail (owner, 15 Dec 2026: use the space)
    await page.goto("/tower/harakat?course=fizika");
    await expect(page.getByRole("heading", { level: 1, name: "Harakat" })).toBeVisible();
    await page.goto("/tower/yoq-bunday");
    await expect(page.getByText("Bunday bo‘lim topilmadi")).toBeVisible();
  });
});
