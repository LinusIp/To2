// Phone feedback (docs/plan/ui-v5/phone-feedback-report.md): in the Android app the tab screens didn't scroll when the
// finger started on a card. Every tab screen is scrolled to its end with REAL touch drags (CDP touch events on a
// touch phone, the finger starting on a bento card), and the last item must end fully visible above the dock (and
// above the Ustoz ask bar). Mock mode, TTS + STT stubbed: 0 credits.
import { expect, test, type CDPSession, type Page } from "@playwright/test";

const SCREENS = ["/home", "/fan/matematika", "/tutors", "/profile", "/tower/kasrlar"] as const;
const SIZES = [
  { width: 412, height: 915 },
  { width: 360, height: 640 },
] as const;

async function guest(page: Page) {
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  await page.route("**/api/stt**", (r) => r.fulfill({ status: 204 }));
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("to2-a11y", JSON.stringify({ asked: true, presets: [] })));
  const r = await page.request.post("/api/user", { data: { nickname: "E2E", grade: 6, characterId: "ziyo" } });
  expect(r.ok()).toBeTruthy();
}

/** one finger drag from y0 to y1 at x: touchStart, 12 moves ~16 ms apart, touchEnd (no fling) */
async function drag(cdp: CDPSession, page: Page, x: number, y0: number, y1: number) {
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: y0 }] });
  for (let i = 1; i <= 12; i++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y0 + ((y1 - y0) * i) / 12 }] });
    await page.waitForTimeout(16);
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForTimeout(250);
}

/** a point on a card (overflow:hidden box) in the middle band of the screen: the case that used to block scrolling */
const cardPoint = (page: Page) =>
  page.evaluate(() => {
    const H = innerHeight;
    const clipped = (e: Element | null): boolean => {
      for (let n = e; n && n !== document.body; n = n.parentElement) if (getComputedStyle(n).overflow.includes("hidden") && n.tagName !== "MAIN") return true;
      return false;
    };
    for (let y = Math.round(H * 0.3); y < H * 0.7; y += 12)
      for (const fx of [0.25, 0.5, 0.75]) {
        const x = Math.round(innerWidth * fx);
        if (clipped(document.elementFromPoint(x, y))) return { x, y, onCard: true };
      }
    return { x: Math.round(innerWidth / 2), y: Math.round(H * 0.5), onCard: false };
  });

/** the content's last bottom edge vs the top of whatever is pinned over the bottom (dock, sticky ask bar) */
const ends = (page: Page) =>
  page.evaluate(() => {
    const pinned = (e: Element) => {
      for (let n: Element | null = e; n; n = n.parentElement) {
        const p = getComputedStyle(n).position;
        if (p === "fixed" || p === "sticky") return n;
      }
      return null;
    };
    const main = document.querySelector("main")!;
    const pins = [...document.querySelectorAll("body *")].filter((e) => ["fixed", "sticky"].includes(getComputedStyle(e).position));
    let last = 0;
    let lastName = "";
    let cover = innerHeight;
    for (const el of main.querySelectorAll("*")) {
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1 || el.closest("[aria-hidden='true'], .sr-only")) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.position === "absolute") continue;
      // the dock / ask bar themselves, and the wrappers they sit in (those end at the page's bottom by design)
      if (pinned(el) || pins.some((p) => el.contains(p))) continue;
      if (r.bottom > last) {
        last = r.bottom;
        lastName = `${el.tagName}.${String(el.className).slice(0, 40)}`;
      }
    }
    // everything pinned near the bottom of the screen (dock, the Ustoz ask bar)
    for (const el of document.querySelectorAll("body *")) {
      const cs = getComputedStyle(el);
      if (cs.position !== "fixed" && cs.position !== "sticky") continue;
      if (cs.pointerEvents === "none" || cs.visibility === "hidden") continue;
      const r = el.getBoundingClientRect();
      if (r.height > 0 && r.width > 0 && r.top > innerHeight / 2 && r.top < cover) cover = r.top;
    }
    return { last: Math.round(last), lastName, cover: Math.round(cover), scrollY, max: document.scrollingElement!.scrollHeight - innerHeight };
  });

for (const size of SIZES) {
  test.describe(`touch scroll ${size.width}×${size.height}`, () => {
    test.use({ viewport: size, isMobile: true, hasTouch: true });
    for (const path of SCREENS) {
      test(`${path}: a finger drag on a card scrolls to the end, the last item ends above the dock`, async ({ page, context }) => {
        await guest(page);
        await page.goto(path);
        await expect(page.locator("main")).toBeVisible();
        await page.waitForLoadState("networkidle");
        await page.waitForTimeout(500);
        const cdp = await context.newCDPSession(page);
        const start = await ends(page);
        const p = await cardPoint(page);
        if (start.max > 4) {
          // the first drag starts on a card and must move the page
          await drag(cdp, page, p.x, p.y, p.y - Math.min(240, size.height * 0.35));
          expect(await page.evaluate(() => scrollY), `drag from ${p.onCard ? "a card" : "the page"} at ${p.x},${p.y}`).toBeGreaterThan(20);
          for (let i = 0; i < 30; i++) {
            const before = await page.evaluate(() => scrollY);
            const q = await cardPoint(page);
            await drag(cdp, page, q.x, q.y, q.y - Math.min(240, size.height * 0.35));
            if ((await page.evaluate(() => scrollY)) === before) break;
          }
        }
        const end = await ends(page);
        expect(end.scrollY, "reached the end by touch").toBeGreaterThanOrEqual(end.max - 2);
        expect(end.last, `last item (${end.lastName}) ends above the dock / ask bar`).toBeLessThanOrEqual(end.cover + 1);
      });
    }
  });
}
