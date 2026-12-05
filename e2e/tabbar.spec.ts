// To2-tokens Phase A: the tab bar is mounted ONCE (TabShell in the root layout). Switching tabs must keep the very same
// DOM node (no remount, no flash) and be a client navigation (no full page load). TTS is stubbed: 0 VoiceLab credits.
import { expect, test } from "@playwright/test";

const TABS = [
  { label: "Darslar", path: /\/fan\/matematika$/ },
  { label: "Ustoz", path: /\/tutors$/ },
  { label: "Profil", path: /\/profile$/ },
  { label: "Dunyo", path: /\/home$/ },
];

test("tab bar persists across all 4 tabs (same node, no page load)", async ({ page }) => {
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  const r = await page.request.post("/api/user", { data: { nickname: "Tabs", grade: 6, characterId: "blokbek" } });
  expect(r.ok()).toBeTruthy();
  await page.goto("/home");
  const bar = page.getByTestId("tabbar");
  await expect(bar).toBeVisible();
  // wait for hydration (React has attached its props to the node): before that a link click is a plain page load
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-testid="tabbar"] a');
    return !!el && Object.keys(el).some((k) => k.startsWith("__reactProps"));
  });
  // tag the node + the window: a remount loses the tag, a full page load loses both
  await bar.evaluate((el) => {
    (el as HTMLElement).dataset.persist = "1";
    (window as unknown as { __tabsNoReload: boolean }).__tabsNoReload = true;
    (window as unknown as { __tabsNode: Element }).__tabsNode = el;
  });
  let loads = 0;
  page.on("load", () => loads++);

  for (const tab of TABS) {
    await bar.getByRole("link", { name: tab.label, exact: true }).click();
    await expect(page).toHaveURL(tab.path);
    await expect(bar.getByRole("link", { name: tab.label, exact: true })).toHaveAttribute("aria-current", "page");
    const same = await page.evaluate(() => {
      const el = document.querySelector('[data-testid="tabbar"]') as HTMLElement | null;
      const w = window as unknown as { __tabsNoReload?: boolean; __tabsNode?: Element };
      return { tagged: el?.dataset.persist === "1", sameNode: !!el && el === w.__tabsNode, noReload: w.__tabsNoReload === true, navy: el?.classList.contains("navy") };
    });
    expect(same, tab.label).toEqual({ tagged: true, sameNode: true, noReload: true, navy: false });
  }
  expect(loads).toBe(0);
});

test("routes without tabs (qulaylik, legal, v4 full-screen sub-screens) hide the bar", async ({ page }) => {
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  await page.request.post("/api/user", { data: { nickname: "Tabs", grade: 6, characterId: "blokbek" } });
  for (const path of ["/qulaylik", "/maxfiylik", "/settings", "/rewards", "/tutors/ask", "/review", "/parent", "/onboarding"]) {
    await page.goto(path);
    await expect(page.locator("main").first()).toBeVisible();
    await expect(page.getByTestId("tabbar"), path).toHaveCount(0);
  }
});

test("design v4: the unit path keeps the tab bar (Darslar lit)", async ({ page }) => {
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  await page.request.post("/api/user", { data: { nickname: "Tabs", grade: 6, characterId: "blokbek" } });
  await page.goto("/tower/kasrlar?course=matematika");
  await expect(page.getByTestId("tabbar").getByRole("link", { name: "Darslar", exact: true })).toHaveAttribute("aria-current", "page");
});

test("4 tabs only, and old game links (/games/*) land on home instead of a 404", async ({ page }) => {
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  await page.request.post("/api/user", { data: { nickname: "Tabs", grade: 6, characterId: "blokbek" } });
  await page.goto("/home");
  await expect(page.getByTestId("tabbar").getByRole("link")).toHaveCount(4);
  for (const path of ["/games", "/games/speed?skill=frac-add-unlike", "/games/tower"]) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBeLessThan(400);
    // a server redirect keeps the query string (Next.js redirects pass it through)
    await expect(page, path).toHaveURL(/\/home(\?.*)?$/);
  }
});

test("retired routes redirect ON THE SERVER with a 3xx (the Android shell shows its offline page for any 4xx/5xx)", async ({ page }) => {
  const cases: [string, RegExp][] = [
    ["/towns", /\/fan\/matematika$/],
    ["/games", /\/home$/],
    ["/games/speed?skill=frac-add-unlike", /\/home(\?.*)?$/],
    ["/games/tower", /\/home$/],
  ];
  for (const [path, to] of cases) {
    const res = await page.request.get(path, { maxRedirects: 0 });
    expect(res.status(), path).toBeGreaterThanOrEqual(300);
    expect(res.status(), path).toBeLessThan(400);
    expect(res.headers()["location"] ?? "", path).toMatch(to);
  }
});
