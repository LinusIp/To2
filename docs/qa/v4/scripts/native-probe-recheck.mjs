// To2-qa v4: native feel.
//  1. tab walk Bosh → Darslar → O'yinlar → Profil → Bosh (+ sub-screens) by tapping, counting document loads and
//     sampling every animation frame for an empty/white frame (body with no painted content or a white html ground
//     on a non-white route);
//  2. back button (history.back) → previous URL, no document load;
//  3. per-route html[data-ground] + meta theme-color;
//  4. sideways scroll at 360/390 px, text 100 % and 150 % (the app's own textScale), every route;
//  5. tap targets < 44 px (visible buttons/links/inputs) per route;
//  6. safe areas: with CDP safe-area insets (top 47, bottom 34) the top bar / tab bar must move in.
//   node docs/qa/v4/scripts/native-probe.mjs http://localhost:5218
import { chromium } from "@playwright/test";
import fs from "node:fs";

const BASE = process.argv[2] ?? "http://localhost:5218";
const OUT = "docs/qa/v4/recheck/native";
fs.mkdirSync(OUT, { recursive: true });
const log = [];
const say = (...a) => {
  const l = a.join(" ");
  log.push(l);
  console.log(l);
};
const ROUTES = ["/home", "/fan/matematika", "/tower/kasrlar?course=matematika", "/games", "/games/speed", "/profile", "/tutors", "/tutors/ask", "/rewards", "/settings", "/parent", "/review", "/all-done", "/practice/frac-add-like", "/lesson/nat-mul?ui=v4", "/onboarding?s=grade", "/"];
const b = await chromium.launch();
async function fresh(width = 390, a11y = {}) {
  const ctx = await b.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true, baseURL: BASE });
  const page = await ctx.newPage();
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  await page.addInitScript((s) => localStorage.setItem("to2-a11y", JSON.stringify({ asked: true, presets: [], ...s })), a11y);
  await page.request.post("/api/user", { data: { nickname: "QA", grade: 5, characterId: "ziyo" } });
  return { ctx, page };
}

// 1 + 2: tab walk
{
  const { ctx, page } = await fresh();
  const docs = [];
  page.on("request", (r) => r.resourceType() === "document" && docs.push(r.url()));
  await page.goto("/home");
  await page.waitForTimeout(2500);
  docs.length = 0;
  await page.evaluate(() => {
    const w = window;
    w.__blank = [];
    const f = () => {
      const g = document.documentElement.dataset.ground;
      const bg = getComputedStyle(document.body).backgroundColor;
      const main = document.querySelector("main") ?? document.body;
      const painted = main.getBoundingClientRect().height > 50 && (main.innerText ?? "").trim().length > 0;
      if (!painted) w.__blank.push({ t: Math.round(performance.now()), url: location.pathname, g, bg });
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
  const nav = page.getByRole("navigation").last();
  const tabs = await nav.getByRole("link").allTextContents();
  say("tab bar links:", JSON.stringify(tabs.map((t) => t.trim())));
  const walk = [];
  for (const name of [...tabs.map((t) => t.trim()).filter(Boolean).slice(1), tabs[0].trim()]) {
    const t0 = Date.now();
    await nav.getByRole("link", { name, exact: false }).first().click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(600);
    walk.push(`${name} → ${new URL(page.url()).pathname} (${Date.now() - t0} ms)`);
    await page.screenshot({ path: `${OUT}/tab-${walk.length}.png` });
  }
  say("tab walk:", walk.join(" | "));
  // sub-screens from the profile: settings, then back twice
  await page.goto(`${BASE}/home`).catch(() => {});
  const docsBefore = docs.length;
  await page.waitForTimeout(1500);
  await page.evaluate(() => (window.__blank = window.__blank ?? []));
  const p1 = new URL(page.url()).pathname;
  await page.getByRole("navigation").last().getByRole("link").nth(1).click();
  await page.waitForTimeout(1200);
  const p2 = new URL(page.url()).pathname;
  await page.goBack();
  await page.waitForTimeout(1200);
  const p3 = new URL(page.url()).pathname;
  say(`back button: ${p1} → ${p2} → back → ${p3}; document loads during it: ${docs.length - docsBefore - 1} (the first is my own goto)`);
  const blank = await page.evaluate(() => window.__blank ?? []);
  say(`document loads during the tab walk: ${docsBefore}; blank frames: ${blank.length}`, blank.slice(0, 5).map((x) => JSON.stringify(x)).join(" "));
  await ctx.close();
}

// 3 + 4 + 5
const rows = [];
for (const width of [360, 390]) {
  for (const scale of [1, 1.5]) {
    const { ctx, page } = await fresh(width, { textScale: scale });
    for (const r of ROUTES) {
      await page.goto(r, { waitUntil: "load" }).catch(() => {});
      await page.waitForTimeout(r.includes("lesson") ? 4000 : 1500);
      const m = await page.evaluate(() => {
        const vw = document.documentElement.clientWidth;
        const side = document.documentElement.scrollWidth - vw;
        const offenders = [...document.querySelectorAll("body *")]
          .filter((e) => {
            const rc = e.getBoundingClientRect();
            if (rc.width === 0 || getComputedStyle(e).position === "fixed") return false;
            for (let p = e.parentElement; p; p = p.parentElement) {
              const cs = getComputedStyle(p);
              if (["auto", "scroll", "hidden", "clip"].includes(cs.overflowX)) return false;
            }
            return rc.right > vw + 1;
          })
          .slice(0, 3)
          .map((e) => `${e.tagName.toLowerCase()}.${String(e.className).split(" ")[0]}`);
        const small = [...document.querySelectorAll('button, a[href], input:not([type=hidden]), [role="button"], [role="switch"], [role="tab"]')]
          .filter((e) => {
            const rc = e.getBoundingClientRect();
            const cs = getComputedStyle(e);
            if (rc.width === 0 || rc.height === 0 || cs.visibility === "hidden" || cs.display === "none") return false;
            if (e.closest('[aria-hidden="true"]')) return false;
            if (e.tagName === "A" && cs.display === "inline" && e.closest("p")) return false; // inline text links (WCAG exception)
            return rc.width < 44 || rc.height < 44;
          })
          .map((e) => `${(e.getAttribute("aria-label") || e.textContent || e.tagName).trim().slice(0, 24)} ${Math.round(e.getBoundingClientRect().width)}×${Math.round(e.getBoundingClientRect().height)}`);
        return { side, offenders, ground: document.documentElement.dataset.ground ?? "", theme: document.querySelector('meta[name="theme-color"]')?.getAttribute("content") ?? "", html: getComputedStyle(document.documentElement).backgroundColor, small };
      });
      rows.push({ width, scale, route: r, ...m });
    }
    await ctx.close();
  }
}
say("\nroute | ground | theme-color | html bg (390, 100 %)");
for (const r of rows.filter((x) => x.width === 390 && x.scale === 1)) say(`${r.route} | ${r.ground} | ${r.theme} | ${r.html}`);
say("\nsideways scroll (px) — route: 360/100 · 360/150 · 390/100 · 390/150");
for (const route of ROUTES) {
  const v = [360, 390].flatMap((w) => [1, 1.5].map((s) => rows.find((x) => x.route === route && x.width === w && x.scale === s)));
  say(`${route}: ${v.map((x) => x.side).join(" · ")}${v.some((x) => x.side > 0) ? "   offenders: " + JSON.stringify(v.find((x) => x.side > 0).offenders) : ""}`);
}
say("\ntap targets < 44 px (390, 100 %)");
for (const r of rows.filter((x) => x.width === 390 && x.scale === 1)) if (r.small.length) say(`${r.route}: ${r.small.slice(0, 8).join("; ")}${r.small.length > 8 ? ` (+${r.small.length - 8})` : ""}`);

// 6: safe areas
{
  const { ctx, page } = await fresh();
  const cdp = await ctx.newCDPSession(page);
  let ok = true;
  try {
    await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { top: 47, bottom: 34, left: 0, right: 0 } });
  } catch (e) {
    ok = false;
    say("safe areas: CDP Emulation.setSafeAreaInsetsOverride not supported here →", String(e.message).slice(0, 80));
  }
  if (ok) {
    for (const r of ["/home", "/settings", "/practice/frac-add-like?demo=q", "/lesson/nat-mul?ui=v4", "/games/speed"]) {
      await page.goto(r);
      await page.waitForTimeout(r.includes("lesson") ? 4000 : 1500);
      const m = await page.evaluate(() => {
        const vis = [...document.querySelectorAll("button, a[href], h1, [role=progressbar]")].filter((e) => e.getBoundingClientRect().height > 0);
        const top = Math.min(...vis.map((e) => e.getBoundingClientRect().top));
        const bottom = Math.max(...vis.map((e) => e.getBoundingClientRect().bottom));
        return { top: Math.round(top), bottomGap: Math.round(window.innerHeight - bottom) };
      });
      say(`safe areas (insets 47/34) ${r}: first control at y=${m.top} (need ≥ 47), last control ${m.bottomGap}px above the bottom (need ≥ 34)`);
      await page.screenshot({ path: `${OUT}/safe-${r.replace(/[^a-z]+/g, "_")}.png` });
    }
  }
  await ctx.close();
}
fs.writeFileSync(`${OUT}/rows.json`, JSON.stringify(rows, null, 1));
fs.writeFileSync(`${OUT}/probe.log`, log.join("\n") + "\n");
await b.close();
